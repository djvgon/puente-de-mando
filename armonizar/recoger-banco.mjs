// Lo que Diego envía desde el Configurador con «Actualizar ida y vuelta»: se recoge, se prueba y se deja listo en una copia de Armonizar.
//   node armonizar/recoger-banco.mjs CARPETA_DE_ARMONIZAR                          solo lo cuenta
//   node armonizar/recoger-banco.mjs CARPETA_DE_ARMONIZAR --aplicar                lo prueba y escribe en su banco.json lo que pasa
//   node armonizar/recoger-banco.mjs CARPETA_DE_ARMONIZAR --aplicar --vale=ID,ID   esos, aunque estuvieran retenidos, con el visto bueno de Diego
//   DATOS=http://…                                                                 otra base de datos (las pruebas)
// Lo pasa solo, cada pocos minutos, el programa de GitHub de Armonizar (.github/workflows/publicar-banco.yml). Lo que no pasa se queda
// sin publicar y se apunta en banco-retenido.json, de donde el Configurador lee el motivo. Los demás siguen adelante.
// La carpeta ha de ser un clon de `main` recién traído y con su historia. Solo lee de la base de datos, sin llave ni cuenta.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import conf from "../pieza/configuracion.js";
import { probar } from "./probar-fragmentos.mjs";

const [carpeta, ...ordenes] = process.argv.slice(2);
const aplicar = ordenes.includes("--aplicar"), vale = new Set(ordenes.find((o) => o.startsWith("--vale="))?.slice(7).split(","));
if (!carpeta || ordenes.some((o) => o !== "--aplicar" && !o.startsWith("--vale="))) { console.error("Uso: recoger-banco.mjs CARPETA_DE_ARMONIZAR [--aplicar [--vale=ID,ID]]"); process.exit(2); }

// Las mismas huellas que el Configurador, con su mismo código.
const caja = vm.createContext({ console });
caja.window = caja;
for (const m of ["teoria", "reglas", "ejercicios", "realizacion", "banco"]) vm.runInContext(readFileSync(`${carpeta}/js/${m}.js`, "utf8"), caja, { filename: `${m}.js` });
const { Banco, Teoria, Realizacion } = vm.runInContext("({ Banco, Teoria, Realizacion })", caja);
const huella = (e) => (e ? Banco.huellaEntera(e) : "");

const r = await fetch(`${process.env.DATOS ?? `${conf.direccion}/rest/v1`}/rpc/banco_enviado`, { method: "POST", body: "{}",
  headers: { "content-type": "application/json", ...(!process.env.DATOS && { apikey: conf.llavePublica }) } });
if (!r.ok) { console.error(`La base de datos contesta ${r.status}: ${await r.text()}`); process.exit(1); }
const enviados = await r.json();

const archivo = JSON.parse(readFileSync(`${carpeta}/banco.json`, "utf8"));
const publicado = new Map(archivo.fragmentos.map((e) => [e.id, e]));

// Si lo enviado llegó a publicarse después de enviarlo y luego se cambió otra vez, ya está atendido.
const git = (...a) => execFileSync("git", ["-C", carpeta, ...a], { maxBuffer: 1 << 28 }).toString();
let historia;
function sePublico({ id, contenido, enviado_en }) {
  historia ??= git("log", "--format=%H %cI", "--", "banco.json").trim().split("\n").filter(Boolean).map((l) => l.split(" ")).map(([c, cuando]) => ({ c, cuando }));
  return historia.filter((h) => new Date(h.cuando) > new Date(enviado_en)).some((h) => {
    h.banco ??= new Map(JSON.parse(git("show", `${h.c}:banco.json`)).fragmentos.map((e) => [e.id, e]));
    return huella(h.banco.get(id)) === huella(contenido);
  });
}

const listos = [], choques = [];
for (const e of enviados) {
  const hay = publicado.get(e.id);
  if (huella(hay) === huella(e.contenido)) continue;
  if (sePublico(e)) continue;
  ((e.base ?? "") === huella(hay) ? listos : choques).push(e);
}

const cambia = (a, b) => [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])]
  .filter((k) => k !== "tocado" && Banco.huellaEntera({ k: a?.[k] }) !== Banco.huellaEntera({ k: b?.[k] }));
const contar = (e, nota = "") => console.log(`  ${e.id}  ${!e.contenido ? "SE QUITA" : !publicado.has(e.id) ? "nuevo" : `cambia ${cambia(publicado.get(e.id), e.contenido).join(", ")}`}  (enviado ${e.enviado_en})${nota && `\n      ${nota}`}`);

