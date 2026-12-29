// Ida y vuelta con MuseScore: la partitura de una ficha sale en MusicXML y vuelve en el archivo que él guarde o exporte.
import { comprimir, descomprimir, empaquetar, sacar } from "./zip.js";
const pedidas = new Map(), TOPE = 240_000;           // lo que cabe en un apunte
async function partituraDe([grupo, id]) {
  if (!pedidas.has(grupo)) { const p = fetch(new URL(`indice/partituras/${grupo}.json`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(grupo); return r.json(); }); p.catch(() => pedidas.delete(grupo)); pedidas.set(grupo, p); }
  const x = (await pedidas.get(grupo))[id]; if (!x) throw new Error(id); return x;
}
// Va dentro de un .zip porque el navegador de la página no deja guardar un .musicxml suelto.
export async function paraMuseScore(f) {
  const nombre = `${f.id} ${f.obra ?? ""}`.normalize("NFD").replace(/[^\w .-]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
  return { filename: `${nombre}.zip`, data: empaquetar(`${nombre}.musicxml`, await partituraDe(f.partitura)) };
}

const aTexto = (b) => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const aBytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const leer = (b) => new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? "utf-16le" : b[0] === 0xfe && b[1] === 0xff ? "utf-16be" : "utf-8").decode(b);
const NO = "Ese archivo no es una partitura que se pueda leer. En MuseScore: Archivo, Exportar, y elige MusicXML.";

// Lo que se guarda en el apunte: { nombre, tipo: "musicxml" | "mscz", datos }. El de MuseScore se guarda tal cual, pero aquí no se puede dibujar.
export async function recibir(archivo) {
  if (archivo.size > 20_000_000) throw new Error("Ese archivo es demasiado grande para un fragmento.");
  const bytes = new Uint8Array(await archivo.arrayBuffer()), esZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  let tipo = "musicxml", datos;
  try {
    if (esZip && (await sacar(bytes, (n) => /\.mscx$/i.test(n)))) { tipo = "mscz"; datos = bytes; }
    else { const xml = leer(esZip ? await sacar(bytes, (n) => /\.(musicxml|xml)$/i.test(n) && !/^(META-INF|__MACOSX)\//.test(n)) : bytes);
      if (!/<score-(partwise|timewise)[\s>]/.test(xml)) throw new Error();
      datos = await comprimir(new TextEncoder().encode(xml.replace(/^\uFEFF/, "").replace(/^(<\?xml[^>]*?)\s+encoding=["'][^"']*["']/, "$1"))); }
  } catch { throw new Error(NO); }
  const x = { nombre: archivo.name.slice(0, 150), tipo, datos: aTexto(datos) };
  if (x.datos.length > TOPE) throw new Error(tipo === "mscz" ? "Ese archivo pesa demasiado para guardarlo aquí. En MuseScore: Archivo, Exportar, y elige MusicXML." : "Esa partitura pesa demasiado para guardarla aquí. Sube solo el fragmento, no la obra entera.");
  return x;
}
export const textoDe = async (x) => (x.tipo === "musicxml" ? leer(await descomprimir(aBytes(x.datos))) : null);
