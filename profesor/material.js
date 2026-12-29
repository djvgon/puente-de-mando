// «Buscar en todo el material»: cada fragmento con su partitura, su estado y lo que se dijo de él, con un buscador y filtros.
import { h, cuantos } from "./piezas.js";
import { CLASES, INDICE, PROCEDENCIAS, USOS } from "./indice/temas.js";

const TANDA = 20;
// Los dibujos vienen por colecciones, y cada una se pide cuando hace falta por primera vez.
const pedidos = new Map();
function dibujosDe(grupo) {
  if (!pedidos.has(grupo)) pedidos.set(grupo, fetch(new URL(`indice/dibujos/${grupo}.json`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(grupo); return r.json(); }));
  return pedidos.get(grupo);
}
function partitura([grupo, id], nombre) {
  const img = h("img", { alt: `Partitura: ${nombre}` }), papel = h("button.papel", { type: "button", ariaLabel: `Ver más grande: ${nombre}`, onclick: () => img.src && ampliar(img.src, nombre) }, img);
  dibujosDe(grupo).then((d) => { const x = d[id]; if (!x) throw new Error(id); img.src = x.startsWith("data:") ? x : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(x)}`; }).catch(() => papel.replaceWith(h("p.sin-papel", {}, "No se ha podido leer la partitura.")));
  return papel;
}
function ampliar(src, nombre) {
  const d = h("dialog.ampliada", { onclose: () => d.remove(), onclick: () => d.close() }, h("p", {}, h("b", {}, nombre), h("button", { type: "button" }, "Cerrar")), h("div.papel", {}, h("img", { src, alt: `Partitura: ${nombre}` })));
  document.body.append(d); d.showModal();
}
const TEMAS = Object.fromEntries(INDICE.flatMap(({ curso, temas }) => temas.map((t) => [t.id, `${curso} · ${t.n}. ${t.titulo}`])));
const liso = (t) => t.normalize("NFD").replace(/[\u0300-\u0336]/g, "").toLowerCase().replace(/[.«»"]/g, "");
const ESTADO_LARGO = { publicado: "Publicado", preparado: "Vale, sin publicar", revisar: "Sin revisar", reservado: "Reservado para más adelante", no: "No vale", idea: "Por buscar: aún sin partitura" };

export function crearBuscador(fichas, colecciones, direccion) {
  const coleccion = new Map(colecciones.map((c) => [c.id, c])), orden = [...Object.keys(TEMAS), undefined];
  const todas = fichas.map((f) => ({ ...f, texto: liso([f.id, f.obra, f.tono, f.compas && `compás ${f.compas}`, f.compases, f.cif, f.contenido, f.ejercicio, f.forma, f.cadencias, f.nota, f.ojo, f.grabacion, f.leccion, TEMAS[f.tema], ESTADO_LARGO[f.estado], CLASES[f.clase], ...f.uso.map((u) => USOS[u]), coleccion.get(f.col)?.titulo].filter(Boolean).join(" · ")) }))
    .map((f) => ({ ...f, junto: f.texto.replace(/\s/g, "") }))
    .sort((a, b) => orden.indexOf(a.tema) - orden.indexOf(b.tema));
  const FILTROS = {
    uso: ["Para qué", USOS, (f, v) => f.uso.includes(v)],
    clase: ["Qué música", CLASES, (f, v) => f.clase === v],
    estado: ["Estado", ESTADO_LARGO, (f, v) => f.estado === v],
    tema: ["Tema de Armonía", { ...TEMAS, sin: "Sin tema de Armonía" }, (f, v) => (f.tema ?? "sin") === v],
    contenido: ["Contenido", Object.fromEntries([...new Set(todas.filter((f) => !f.uso.includes("formal")).map((f) => f.contenido).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")).map((c) => [c, c[0].toUpperCase() + c.slice(1)])), (f, v) => f.contenido === v],
  };
  let puestos = {}, texto = "", hasta = TANDA;
  const vale = (f, menos) => Object.entries(puestos).every(([k, v]) => !v || k === menos || FILTROS[k][2](f, v)) && liso(texto).split(/\s+/).filter(Boolean).every((p) => f.texto.includes(p) || f.junto.includes(p));

  const caja = h("input", { type: "search", placeholder: "Obra, BWV, tono, acordes, «segunda aumentada»…", ariaLabel: "Buscar", oninput: () => { texto = caja.value; hasta = TANDA; pintar(); } });
  const listas = Object.fromEntries(Object.entries(FILTROS).map(([k, [rotulo]]) => [k, h("select", { ariaLabel: rotulo, onchange: (e) => { puestos[k] = e.target.value; hasta = TANDA; pintar(); } })]));
  const cuantas = h("p.cuantas", { role: "status" }), lista = h("ul.fichas"), mas = h("button", { type: "button", onclick: () => { hasta += TANDA; pintar(); } }), limpiar = h("button.enlace", { type: "button", onclick: () => { poner({}); caja.focus(); } }, "Quitar los filtros");

  function ficha(f) {
    const c = coleccion.get(f.col), abre = f.estado !== "publicado" ? null : f.ejemplo ? `https://djvgon.github.io/armonizar/index.html#e=${f.ejemplo}` : f.enlace ?? direccion(f.id);
    const dato = (rotulo, valor) => valor && h("div", {}, h("dt", {}, rotulo), h("dd", {}, valor));
    const nombre = f.obra || `Fragmento ${f.id}`, publicado = f.estado === "publicado" && !f.col;
    return h("li.ficha", {},
      h("h3", {}, nombre, f.compases && h("small", {}, `, cc. ${f.compases}`)),
      h("p.situacion", {}, h(`span.pieza.${f.procedencia}.${f.estado}`), " ", h("b", {}, ESTADO_LARGO[f.estado]), f.abierto && ", pero sin cerrar: a los alumnos no les sale", publicado && f.obra && ` · ${f.id}`, ` · ${PROCEDENCIAS[f.procedencia] === "Partituras reales" ? CLASES[f.clase] : PROCEDENCIAS[f.procedencia]}`),
      f.dibujo ? partitura(f.dibujo, nombre) : h("p.sin-papel", {}, f.estado === "idea" ? "Sin partitura todavía." : "La partitura no está aquí."),
      h("dl", {}, dato("Tono", f.tono), dato("Compás", f.compas), dato("Acordes", f.cif), dato("Contenido", f.contenido), dato("Tema", TEMAS[f.tema] ?? f.leccion), dato("Ejercicio", f.ejercicio), dato("Forma", f.forma), dato("Cadencias", f.cadencias), dato("Grabación", f.grabacion),
        dato(f.col?.startsWith("c-") || f.estado === "idea" || f.estado === "reservado" ? "Nota" : "Lo que dijiste", f.nota), dato("Ojo", f.ojo), dato("Aparte", f.aparte), dato("También", f.tambien?.join(". "))),
      (abre || c) && h("p.origen", {}, c && (c.enlace ? h("a", { href: c.enlace, target: "_blank", rel: "noopener" }, c.titulo) : c.titulo), c && f.n && `, n.º ${f.n}`, abre && c && " · ", abre && h("a", { href: abre, target: "_blank", rel: "noopener" }, f.col ? "Abrirlo en la web" : "Abrirlo en Armonizar")));
  }
  function pintar() {
    const salen = todas.filter((f) => vale(f));
    // En cada lista, cuántos quedarían con lo demás que ya está puesto.
    for (const [k, [rotulo, opciones, si]] of Object.entries(FILTROS)) {
      const base = todas.filter((f) => vale(f, k)), l = Object.entries(opciones).map(([v, t]) => [v, t, base.filter((f) => si(f, v)).length]).filter(([v, , n]) => n || v === puestos[k]);
      listas[k].replaceChildren(h("option", { value: "" }, `${rotulo}: todo`), ...l.map(([v, t, n]) => h("option", { value: v }, `${t} (${n})`)));
      listas[k].value = puestos[k] ?? ""; listas[k].classList.toggle("puesto", !!puestos[k]);
    }
    cuantas.textContent = salen.length ? cuantos(salen.length, "fragmento", "fragmentos") : "Ningún fragmento con eso.";
    lista.replaceChildren(...salen.slice(0, hasta).map(ficha));
    mas.hidden = salen.length <= hasta; mas.textContent = `Ver ${Math.min(TANDA, salen.length - hasta)} más`;
    limpiar.hidden = !texto && !Object.values(puestos).some(Boolean);
  }
  function poner(f) { puestos = { ...f }; texto = caja.value = ""; hasta = TANDA; pintar(); }
  pintar();
  return { poner, nodo: h("div.material", { hidden: true }, h("div.busca", {}, caja, ...Object.values(listas)), h("div.resumen", {}, cuantas, limpiar), lista, mas) };
}
