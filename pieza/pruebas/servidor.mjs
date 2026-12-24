// Sirve las páginas y hace de camino entre el navegador y la copia local de Supabase.
// `averia` decide qué le pasa a cada petición, para provocar los cortes de verdad:
//   "antes"    se corta sin llegar al servicio
//   "despues"  llega y se guarda, pero la respuesta se pierde por el camino
//   { estado, texto }  contesta otro en su lugar (un filtro de red, un servicio caído)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const RAIZ = new URL("../../", import.meta.url).pathname;
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };

// `carpetas`: qué se sirve en cada dirección. Sin decir nada, este repositorio en la raíz.
export async function servir({ ENTRADA, DATOS, LLAVE, carpetas = { "/": RAIZ } }) {
  const s = { averia: () => null, peticiones: [] };
  const servidor = createServer(async (pet, res) => {
    const trozos = [];
    try { for await (const t of pet) trozos.push(t); } catch { return; }   // el navegador se cerró a mitad de una petición
    const cuerpo = Buffer.concat(trozos), url = new URL(pet.url, "http://x");
    const destino = url.pathname.startsWith("/auth/v1/") ? ENTRADA + pet.url.slice(8) : url.pathname.startsWith("/rest/v1/") ? DATOS + pet.url.slice(8) : null;
    try {
      if (!destino) {
        const donde = Object.keys(carpetas).find((c) => url.pathname.startsWith(c)) ?? "/";
        const pedido = "/" + url.pathname.slice(donde.length);
        const ruta = join(carpetas[donde] ?? RAIZ, normalize(pedido.endsWith("/") ? pedido + "index.html" : pedido));
        const datos = await readFile(ruta).catch(() => null);
        res.writeHead(datos ? 200 : 404, { "content-type": `${TIPOS[extname(ruta)] ?? "text/plain"}; charset=utf-8` }).end(datos ?? "");
        return;
      }
      const p = { ruta: url.pathname, consulta: url.searchParams, cuerpo: cuerpo.length ? JSON.parse(cuerpo) : null };
      s.peticiones.push(p);
      const averia = await s.averia(p);
      if (averia === "antes") return void pet.socket.destroy();
      if (averia?.estado) return void res.writeHead(averia.estado, { "content-type": "text/html", ...averia.cabeceras }).end(averia.texto);
      const cabeceras = { "content-type": "application/json", ...(LLAVE && { apikey: LLAVE }) };
      if (pet.headers.authorization && pet.headers.authorization !== "Bearer inventada") cabeceras.authorization = pet.headers.authorization;
      const r = await fetch(destino, { method: pet.method, headers: cabeceras, body: cuerpo.length ? cuerpo : undefined, redirect: "manual" });
      const contestado = Buffer.from(await r.arrayBuffer());
      if (averia === "despues") return void pet.socket.destroy();
      res.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "application/json" }).end(contestado);
    } catch (error) { res.writeHead(502).end(String(error)); }
  });
  await new Promise((f) => servidor.listen(0, "127.0.0.1", f));
  s.origen = `http://localhost:${servidor.address().port}`;
  s.cerrar = () => { servidor.closeAllConnections(); servidor.close(); };
  return s;
}