// Lo que se ve sin abrir la aplicación. Devuelve los motivos para no publicarlo solo.
const quitados = listos.filter((e) => !e.contenido).length;
function dudas({ contenido: c, a_ciegas }) {
  const d = [];
  if (a_ciegas) d.push("no se sabe de qué versión partía tu navegador, y podría deshacer algo ya publicado");
  if (!c) { if (quitados > 10) d.push(`se quitan ${quitados} fragmentos de una vez`); return d; }
  if (typeof c.leccion !== "string" || !["bajo", "soprano"].some((v) => Array.isArray(c[v]?.compases) && Array.isArray(c[v]?.respuestas))) return [...d, "le falta la lección o la música"];
  if (/<|javascript:/i.test(JSON.stringify(c))) d.push("lleva código en alguno de sus textos");
  if (Banco.huellaRota(c)) d.push("está cerrado y ha cambiado después de cerrarlo");
  return d;
}
function paralelas(e) {
  const parte = e?.bajo ?? e?.soprano, voces = parte?.voces ?? e?.voces;
  return parte && voces ? Realizacion.paralelasEnVoces(Teoria.notasDeCompases(parte.compases), voces).map((x) => `lleva paralelas en las voces escritas: ${x.texto}`) : [];
}
// Solo cuenta lo que no le pasara ya a la versión publicada. A los alumnos solo les salen los cerrados: los demás no se juegan.
async function examinar(lista) {
  const motivos = new Map(lista.map((e) => [e.id, dudas(e)]));
  const jugar = lista.filter((e) => e.contenido?.cerrado && !motivos.get(e.id).length);
  if (!jugar.length) return motivos;
  const quejas = async (es) => {
    const m = await probar(carpeta, es);
    for (const e of es) try { m.get(e.id).push(...paralelas(e)); } catch (x) { m.get(e.id).push(`no se pueden leer sus voces (${x.message})`); }
    return m;
  };
  const ahora = await quejas(jugar.map((e) => e.contenido));
  const conQuejas = jugar.filter((e) => ahora.get(e.id).length && publicado.get(e.id)?.cerrado).map((e) => publicado.get(e.id));
  const antes = conQuejas.length ? await quejas(conQuejas) : new Map();
  for (const e of jugar) motivos.get(e.id).push(...ahora.get(e.id).filter((q) => !(antes.get(e.id) ?? []).includes(q)));
  return motivos;
}

const RETENIDO = `${carpeta}/banco-retenido.json`;
const antes = existsSync(RETENIDO) ? readFileSync(RETENIDO, "utf8") : "{}\n", retenidos = JSON.parse(antes);
const yaRetenido = (e) => !vale.has(e.id) && retenidos[e.id]?.huella === huella(e.contenido) && retenidos[e.id].base === (e.base ?? "");
const porMirar = listos.filter((e) => !yaRetenido(e));
const quedan = Object.fromEntries(listos.filter(yaRetenido).map((e) => [e.id, retenidos[e.id]]));

console.log(`Por publicar: ${porMirar.length}`);
porMirar.forEach((e) => contar(e));
if (listos.length > porMirar.length) { console.log(`Retenidos de antes: ${listos.length - porMirar.length}`); listos.filter(yaRetenido).forEach((e) => contar(e, retenidos[e.id].motivo)); }
if (choques.length) { console.log(`Lo publicado ha cambiado desde que se enviaron, y NO se aplican: ${choques.length}`); choques.forEach((e) => contar(e)); }

if (aplicar) {
  const motivos = await examinar(porMirar.filter((e) => !vale.has(e.id)));
  const buenos = porMirar.filter((e) => !motivos.get(e.id)?.length);
  for (const e of porMirar) if (!buenos.includes(e)) {
    quedan[e.id] = { huella: huella(e.contenido), base: e.base ?? "", motivo: motivos.get(e.id).join("; ") };
    console.log(`RETENIDO ${e.id}: ${quedan[e.id].motivo}`);
  }
  if (buenos.length) {
    for (const e of buenos) e.contenido ? publicado.set(e.id, e.contenido) : publicado.delete(e.id);   // los que ya estaban, en su sitio; los nuevos, al final
    archivo.fragmentos = [...publicado.values()];
    archivo.creado = new Date().toLocaleDateString("sv", { timeZone: "Europe/Madrid" });
    writeFileSync(`${carpeta}/banco.json`, JSON.stringify(archivo, null, 1));
  }
  const despues = JSON.stringify(quedan, null, 1) + "\n";
  if (despues !== antes && (existsSync(RETENIDO) || despues !== "{}\n")) writeFileSync(RETENIDO, despues);
  const ids = buenos.map((e) => e.id), asunto = !ids.length ? "Banco: retenido lo que no pasa las pruebas"
    : `Banco: ${ids.slice(0, 6).join(", ")}${ids.length > 6 ? ` y ${ids.length - 6} más` : ""}, desde el Configurador`;
  console.log(`Aplicados: ${ids.length}. Retenidos: ${Object.keys(quedan).length}.`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `asunto=${asunto}\n`);
}
