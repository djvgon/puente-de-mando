// Lo que Diego ha enviado desde el Configurador, puesto en una copia de Armonizar para probarlo y publicarlo.
//   node armonizar/recoger-banco.mjs CARPETA_DE_ARMONIZAR            solo lo cuenta
//   node armonizar/recoger-banco.mjs CARPETA_DE_ARMONIZAR --aplicar  además lo escribe en su banco.json
//   DATOS=http://…                                                   otra base de datos (las pruebas)
// La carpeta ha de ser un clon de `main` recién traído y con su historia. Solo lee de la base de datos, sin llave ni cuenta.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import conf from "../pieza/configuracion.js";

const [carpeta, orden] = process.argv.slice(2);
if (!carpeta || (orden && orden !== "--aplicar")) { console.error("Uso: recoger-banco.mjs CARPETA_DE_ARMONIZAR [--aplicar]"); process.exit(2); }

// Las mismas huellas que el Configurador, con su mismo código.
const caja = vm.createContext({ console });
caja.window = caja;
for (const m of ["teoria", "reglas", "ejercicios", "banco"]) vm.runInContext(readFileSync(`${carpeta}/js/${m}.js`, "utf8"), caja, { filename: `${m}.js` });
const Banco = vm.runInContext("Banco", caja);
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
function contar(e) {
  const hay = publicado.get(e.id);
  const que = !e.contenido ? "SE QUITA" : !hay ? "nuevo" : `cambia ${cambia(hay, e.contenido).join(", ")}`;
  const ojo = [e.a_ciegas && "A CIEGAS: puede venir de una copia antigua; mirar que no deshaga nada publicado",
    e.contenido && Banco.huellaRota(e.contenido) && "está cerrado y su huella no cuadra"].filter(Boolean);
  console.log(`  ${e.id}  ${que}  (enviado ${e.enviado_en})${ojo.map((o) => `\n      OJO: ${o}`).join("")}`);
}
console.log(`Por publicar: ${listos.length}`);
listos.forEach(contar);
if (choques.length) {
  console.log(`Lo publicado ha cambiado desde que se enviaron, y NO se aplican: ${choques.length}`);
  choques.forEach(contar);
}

if (orden && listos.length) {
  for (const e of listos) e.contenido ? publicado.set(e.id, e.contenido) : publicado.delete(e.id);   // los que ya estaban, en su sitio; los nuevos, al final
  archivo.fragmentos = [...publicado.values()];
  archivo.creado = new Date().toISOString().slice(0, 10);
  writeFileSync(`${carpeta}/banco.json`, JSON.stringify(archivo, null, 1));
  console.log("Escrito en banco.json. Falta probarlo, la marca de versión, la fila de BITACORA.md y publicarlo.");
}
