// Abre fragmentos del banco como los abre un alumno, contesta la solución modelo tecla a tecla y pulsa «Comprobar»: ha de salir todo bien.
//   probar(CARPETA_DE_ARMONIZAR, fragmentos) → Map(id → [lo que sale mal])
// NAVEGADOR_INSTALADO=chrome usa el Chrome de la máquina en vez del de Playwright.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { extname, join, normalize } from "node:path";

const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml" };
const MODOS = { cifrar: ["bajo", "Análisis"], audicion: ["bajo", "Audición"], armonizar: ["bajo", "Armonización de bajo"], soprano: ["soprano", "Armonización de soprano"] };

function navegador() {
  for (const desde of [import.meta.url, execFileSync("npm", ["root", "-g"]).toString().trim() + "/"])
    for (const m of ["playwright", "playwright-core"]) try { return createRequire(desde)(m).chromium; } catch { /* el siguiente */ }
  throw new Error("Falta Playwright");
}

export async function probar(carpeta, fragmentos) {
  const mal = new Map(fragmentos.map((e) => [e.id, []]));
  const porId = new Map(fragmentos.map((e) => [e.id, e]));
  // Cada fragmento tiene su dirección, /ID/web/, donde es el único del banco: así sale ese y no otro.
  const s = createServer(async (q, r) => {
    const [, id, ruta] = /^\/([\w-]+)\/web(\/.*)$/.exec(new URL(q.url, "http://x").pathname) ?? [];
    try {
      const f = normalize(ruta === "/" ? "/index.html" : ruta);
      const d = f === "/banco.json" ? JSON.stringify({ version: 2, fragmentos: [porId.get(id)] }) : await readFile(join(carpeta, f));
      r.writeHead(200, { "content-type": TIPOS[extname(f)] ?? "application/octet-stream" }).end(d);
    } catch { r.writeHead(404).end(); }
  });
  await new Promise((ya) => s.listen(0, "127.0.0.1", ya));
  const origen = `http://127.0.0.1:${s.address().port}`;
  const b = await navegador().launch({ channel: process.env.NAVEGADOR_INSTALADO || undefined });
  const faena = fragmentos.flatMap((e) => Object.keys(MODOS).filter((m) => e[MODOS[m][0]]).map((m) => [e, m]));
  const obrero = async () => {
    for (let x; (x = faena.shift());) {
      const [e, modo] = x;
      let queja = "";
      for (let vez = 0; vez < 2 && (queja || !vez); vez++)      // un tropiezo del navegador no se repite; un fallo del fragmento, sí
        queja = await jugar(b, `${origen}/${e.id}/web/`, e, modo).catch((err) => `no se puede hacer (${err.message.split("\n")[0].slice(0, 120)})`);
      if (queja) mal.get(e.id).push(`${MODOS[modo][1]}: ${queja}`);
    }
  };
  try { await Promise.all([1, 2, 3, 4].map(obrero)); } finally { await b.close(); s.close(); }
  return mal;
}

async function jugar(b, web, e, modo) {
  const c = await b.newContext({ viewport: { width: 1300, height: 1000 } });
  c.setDefaultTimeout(10000);
  try {
    const p = await c.newPage(), fallos = [];
    p.on("pageerror", (x) => { if (!/crearPuente|puente\.js/.test(x.message)) fallos.push(x.message); });
    await p.route((u) => u.hostname !== "127.0.0.1", (x) => x.abort());
    const filtro = { modo, leccion: e.leccion, indice: 2, n: 1, funciones: "pedir", tonalidades: "dadas", titulo: "Prueba", conAvisos: true };
    await p.goto(`${web}index.html#f=${Buffer.from(JSON.stringify(filtro)).toString("base64url")}`);
    await p.locator("#partitura .casilla").first().waitFor();
    await p.waitForTimeout(250);
    const falta = await p.evaluate(({ e, filtro }) => {
      const ej = Banco.ejercicio(e, filtro, 0);
      const modelo = ej.respuestas.map((_, i) => {
        const a = Ejercicios.parejas(ej, i)[0], x = { cifra: a.cifra, romano: a.romano, funcion: Ejercicios.funcionModelo(ej, i) };
        if (!Ejercicios.esPivote(ej, i)) return x;
        const t = Ejercicios.tonalidadAntes(ej, i);
        return { ...x, romano: Ejercicios.parejasEn(ej, i, t)[0].romano, romano2: x.romano, funcion: Ejercicios.funcionModeloEn(ej, i, t), funcion2: x.funcion };
      });
      const pulsar = (sel) => {
        const x = document.querySelector(sel);
        for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) x?.dispatchEvent(new (t.startsWith("p") ? PointerEvent : MouseEvent)(t, { bubbles: true, cancelable: true }));
        return !!x;
      };
      const sin = [];
      for (const [campo, i] of [...document.querySelectorAll("#partitura .casilla[data-campo][data-indice]")].map((g) => [g.dataset.campo, +g.dataset.indice])) {
        const v = modelo[i]?.[campo];
        if (v == null) { if (campo !== "tonalidad") sin.push(`${campo} de la nota ${i + 1}`); continue; }
        pulsar(`#partitura .casilla[data-campo="${campo}"][data-indice="${i}"]`);
        if (!pulsar(campo === "cifra" ? `#paleta [data-id="${v}"]` : campo.startsWith("romano") ? `#paleta-romanos [data-romano="${v}"]` : `#paleta-funciones [data-funcion="${v}"]`)) sin.push(`${v} en la nota ${i + 1}`);
      }
      return sin;
    }, { e, filtro });
    if (falta.length) return `no hay tecla para ${falta.join(", ")}`;
    await p.locator("#btn-corregir").click();
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ pie: document.querySelector("#resultado")?.innerText ?? "", ej: Registro.resumen()?.ejercicios.at(-1) }));
    if (fallos.length) return `la página da un error (${fallos[0].slice(0, 120)})`;
    if (!r.ej?.notas || r.ej.aciertos == null) return "«Comprobar» no contesta";
    const enlaces = +(/Enlaces incorrectos: (\d+)/.exec(r.pie)?.[1] ?? 0);
    if (r.ej.aciertos < r.ej.notas || enlaces) return `la solución modelo no sale toda bien (${r.ej.aciertos} de ${r.ej.notas} notas${enlaces ? `, ${enlaces} enlaces en rojo` : ""})`;
    return "";
  } finally { await c.close(); }
}
