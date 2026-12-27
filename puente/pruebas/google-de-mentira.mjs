// Los servicios de Google que usa puente.gs, imitados lo justo para probarlo fuera. La base de datos es de
// verdad: las peticiones salen por la red. Lo que Google haga distinto se comprueba allí, con pruebas.gs.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createContext, runInContext } from "node:vm";

// Lo que hace una hoja en español con lo que se le escribe.
function entender(x) {
  if (typeof x !== "string") return Object.prototype.toString.call(x) === "[object Date]" ? new Date(+x) : x;
  if (x.startsWith("'")) return x.slice(1);
  if (/^[=+]/.test(x)) throw new Error(`se ejecutaría como fórmula: ${x}`);
  if (/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(x)) return new Date(`${x.replace(" ", "T")}:00Z`);
  return /^\d+(,\d+)?$/.test(x) ? Number(x.replace(",", ".")) : x;
}
// El formulario deja las fechas en texto. Visto en Google el 22 de diciembre de 2026.
const delFormulario = (x) => (/^([=+]|\d{4}-)/.test(x) ? x : entender(x));

class Celdas {
  constructor(hoja, f, c, nf, nc) { Object.assign(this, { hoja, f, c, nf, nc }); }
  setValues(v) { v.forEach((fila, i) => fila.forEach((x, j) => { const f = (this.hoja.filas[this.f - 1 + i] ??= []); while (f.length < this.c - 1 + j) f.push(""); f[this.c - 1 + j] = entender(x); })); return this; }
  setValue(x) { return this.setValues([[x]]); }
  setNumberFormat() { return this; }
  clearContent() { return this.setValues(Array.from({ length: this.nf }, () => Array(this.nc).fill(""))); }
  getValue() { return this.getValues()[0][0]; }
  getDisplayValue() { return String(this.getValue()); }
  getFormulas() { return this.getValues().map((f) => f.map(() => "")); }      // entender() no deja entrar ninguna
  getValues() { return Array.from({ length: this.nf }, (_, i) => Array.from({ length: this.nc }, (_, j) => this.hoja.filas[this.f - 1 + i]?.[this.c - 1 + j] ?? "")); }
}
export class Hoja {
  constructor(nombre, filas) { this.nombre = nombre; this.filas = filas; this.averia = () => {}; }
  getName() { return this.nombre; }
  getLastRow() { return this.filas.length; }
  getLastColumn() { return Math.max(0, ...this.filas.map((f) => f.length)); }
  getRange(f, c, nf = 1, nc = 1) { return new Celdas(this, f, c, nf, nc); }
  setName(n) { this.nombre = n; return this; }
  getFormUrl() { return this.formulario ?? null; }
  deleteRow(n) { this.filas.splice(n - 1, 1); }
  getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
  appendRow(fila) {
    this.averia(fila);
    this.filas.push(fila.map(entender));
  }
}

class Libro {
  constructor(id, nombre, hojas) { Object.assign(this, { id, nombre, hojas }); }
  getId() { return this.id; } getName() { return this.nombre; } getUrl() { return `https://hoja.example/${this.id}`; }
  insertSheet(n) { const h = new Hoja(n, []); this.hojas.push(h); return h; }
  getSheets() { return this.hojas; } getSheetByName(n) { return this.hojas.find((h) => h.nombre === n) ?? null; }
  setSpreadsheetLocale(x) { this.idioma = x; } getSpreadsheetLocale() { return this.idioma; }
  setSpreadsheetTimeZone(x) { this.zona = x; } getSpreadsheetTimeZone() { return this.zona; }
}

class Formulario {
  constructor() { this.preguntas = []; }
  getId() { return "el-formulario"; } getItems() { return this.preguntas; } setPublished() {} setCollectEmail() {}
  pregunta(tipo) {
    const p = { getTitle: () => p.titulo, setTitle: (t) => { p.titulo = t; return p; }, getType: () => tipo, createResponse: (valor) => ({ titulo: p.titulo, valor }) };
    for (const [de, como] of [["TEXTO", "asTextItem"], ["PARRAFO", "asParagraphTextItem"]]) p[como] = () => { if (tipo !== de) throw new Error("no es de esa clase"); return p; };
    this.preguntas.push(p);
    return p;
  }
  addTextItem() { return this.pregunta("TEXTO"); } addParagraphTextItem() { return this.pregunta("PARRAFO"); }
  setDestination(_, id) { this.hoja = new Hoja("Respuestas de formulario 1", [["Marca temporal", ...this.preguntas.map((p) => p.titulo)]]); this.hoja.formulario = "https://formulario.example";
    const poner = () => this.libros.find((l) => l.id === id).hojas.push(this.hoja);
    if (this.g.tarde) this.g.despues = poner; else poner();      // a veces Google no la enseña hasta la ejecución siguiente
  }
  createResponse() {
    const dado = {}, r = { withItemResponse: (x) => { dado[x.titulo] = x.valor; return r; },
      submit: () => this.hoja.filas.push([new Date(), ...this.preguntas.map((p) => delFormulario(dado[p.titulo] ?? ""))]) };
    return r;
  }
}

