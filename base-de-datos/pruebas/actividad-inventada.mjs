// Llena de actividad inventada la clase inventada (clase-inventada.sql), entrando con cada cuenta y
// guardando por el mismo camino que una aplicación. SOLO para el proyecto de pruebas o la copia local.
//   ENTRADA=…/auth/v1 DATOS=…/rest/v1 LLAVE=sb_publishable_… CLAVE=… node actividad-inventada.mjs
//   AHORA=1   en vez del trimestre entero, tres alumnos que están practicando en este momento
import { randomUUID } from "node:crypto";

const { ENTRADA, DATOS, LLAVE = "", CLAVE, AHORA } = process.env;
const ALUMNADO = { alba: "A3", bruno: "A3", celia: "A3", david: "A3", emma: "A3", felix: "A3", gala: "A3", hector: "A3", ines: "A3", jaime: "A3",
  karen: "A4", lucas: "A4", marta: "A4", nestor: "A4", olga: "A4", pablo: "A4", rita: "A4", saul: "A4" };
const VERSION = "inventada-1";

// Siempre los mismos números, para que dos pruebas den lo mismo.
let semilla = 20261222;
const azar = () => { semilla = (semilla + 0x6d2b79f5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));
const uno = (lista) => lista[entre(0, lista.length - 1)];

async function pedir(url, cuerpo, ficha) {
  for (let vez = 1; ; vez++) {
    const r = await fetch(url, { method: "POST", body: JSON.stringify(cuerpo),
      headers: { "content-type": "application/json", ...(LLAVE && { apikey: LLAVE }), ...(ficha && { authorization: `Bearer ${ficha}` }) } }).catch((e) => ({ status: 599, text: () => String(e) }));
    if (r.ok) return r.json().catch(() => null);
    if (vez === 5 || (r.status < 500 && r.status !== 429)) throw new Error(`${url} ${r.status} ${await r.text()}`);
    await new Promise((f) => setTimeout(f, vez * 1500));
  }
}

const CIFRAS = ["53", "6", "64", "7+", "+6", "65", "+4", "7"], ROMANOS = ["I", "II", "IV", "V", "VI", "VII"], FUNCIONES = ["T", "S", "D"];
function nota(bien, modo) {
  const n = { bien, cifra: uno(CIFRAS), romano: uno(ROMANOS) };
  if (modo === "Análisis") n.funcion = uno(FUNCIONES);
  if (!bien) n.falla = [uno(modo === "Análisis" ? ["cifrado", "fundamental", "función"] : ["cifrado", "fundamental", "enlace"])];
  return n;
}

