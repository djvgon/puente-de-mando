// Vuelve a contar lo que enseña la pantalla «Temas» y escribe datos.json.
//   node profesor/indice/contar.mjs --armonizar ../armonizar [--preparado carpeta/reglas]…
// Lo publicado sale del banco de Armonizar y de ../../reglas; con --preparado se añaden los ejercicios que solo están en otra rama.
// Las preguntas las inventa un programa: se sacan muchas y se cuentan las distintas. Si al sacar el doble siguen saliendo nuevas,
// se escribe «más de», porque el número exacto no se sabe.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
import { resumirBanco } from "./temas.js";

const opciones = { armonizar: "../armonizar", preparado: [] };
for (let i = 2; i < process.argv.length; i += 2) {
  const [k, v] = [process.argv[i].slice(2), process.argv[i + 1]];
  if (k === "preparado") opciones.preparado.push(v); else opciones[k] = v;
}
const aqui = (x) => new URL(x, import.meta.url);

function distintas(sacar, vueltas = 3000) {
  const vistas = new Set();
  let mitad = 0;
  for (let i = 0; i < vueltas; i++) {
    for (const x of sacar()) vistas.add(x);
    if (i === vueltas / 2 - 1) mitad = vistas.size;
  }
  const mas = vistas.size > mitad * 1.02;
  return { n: mas ? Math.floor(vistas.size / 100) * 100 : vistas.size, mas };
}
const sumar = (partes) => ({ n: partes.reduce((s, x) => s + x.n, 0), mas: partes.some((x) => x.mas) });

async function deReglas(carpeta, estado) {
  const traer = (f) => import(pathToFileURL(resolve(carpeta, f)).href);
  const [{ GRUPOS, PRACTICAS, CONCEPTOS }, { banco }, { generarEnlace }, { generarEnlaceXS }, { REPERTORIO }] = await Promise.all(["catalogo.js", "acordes.js", "enlaces.js", "enlaces-xs.js", "repertorio.js"].map(traer));
  const { generarMovimiento } = existsSync(resolve(carpeta, "movimientos.js")) ? await traer("movimientos.js") : {};
  const ids = (generar, pedido, vueltas) => distintas(() => { const e = generar(pedido); return e ? [e.id] : []; }, vueltas);
  function candado(id) {
    const p = PRACTICAS[id], c = p.conceptos[0], { familia, tipos } = CONCEPTOS[c], conBuenos = ["correcto", ...tipos.filter((t) => t !== "correcto")];
    if (familia === "Y") return { n: conBuenos.reduce((s, t) => s + banco()[t].length, 0), mas: false };
    if (familia === "XS") return sumar(conBuenos.map((tipo) => ids(generarEnlaceXS, { tipo }, 1200)));
    if (familia === "XN") return sumar(conBuenos.map((tipo) => ids(generarEnlace, { tipo, textura: p.textura })));
    if (familia === "MV") return sumar(tipos.map((tipo) => ids(generarMovimiento, { tipo }, 1200)));
    const n = REPERTORIO.filter(([foco]) => foco === c || (familia === "MF" && foco === "reposo")).length;
    return { n, mas: false, melodias: n, de: "app" };
  }
  // Los grupos que la página de los alumnos anuncia pero no abre todavía.
  const cerrados = /enPreparacion: .*\?\? \[(.*?)\]/.exec(readFileSync(resolve(carpeta, "principal.js"), "utf8"))?.[1] ?? "";
  const grupos = Object.entries(GRUPOS).map(([id, g]) => ({ id: `reglas-${id}`, titulo: g.titulo, curso: "Reglas de escritura, tema 4 de A3",
    ejercicios: g.candados.map((c) => ({ id: c, titulo: PRACTICAS[c].titulo, estado: cerrados.includes(`"${id}"`) ? "preparado" : estado, porPractica: PRACTICAS[c].total, ...candado(c) })) }));
  if (existsSync(resolve(carpeta, "escalas/ejercicios.js"))) grupos.push(...await deEscalas(traer, estado));
  return grupos;
}