let serie = 0;
class Carpeta {
  constructor(nombre) { Object.assign(this, { nombre, id: `c${++serie}`, dentro: [], archivos: [], papelera: false, acceso: "DOMINIO" }); }
  getName() { return this.nombre; } setName(n) { this.nombre = n; return this; } getId() { return this.id; }
  isTrashed() { return this.papelera; } setTrashed(x) { this.papelera = x; }
  createFolder(n) { const c = new Carpeta(n); this.dentro.push(c); return c; }
  createFile(a, contenido) { this.archivos.push(typeof a === "string" ? { nombre: a, contenido } : a); }
  getFolders() { const v = this.dentro.filter((c) => !c.papelera); return { hasNext: () => v.length > 0, next: () => v.shift() }; }
  getSharingAccess() { return this.acceso; } setSharing(a) { this.acceso = a; }
}

export function google({ hojas, propiedades, datos, conPruebas = false }) {
  const g = { hojas, dicho: [], libros: hojas.length ? [new Libro("la-hoja", "la hoja", hojas)] : [], propiedades: { ...propiedades }, correos: [], carpetas: [], disparadores: [], peticiones: [], averia: () => null, ocupado: false };
  const mundo = createContext({
    console: { log: (...x) => g.dicho.push(x.join(" ")) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (n) => g.propiedades[n] ?? null, setProperty: (n, v) => { g.propiedades[n] = String(v); }, deleteProperty: (n) => { delete g.propiedades[n]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !g.ocupado, releaseLock() {} }) },
    SpreadsheetApp: { openById: (id) => { const l = g.libros.find((x) => x.id === id); if (!l) throw new Error("no existe"); return l; }, flush() {},
      create: (nombre) => { const l = new Libro("la-hoja", nombre, [new Hoja("Hoja 1", [])]); g.libros.push(l); return l; } },
    FormApp: { ItemType: { TEXT: "TEXTO" }, DestinationType: { SPREADSHEET: "HOJA" }, create: () => Object.assign((g.formulario = new Formulario()), { libros: g.libros, g }), openById: () => g.formulario },
    UrlFetchApp: { fetch(url, o) {
      const orden = url.split("/").at(-1), falla = g.averia(orden);
      g.peticiones.push(orden);
      if (falla === "antes") throw new Error("sin conexión");
      const salida = execFileSync("curl", ["-s", "-X", "POST", "-w", "\n%{http_code}", "-H", `content-type: ${o.contentType}`, ...Object.entries(o.headers).flatMap(([k, v]) => (k === "apikey" ? [] : ["-H", `${k}: ${v}`])),
        "--data-binary", "@-", `${datos}/rpc/${orden}`], { input: o.payload, maxBuffer: 1 << 28 }).toString();
      if (falla === "después") throw new Error("se cortó la respuesta");
      const corte = salida.lastIndexOf("\n");
      return { getResponseCode: () => Number(salida.slice(corte + 1)), getContentText: () => salida.slice(0, corte) };
    } },
    Utilities: { sleep() {}, getUuid: () => `u${++serie}`, newBlob: (contenido, tipo, nombre) => ({ nombre, contenido }), zip: (partes, nombre) => ({ nombre, partes }),
      formatDate: (d, zona, forma) => { const [dia, hora] = new Date(+d).toLocaleString("sv-SE", { timeZone: zona }).split(" "); return forma === "yyyy-MM-dd" ? dia : `${Number(dia.slice(8))}/${Number(dia.slice(5, 7))}, ${hora.slice(0, 5)}`; } },
    DriveApp: { Access: { PRIVATE: "PRIVADO" }, Permission: { NONE: "NADIE" }, createFolder: (n) => { const c = new Carpeta(n); g.carpetas.push(c); return c; },
      getFolderById: (id) => { const c = g.carpetas.find((x) => x.id === id); if (!c) throw new Error("no existe"); return c; } },
    MailApp: { sendEmail: (para, asunto, cuerpo) => g.correos.push({ para, asunto, cuerpo }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => "docente@murciaeduca.es" }) },
    ScriptApp: { AuthMode: { FULL: "TODO" }, requireAllScopes() {}, getProjectTriggers: () => [...g.disparadores], deleteTrigger: (t) => g.disparadores.splice(g.disparadores.indexOf(t), 1),
      newTrigger: (f) => { const t = { f, getHandlerFunction: () => f }; const o = new Proxy({}, { get: (_, que) => (que === "create" ? () => g.disparadores.push(t) : (...x) => { t[que] = x[0]; return o; }) }); return o; } },
  });
  runInContext(readFileSync(new URL("../puente.gs", import.meta.url), "utf8"), mundo);
  if (conPruebas) runInContext(readFileSync(new URL("pruebas.gs", import.meta.url), "utf8"), mundo);
  g.llamar = (f, ...x) => { g.despues?.(); g.despues = null; mundo.argumentos = x; return runInContext(`${f}(...argumentos)`, mundo); };
  return g;
}
