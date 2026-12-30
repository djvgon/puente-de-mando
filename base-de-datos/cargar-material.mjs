// Pone al día el material del índice de temas en la base de datos, y trae lo que el profesor ha corregido y pedido en él.
//   node base-de-datos/cargar-material.mjs subir …/indice     la carpeta con material.json, dibujos/ y partituras/ (no está aquí: este repositorio es público)
//   node base-de-datos/cargar-material.mjs apuntes salida.json
//   node base-de-datos/cargar-material.mjs contestar respuestas.json      [{ id, situacion: "hecha" | "no", respuesta }]
// En el entorno: REGISTRO_DATOS (…supabase.co/rest/v1) y REGISTRO_PUBLICA (la llave pública, la de la página). La del material, en LLAVE_DEL_MATERIAL o puesta por la red.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const { REGISTRO_DATOS, REGISTRO_PUBLICA, LLAVE_DEL_MATERIAL = "la-pone-la-red" } = process.env, [, , orden, donde] = process.argv;
async function rpc(f, cuerpo = {}) {
  for (let vez = 1; ; vez++) {
    const r = await fetch(`${REGISTRO_DATOS}/rpc/${f}`, { method: "POST", headers: { "content-type": "application/json", "x-llave": LLAVE_DEL_MATERIAL, ...(REGISTRO_PUBLICA && { apikey: REGISTRO_PUBLICA }) }, body: JSON.stringify(cuerpo) }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
    const t = await r.text();
    if (r.ok) return t ? JSON.parse(t) : null;
    if (vez === 3 || (r.status && r.status < 500)) throw new Error(`${f}: ${r.status} ${t.slice(0, 300)}`);   // repetir no duplica nada
    await new Promise((f) => setTimeout(f, 2000 * vez));
  }
}
const huella = (t) => createHash("sha256").update(t).digest("hex").slice(0, 32);

if (orden === "subir") {
  const piezas = new Map();
  for (const clase of ["dibujos", "partituras"]) if (existsSync(join(donde, clase))) for (const f of readdirSync(join(donde, clase)).filter((x) => x.endsWith(".json")))
    for (const [id, datos] of Object.entries(JSON.parse(readFileSync(join(donde, clase, f), "utf8")))) piezas.set(`${clase}/${f.slice(0, -5)}/${id}`, datos);
  const hay = await rpc("material_cargado"), faltan = [...piezas].filter(([k, d]) => hay[k] !== huella(d)), total = faltan.length;
  if (!piezas.size) throw new Error("Ahí no hay partituras: no se cambia nada.");
  while (faltan.length) {
    const tanda = []; let peso = 0;
    while (faltan.length && tanda.length < 100 && (!peso || peso + faltan[0][1].length < 1_500_000)) { const [clave, datos] = faltan.shift(); tanda.push({ clave, huella: huella(datos), datos }); peso += datos.length; }
    await rpc("poner_material", { p_piezas: tanda });
  }
  // La lista de fichas, la última: si algo se corta antes, lo que se ve sigue siendo lo de antes. Y solo entonces se quita lo que sobra.
  const fichas = JSON.stringify(JSON.parse(readFileSync(join(donde, "material.json"), "utf8")));
  if (hay.fichas !== huella(fichas)) await rpc("poner_material", { p_piezas: [{ clave: "fichas", huella: huella(fichas), datos: fichas }] });
  const sobran = Object.keys(hay).filter((k) => k !== "fichas" && !piezas.has(k));
  if (sobran.length) await rpc("quitar_material", { p_claves: sobran });
  console.log(`${piezas.size} dibujos y partituras: ${total} nuevos o cambiados, ${sobran.length} quitados. Fichas: ${hay.fichas === huella(fichas) ? "iguales" : "al día"}.`);
} else if (orden === "apuntes") {
  const l = await rpc("apuntes_del_material"); writeFileSync(donde, JSON.stringify(l, null, 1)); console.log(`${l.length} apuntes; ${l.filter((a) => a.situacion === "pendiente").length} peticiones pendientes.`);
} else if (orden === "contestar") {
  for (const { id, situacion, respuesta } of JSON.parse(readFileSync(donde, "utf8"))) console.log(id, (await rpc("contestar_material", { p_id: id, p_situacion: situacion, p_respuesta: respuesta })) ? "contestada" : "no estaba pendiente");
} else throw new Error("Di qué hacer: subir, apuntes o contestar.");