// Las órdenes de una ficha, en orden. `nivel`: cuánto acierta. `hasta`: en qué ejercicio la deja.
function ficha({ empieza, modo, leccion, titulo, tipo = "ficha", n, nivel, costumbres, hasta = n, recarga = false, falsa = false }) {
  const id = randomUUID(), ordenes = [], cop = modo === "Contrapunto";
  const fragmentos = Array.from({ length: n }, () => (cop ? `celula-${entre(1, 30)}` : `${leccion}-${String(entre(1, 14)).padStart(2, "0")}`));
  let reloj = empieza, segundos = 0;
  const hora = () => new Date(reloj).toISOString();
  const pasa = (s) => { reloj += s * 1000; segundos += s; };
  const apunta = (p_tipo, p_ejercicio, p_datos = {}, mas = {}) => ordenes.push(["guardar_registro", { p_id: randomUUID(), p_pasada_id: id, p_version_aplicacion: VERSION,
    p_tipo, p_segundos: segundos, p_ocurrido_en: hora(), p_formato: p_tipo === "foto" ? 2 : 1, p_datos, p_ejercicio, ...mas }]);
  ordenes.push(["abrir_pasada", { p_id: id, p_aplicacion: "armonizar", p_version_aplicacion: VERSION, p_tipo: tipo, p_repartida: tipo === "ficha", p_modo: modo,
    p_titulo: titulo, p_lecciones: [leccion], p_filtro: tipo === "ficha" ? { leccion, n } : null, p_fragmentos: fragmentos, p_empezada_en: hora() }]);
  let total = 0, primero = 0, ultimo = 0, reintentos = 0;
  for (let k = 1; k <= hasta; k++) {
    let instrumento = costumbres.instrumento ?? "piano";
    apunta("ejercicio", k, { controles: { instrumento, instrumento_de_entrada: !costumbres.instrumento, sonar_al_elegir: false, posicion: 0, leer_en_voz: false } });
    if (recarga && k === 2) { pasa(20); reloj += 240000; apunta("reanudacion", k); }
    if (azar() < costumbres.escucha) {
      if (azar() < 0.06) { pasa(4); instrumento = uno(["cuerda", "clave", "organo"]); apunta("control", k, { cual: "instrumento", valor: instrumento }); }
      for (let i = entre(1, 3); i > 0; i--) { pasa(entre(6, 25)); const cual = uno(["propuesta", "propuesta", "tono", "acorde", "propio"]); apunta("escucha", k, { cual, instrumento }); }
      if (azar() < 0.12) { pasa(30); apunta("ayuda", k, { cual: "partitura_obra" }); apunta("escucha", k, { cual: "grabacion" }); }
    }
    if (azar() < costumbres.ayuda) { pasa(entre(10, 40)); apunta("ayuda", k, { cual: uno(["cifrados", "cifrados", "estructuras", "por_que"]) }); }
    const notas = cop ? 1 : entre(4, 8), veces = entre(1, 3);
    let aciertos = cop ? +(azar() < nivel) : Array.from({ length: notas }, () => azar() < nivel).filter(Boolean).length;
    total += notas; primero += aciertos;
    for (let i = 1; ; i++) {
      pasa(entre(25, 110));
      const datos = cop
        ? { bien: aciertos === 1, momentos: Array.from({ length: 4 }, () => ({ alta: uno(["C5", "D5", "E5", "F5"]), baja: uno(["A3", "B3", "C4", "D4"]) })), ligaduras: [{ voz: "alta", desde: 1 }], barras: [2], nota_dada: "real", nivel: "dificil", voz_dada: "baja",
            falla: aciertos ? [] : [uno(["resolucion", "preparacion", "esqueleto"])] }
        : { notas: Array.from({ length: notas }, (_, j) => nota(j < aciertos, modo)).sort(() => azar() - 0.5) };
      apunta("foto", k, datos, { p_intento: i, p_fragmento: fragmentos[k - 1], p_aciertos: aciertos, p_total: notas });
      if (aciertos === notas || i >= veces) break;
      aciertos = Math.min(notas, aciertos + entre(1, 3)); reintentos++;
    }
    if (aciertos < notas && azar() < 0.4) { pasa(3); apunta("solucion", k); }
    ultimo += aciertos;
  }
  if (hasta === n && !AHORA) {
    const sobre10 = (x) => String(Math.floor((100 * x) / total + 0.5) / 10).replace(".", ",");
    const local = new Date(empieza).toLocaleString("sv-SE", { timeZone: "Europe/Madrid" }).slice(0, 16);
    const NOTA = falsa ? "10" : sobre10(primero);
    ordenes.push(["terminar_pasada", { p_id: id, p_terminada_en: hora(), p_formato: 1, p_valores: { ALUMNO: "", PRACTICA: titulo, MODO: modo, FECHA: local, NOTA, NOTAFIN: sobre10(ultimo),
      HECHOS: n, PREVISTOS: n, COMPLETA: "sí", TOTAL: total, ACPRI: primero, ACFIN: ultimo, REINT: reintentos, SEGUNDOS: segundos, CONTENIDOS: "", CURSO: "", CODIGO: `;${titulo}` } }]);
  }
  return ordenes;
}

const TEMAS = { "A-5": "I, V y V7", "A-6": "I6, V6 y VII6", "A-7": "V7 en inversión", "A-8": "La subdominante", "A-9": "La cadencia", "A-10": "Séptimas de sensible" };
const DIA = 86400000, hoy = Date.now(), comienzo = Date.UTC(2026, 8, 21);
// De la hora de Madrid a la universal: dos horas menos hasta el 25 de octubre, una después.
const enMadrid = (dia, h, m) => { const t = Math.floor(dia / DIA) * DIA + h * 3600000 + m * 60000; return t - (t < Date.UTC(2026, 9, 25) ? 2 : 1) * 3600000; };

