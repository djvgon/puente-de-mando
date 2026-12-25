// Sirve esta carpeta para las comprobaciones.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
export function servir(raiz = new URL("../", import.meta.url).pathname) {
  const s = createServer(async (pet, res) => {
    const ruta = normalize(new URL(pet.url, "http://x").pathname), datos = await readFile(join(raiz, ruta === "/" ? "index.html" : ruta)).catch(() => null);
    res.writeHead(datos ? 200 : 404, { "content-type": `${TIPOS[extname(ruta)] ?? "text/html"}; charset=utf-8` }).end(datos ?? "");
  });
  return new Promise((listo) => s.listen(0, () => listo({ direccion: `http://localhost:${s.address().port}/`, cerrar: () => s.close() })));
}