async function deEscalas(traer, estado) {
  const { ESCALAS, deCurso, gruposDe, ponerCurso } = await traer("escalas/ejercicios.js"), { MELODIAS } = await traer("escalas/melodias.js");
  const J = JSON.stringify;
  const clave = (q) => [q.titulo, J(q.dadas), J(q.puestas), J(q.cifra), J(q.acordes?.map((a) => J(a.notas)).sort()), q.armadura, q.melodia && q.etiqueta, J(q.destino), J(q.par)].join("|");
  const cuenta = (curso, id) => { ponerCurso(curso); const { tanda, despues } = ESCALAS[id]; return distintas(() => [tanda, despues].filter(Boolean).flatMap((f) => f().map(clave)), 6000); };
  const enA3 = new Set(deCurso("A3"));
  const conMelodia = { "escalas-melodia": MELODIAS.filter((m) => !m.par).length, "escalas-aumentada": MELODIAS.filter((m) => m.par).length };
  return gruposDe("A4").map(([titulo, ids]) => ({ id: `escalas-${titulo}`, titulo, curso: "Escalas y acordes",
    ejercicios: ids.map((id) => ({ id, titulo: ESCALAS[id].titulo, estado, ...cuenta("A4", id), ...(conMelodia[id] && { melodias: conMelodia[id], de: "real" }), a3: enA3.has(id) ? cuenta("A3", id) : null })) }));
}

function deContrapunto(carpeta) {
  const sitio = vm.createContext({});
  for (const f of ["teoria", "celulas", "cadenas"]) vm.runInContext(readFileSync(resolve(carpeta, `js/${f}.js`), "utf8"), sitio);
  const [celulas, cadenas] = vm.runInContext(`[
    Celulas.TONALIDADES.reduce((s, t) => s + Celulas.todas({ tonalidad: t, registro: Celulas.REGISTRO_FICHA }).celulas.length, 0),
    Cadenas.TONALIDADES.reduce((s, t) => s + Cadenas.todas({ tonalidad: t }).cadenas.length, 0)]`, sitio);
  return { id: "contrapunto", titulo: "Contrapunto", curso: "Modo de Armonizar", ejercicios: [
    { id: "celulas", titulo: "Retardos, de uno en uno", estado: "publicado", n: celulas, mas: false }, { id: "cadenas", titulo: "Cadenas de retardos", estado: "publicado", n: cadenas, mas: false }] };
}

const cuestionarios = await deReglas(aqui("../../reglas").pathname, "publicado");
for (const carpeta of opciones.preparado) for (const g of await deReglas(carpeta, "preparado")) {
  const mio = cuestionarios.find((x) => x.id === g.id);
  if (!mio) cuestionarios.push(g);
  else mio.ejercicios.push(...g.ejercicios.filter((e) => !mio.ejercicios.some((x) => x.id === e.id)));
}
cuestionarios.push(deContrapunto(opciones.armonizar));

const publicados = resumirBanco(JSON.parse(readFileSync(resolve(opciones.armonizar, "banco.json"), "utf8")));
const lineas = (lista) => `[\n${lista.map((x) => `    ${JSON.stringify(x)}`).join(",\n")}\n  ]`;
writeFileSync(aqui("datos.json"), `{\n  "al": "${new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" })}",\n  "publicados": ${lineas(publicados)},\n  "cuestionarios": ${lineas(cuestionarios)}\n}\n`);
console.log(`${publicados.length} fragmentos publicados.`);
for (const g of cuestionarios) for (const e of g.ejercicios) console.log(`${g.titulo} · ${e.titulo} [${e.estado}]: ${e.mas ? "más de " : ""}${e.n}${e.melodias ? ` · ${e.melodias} melodías` : ""}${e.a3 ? ` · en A3, ${e.a3.mas ? "más de " : ""}${e.a3.n}` : ""}`);