const planes = Object.entries(ALUMNADO).map(([alias, asignatura], i) => {
  const costumbres = { escucha: [0.85, 0.5, 0.15, 0.6][i % 4], ayuda: [0.1, 0.3, 0.2][i % 3], instrumento: i % 3 === 0 ? uno(["coro", "organo", "cuerda"]) : null };
  const ordenes = [];
  const titulo = (leccion, modo) => (modo === "Contrapunto" ? "Co-1 · Contrapunto · Retardos" : `Tema ${leccion.slice(2)} · ${TEMAS[leccion]}`);
  if (AHORA) {
    if (["bruno", "marta", "olga"].includes(alias))
      ordenes.push(...ficha({ empieza: hoy - 200000, modo: "Análisis", leccion: "A-8", titulo: titulo("A-8", "Análisis"), n: 8, hasta: entre(1, 2), nivel: 0.8, costumbres }));
    // Uno trabajando, una parada y otra que ha salido de la página.
    if (ordenes.length) ordenes.push(["estoy", { bruno: { p_quieto: 4 }, marta: { p_quieto: 130 }, olga: { p_quieto: 45, p_fuera: 40 } }[alias]]);
    return { alias, ordenes };
  }
  const ganas = [0.33, 0.2, 0.12, 0.26, 0.05, 0.18][i % 6], talento = 0.6 + (i * 7 % 10) / 40, tarde = [17, 19, 21, 16, 22][i % 5];
  for (let dia = comienzo; dia < hoy - DIA; dia += DIA) {
    const avance = (dia - comienzo) / (hoy - comienzo), deLaSemana = new Date(dia).getUTCDay();
    if (azar() > ganas * (deLaSemana === 5 || deLaSemana === 6 ? 0.4 : 1.1)) continue;
    const temas = Object.keys(TEMAS), leccion = temas[Math.min(temas.length - 1, Math.max(0, Math.floor(avance * 5) + entre(-1, 0)))];
    const modo = asignatura === "A4" && azar() < 0.15 ? "Contrapunto" : uno(["Análisis", "Análisis", "Armonización de bajo", "Armonización de soprano"]);
    const tema = modo === "Contrapunto" ? "Co-1" : leccion, suelto = azar() < 0.2, n = suelto ? 1 : uno([4, 5, 6]);
    const empieza = enMadrid(dia, Math.min(23, tarde + entre(-1, 1)), entre(0, 50));
    ordenes.push(...ficha({ empieza, modo, leccion: tema, titulo: titulo(tema, modo), tipo: suelto ? "ejercicio" : "ficha", n, costumbres,
      nivel: Math.min(0.97, talento + avance * 0.22), hasta: !suelto && azar() < 0.12 ? entre(1, n - 1) : n, recarga: !suelto && azar() < 0.1 }));
  }
  if (alias === "david") ordenes.push(...ficha({ empieza: enMadrid(hoy - 3 * DIA, 18, 10), modo: "Análisis", leccion: "A-8", titulo: titulo("A-8", "Análisis"), n: 4, nivel: 0.5, costumbres, falsa: true }));
  if (alias === "rita") ordenes.push(["apuntar_error", { p_aplicacion: "armonizar", p_version_aplicacion: VERSION, p_que: "guardar_registro foto: PT422 formato_incumplido", p_ocurrido_en: new Date(hoy - 2 * DIA).toISOString() }]);
  return { alias, ordenes };
});

let hechas = 0;
await Promise.all(planes.filter((p) => p.ordenes.length).map(async ({ alias, ordenes }) => {
  const { access_token } = await pedir(`${ENTRADA}/token?grant_type=password`, { email: `clase.${alias}@example.com`, password: CLAVE });
  for (const [funcion, cuerpo] of ordenes) { await pedir(`${DATOS}/rpc/${funcion}`, cuerpo, access_token); hechas++; }
}));
console.log(`Guardadas ${hechas} anotaciones inventadas.`);
