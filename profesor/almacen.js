// El material del índice que no es público, y lo que el profesor corrige y pide en él: todo en la base de datos, y solo lo alcanza él.
// Lo que hay que tener en ella: base-de-datos/016-material.sql. Se carga con base-de-datos/cargar-material.mjs. Si aún no está, el índice se ve igual, pero solo para consultar.
const TANDA = 40;          // cuántas partituras caben en cada viaje
const guardarArchivo = ({ filename, data }) => { const url = URL.createObjectURL(data), a = Object.assign(document.createElement("a"), { href: url, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };

export function crearAlmacen(rpc) {
  let apuntes = null, oyente = null, alFallar = null, hilo = null;
  const avisar = () => { if (apuntes) oyente?.(apuntes); };

  // Las partituras se piden según van saliendo, juntas las que salen a la vez, y se guardan mientras la página esté abierta.
  const leidas = new Map(), cola = new Map(); let citado = false;
  async function traer() {
    citado = false;
    const tanda = [...cola].splice(0, TANDA); for (const [k] of tanda) cola.delete(k);
    if (cola.size) citar();
    try { const d = await rpc("leer_material", { p_claves: tanda.map(([k]) => k) }); for (const [k, p] of tanda) k in d ? p.bien(d[k]) : p.mal(new Error(k)); }
    catch (error) { for (const [, p] of tanda) p.mal(error); }
  }
  const citar = () => { if (!citado) { citado = true; setTimeout(traer); } };
  function leer(clave) {
    if (!leidas.has(clave)) {
      const p = new Promise((bien, mal) => cola.set(clave, { bien, mal })); citar();
      p.catch(() => leidas.delete(clave)); leidas.set(clave, p);
    }
    return leidas.get(clave);
  }

  return {
    leer,
    // null: hay sitio, pero todavía no se ha cargado nada. Falla si no hay sitio o no se puede leer.
    async fichas() { const d = await rpc("leer_material", { p_claves: ["fichas"] }); return d.fichas ? JSON.parse(d.fichas) : null; },
    escuchar(f, si) { oyente = f; alFallar = si; apuntes = null; rpc("apuntes_del_material").then((l) => { apuntes = l; avisar(); }).catch(() => alFallar?.()); },
    async poner(id, { id: _, ...x }) { await rpc("apuntar_material", { p_id: id, p_datos: x }); apuntes = [...(apuntes ?? []).filter((a) => a.id !== id), { ...structuredClone(x), id }]; avisar(); },
    bajar: async (x) => guardarArchivo(x),
    dibujar(xml) {
      if (!hilo) {
        hilo = { w: new Worker(new URL("./verovio/dibujar.js", import.meta.url), { type: "module" }), n: 0, esperan: new Map() };
        hilo.w.onmessage = ({ data: { n, svg } }) => { const p = hilo.esperan.get(n); hilo.esperan.delete(n); svg ? p.bien(svg) : p.mal(new Error("no se ha podido dibujar")); };
        hilo.w.onerror = () => { const { esperan } = hilo; hilo = null; for (const p of esperan.values()) p.mal(new Error("no se ha podido dibujar")); };
      }
      return new Promise((bien, mal) => { hilo.esperan.set(++hilo.n, { bien, mal }); hilo.w.postMessage({ n: hilo.n, xml }); });
    },
  };
}

// Sin base de datos (la vista previa): los mismos datos, en archivos junto a la página, agrupados por colección.
const pedidos = new Map();
export const deArchivos = {
  async fichas() { const r = await fetch(new URL("indice/material.json", import.meta.url)); return r.ok ? r.json() : null; },
  async leer(clave) {
    const [clase, grupo, id] = clave.split("/"), donde = `${clase}/${grupo}`;
    if (!pedidos.has(donde)) { const p = fetch(new URL(`indice/${donde}.json`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(donde); return r.json(); }); p.catch(() => pedidos.delete(donde)); pedidos.set(donde, p); }
    const x = (await pedidos.get(donde))[id]; if (!x) throw new Error(clave); return x;
  },
};
