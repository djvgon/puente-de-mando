// «Buscar en todo el material»: cada fragmento con su partitura, su estado y lo que se dijo de él, con un buscador y filtros.
import { h, cuantos, fechaCorta } from "./piezas.js";
import { paraMuseScore, recibir, textoDe } from "./musescore.js";
import { CLASES, INDICE, PROCEDENCIAS, USOS, deArmonizar, esDe, seCorrige } from "./indice/temas.js";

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
const TEMAS = Object.fromEntries(INDICE.flatMap(({ curso, materia, temas }) => temas.map((t) => [t.id, `${curso}${materia ? "-" : " · "}${t.n}. ${t.titulo}`])));
const liso = (t) => t.normalize("NFD").replace(/[\u0300-\u0336]/g, "").toLowerCase().replace(/[.«»"]/g, "");
const ESTADO_LARGO = { publicado: "Publicado", preparado: "Vale, sin publicar", revisar: "Sin revisar", reservado: "Reservado para más adelante", no: "No vale", idea: "Por buscar: aún sin partitura" };

const ROTULOS = { estado: "Estado", tema: "Tema", procedencia: "De dónde sale", obra: "Obra", compases: "Compases de la obra", tono: "Tono", contenido: "Contenido", nota: "Tu nota" };
const SITUACION = { pendiente: "Pedido, pendiente", hecha: "Hecho", no: "No se ha hecho" };
const enPalabras = (campo, v) => (campo === "tema" ? TEMAS[v] ?? "sin tema" : campo === "estado" ? ESTADO_LARGO[v] : campo === "procedencia" ? PROCEDENCIAS[v] : v || "nada");

export function crearBuscador(origen, colecciones, direccion, almacen) {
  const coleccion = new Map(colecciones.map((c) => [c.id, c])), orden = [...Object.keys(TEMAS), undefined], sitio = new Map(origen.map((f) => [f.id, orden.indexOf(f.tema)]));
  const preparar = (fichas) => fichas.map((f) => ({ ...f, texto: liso([f.id, f.obra, f.tono, f.compas && `compás ${f.compas}`, f.compases, f.cif, f.contenido, f.ejercicio, f.forma, f.cadencias, f.nota, f.ojo, f.grabacion, f.leccion, TEMAS[f.tema], ...(f.otrosTemas ?? []).map((t) => TEMAS[t]), ESTADO_LARGO[f.estado], CLASES[f.clase], ...f.uso.map((u) => USOS[u]), ...(f.peticiones ?? []).map((p) => p.texto), f.revision?.motivo, coleccion.get(f.col)?.titulo].filter(Boolean).join(" · ")) }))
    .map((f) => ({ ...f, junto: f.texto.replace(/\s/g, "") }))
    .sort((a, b) => sitio.get(a.id) - sitio.get(b.id));          // por el tema de origen: al corregirlo, la ficha no salta de sitio
  let todas = preparar(origen), listo = false;
  const contenidos = () => [...new Set(todas.filter((f) => !f.uso.includes("formal")).map((f) => f.contenido).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const FILTROS = {
    uso: ["Para qué", () => USOS, (f, v) => f.uso.includes(v)],
    clase: ["Qué música", () => CLASES, (f, v) => f.clase === v],
    estado: ["Estado", () => ESTADO_LARGO, (f, v) => f.estado === v],
    tema: ["Tema", () => ({ ...TEMAS, sin: "Sin tema" }), (f, v) => (v === "sin" ? !f.tema : esDe(f, v))],
    contenido: ["Contenido", () => Object.fromEntries(contenidos().map((c) => [c, c[0].toUpperCase() + c.slice(1)])), (f, v) => f.contenido === v],
    aviso: ["Avisos", () => ({ otra: "Vuelve a mirarlos", abierto: "Publicados sin cerrar" }), (f, v) => (v === "otra" ? !!f.revision : !!f.abierto)],
    ...(almacen && { tuyo: ["Tus cambios", () => ({ pendiente: "Con algo pedido, pendiente", contestado: "Con algo pedido, contestado", corregido: "Corregidos por ti" }), (f, v) => (v === "corregido" ? !!f.corregido : !!f.peticiones?.some((p) => (p.situacion === "pendiente") === (v === "pendiente")))] }),
  };
  let puestos = {}, texto = "", hasta = TANDA;
  const quietas = new Set();               // las recién corregidas no desaparecen de la lista hasta que se cambia el filtro
  const vale = (f, menos) => Object.entries(puestos).every(([k, v]) => !v || k === menos || FILTROS[k][2](f, v)) && liso(texto).split(/\s+/).filter(Boolean).every((p) => f.texto.includes(p) || f.junto.includes(p));

  const alFiltrar = () => { hasta = TANDA; quietas.clear(); pintar(); };
  const caja = h("input", { type: "search", placeholder: "Obra, BWV, tono, acordes, «segunda aumentada»…", ariaLabel: "Buscar", oninput: () => { texto = caja.value; alFiltrar(); } });
  const listas = Object.fromEntries(Object.entries(FILTROS).map(([k, [rotulo]]) => [k, h("select", { ariaLabel: rotulo, onchange: (e) => { puestos[k] = e.target.value; alFiltrar(); } })]));
  const cuantas = h("p.cuantas", { role: "status" }), lista = h("ul.fichas"), mas = h("button", { type: "button", onclick: () => { hasta += TANDA; pintar(); } }), limpiar = h("button.enlace", { type: "button", onclick: () => { poner({}); caja.focus(); } }, "Quitar los filtros");
  const guardado = almacen && h("p.explica", { role: "status" }, "Abriendo tus correcciones…");

  function ficha(f) {
    const c = coleccion.get(f.col), abre = f.estado !== "publicado" ? null : f.ejemplo ? `https://djvgon.github.io/armonizar/index.html#e=${f.ejemplo}` : f.enlace ?? direccion(f.id);
    const dato = (rotulo, valor) => valor && h("div", {}, h("dt", {}, rotulo), h("dd", {}, valor));
    const nombre = f.obra || `Fragmento ${f.id}`, publicado = deArmonizar(f);
    const li = h("li.ficha", {},
      h("h3", {}, nombre, f.compases && h("small", {}, `, cc. ${f.compases}`)),
      h("p.situacion", {}, h(`span.pieza.${f.procedencia}.${f.estado}`), " ", h("b", {}, ESTADO_LARGO[f.estado]), f.abierto && ", pero sin cerrar: a los alumnos no les sale", publicado && f.obra && ` · ${f.id}`, ` · ${PROCEDENCIAS[f.procedencia] === "Partituras reales" ? CLASES[f.clase] : PROCEDENCIAS[f.procedencia]}`),
      f.revision && h("div.apunte.otra-vez", {}, h("b", {}, "Vuelve a mirarlo"), h("p", {}, f.revision.motivo), f.revision.enlace?.startsWith("https://") && h("p", {}, h("a", { href: f.revision.enlace, target: "_blank", rel: "noopener" }, "Verlo con más detalle"))),
      f.dibujo ? partitura(f.dibujo, nombre) : h("p.sin-papel", {}, f.estado === "idea" ? "Sin partitura todavía." : "La partitura no está aquí."),
      h("dl", {}, dato("Tono", f.tono), dato("Compás", f.compas), dato("Acordes", f.cif), dato("Contenido", f.contenido), dato("Tema", TEMAS[f.tema] ?? f.leccion), dato("Sirve también en", f.otrosTemas?.map((t) => TEMAS[t]).filter(Boolean).join(". ")), dato("Ejercicio", f.ejercicio), dato("Forma", f.forma), dato("Cadencias", f.cadencias), dato("Grabación", f.grabacion),
        dato(!("nota" in (f.corregido ?? {})) && (f.col?.startsWith("c-") || f.estado === "idea" || f.estado === "reservado") ? "Nota" : "Lo que dijiste", f.nota), dato("Ojo", f.ojo), dato("Aparte", f.aparte), dato("También", f.tambien?.join(". "))),
      (abre || c) && h("p.origen", {}, c && (c.enlace ? h("a", { href: c.enlace, target: "_blank", rel: "noopener" }, c.titulo) : c.titulo), c && f.n && `, n.º ${f.n}`, abre && c && " · ", abre && h("a", { href: abre, target: "_blank", rel: "noopener" }, f.col ? "Abrirlo en la web" : "Abrirlo en Armonizar")));
    if (listo) li.append(...tuyo(f, nombre, li));
    return li;
  }

  // ---------- Corregir los datos y pedir cambios ----------
  const abiertas = new Set();               // las que tienen algo a medio escribir: no se vuelven a pintar
  const apuntar = (de, x, id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`) => almacen.poner(id, { al: new Date().toISOString(), de, ...x });
  function tuyo(f, nombre, li) {
    const zona = h("div.tuyo"), acciones = h("p.acciones");
    const cerrar = () => { abiertas.delete(f.id); zona.replaceChildren(); acciones.hidden = false; pintar(); nodos.get(f.id)?.li.querySelector(".acciones button")?.focus({ preventScroll: true }); };
    // Un formulario al pie de la ficha. El apunte lleva siempre el mismo nombre: si falla y se repite, no se guarda dos veces.
    function formulario(titulo, campos, guardar, boton) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, aviso = h("p.aviso-ficha", { role: "alert" }), enviar = h("button.principal", { type: "submit" }, boton);
      const form = h("form", { ariaLabel: `${titulo}: ${nombre}`, onsubmit: async (e) => {
        e.preventDefault(); aviso.textContent = "";
        let x; try { x = await guardar(); } catch (error) { aviso.textContent = error.message; return; }
        if (!x) return cerrar();
        enviar.disabled = true; enviar.textContent = "Guardando…";
        const tarda = setTimeout(() => { aviso.textContent = "Está tardando. Comprueba la conexión; no cierres la página."; }, 8000);
        try { quietas.add(f.id); await apuntar(f.id, x, id); cerrar(); }
        catch { aviso.textContent = "No se ha podido guardar. Lo que has escrito sigue aquí: vuelve a intentarlo."; enviar.disabled = false; enviar.textContent = boton; }
        finally { clearTimeout(tarda); }
      } }, h("b", {}, titulo), campos, aviso, h("p.botones", {}, enviar, h("button", { type: "button", onclick: cerrar }, "Cancelar")));
      abiertas.add(f.id); acciones.hidden = true; zona.replaceChildren(form); form.querySelector("select, input, textarea").focus();
    }
    function corregir() {
      const opciones = (o, v) => Object.entries(o).map(([k, t]) => h("option", { value: k, selected: k === v }, t)), { publicado: _, ...estados } = ESTADO_LARGO;
      const campo = { estado: (v) => h("select", {}, opciones(estados, v)), tema: (v) => h("select", {}, opciones({ "": "Sin tema", ...TEMAS }, v)), procedencia: (v) => h("select", {}, opciones(PROCEDENCIAS, v)),
        contenido: (v) => h("input", { value: v, maxLength: 200, list: "contenidos-que-hay" }), nota: (v) => h("textarea", { value: v, rows: 3, maxLength: 2000 }) };
      const puestos = Object.keys(ROTULOS).filter((k) => seCorrige(f, k)).map((k) => [k, f[k] ?? "", (campo[k] ?? ((v) => h("input", { value: v, maxLength: 200 })))(f[k] ?? "")]);
      formulario("Corregir los datos", [puestos.map(([k, , e]) => h("label", {}, ROTULOS[k], e)), h("datalist", { id: "contenidos-que-hay" }, contenidos().map((c) => h("option", { value: c }))),
        deArmonizar(f) && h("p.explica", {}, "El estado, el tema y el tono salen de Armonizar. Para cambiarlos, pídelo.")],
        () => { const campos = Object.fromEntries(puestos.map(([k, antes, e]) => [k, antes, e.value.trim()]).filter(([, antes, v]) => v !== antes).map(([k, , v]) => [k, v])); return Object.keys(campos).length ? { campos } : null; }, "Guardar");
    }
    const pedir = () => { const t = h("textarea", { rows: 3, maxLength: 2000, placeholder: "Por ejemplo: pásalo a 3/4, o en el compás 2 el tenor debería ir a re" });
      formulario("Pedir un cambio", h("label", {}, "Qué quieres cambiar", t), () => (t.value.trim() ? { texto: t.value.trim(), situacion: "pendiente" } : null), "Pedirlo"); };
    // La ida y la vuelta de MuseScore. La que vuelve es una petición más: queda pendiente y la de la ficha no cambia hasta que se repase.
    const dibujada = (x, rotulo) => {
      const caja = h("div.devuelta", {}, h("p", {}, x.tipo === "mscz" ? "Es un archivo de MuseScore: se guarda, pero aquí no se puede dibujar hasta que se repase." : "Dibujando la partitura…"));
      if (x.tipo !== "mscz") textoDe(x).then((t) => almacen.dibujar(t)).then((svg) => { const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        caja.replaceChildren(h("button.papel", { type: "button", ariaLabel: `Ver más grande: ${rotulo}, ${nombre}`, onclick: () => ampliar(src, `${rotulo}: ${nombre}`) }, h("img", { src, alt: `${rotulo}: ${nombre}` }))); }).catch(() => caja.replaceChildren(h("p", {}, "El archivo se ha leído, pero no se ha podido dibujar aquí.")));
      return caja;
    };
    async function descargar() {
      const b = acciones.querySelector(".ida"); b.disabled = true; dicho.textContent = "Preparando la partitura…";
      try { await almacen.bajar(await paraMuseScore(f)); dicho.textContent = "Ya está en tus descargas. Es un .zip: ábrelo con doble clic y abre con MuseScore el archivo que sale. Cuando la tengas corregida, en MuseScore elige Archivo, Exportar, MusicXML, y sube aquí ese archivo."; }
      catch (e) { dicho.textContent = e?.code === "declined" ? "No se ha descargado." : "No se ha podido descargar. Vuelve a intentarlo."; }
      b.disabled = false;
    }
    function devolver() {
      let traida = null, vez = 0;
      const vista = h("div", { role: "status" }), nota = h("textarea", { rows: 2, maxLength: 2000, placeholder: "Por ejemplo: he cambiado el tenor del compás 2" });
      const archivo = h("input", { type: "file", onchange: async () => {
        const v = ++vez, a = archivo.files[0]; traida = null; vista.replaceChildren(); if (!a) return;
        try { const x = await recibir(a); if (v !== vez) return; traida = x; vista.replaceChildren(h("p", {}, "Así se lee tu archivo:"), dibujada(x, "Tu partitura")); }
        catch (e) { if (v === vez) vista.replaceChildren(h("p.aviso-ficha", {}, e.message)); }
      } });
      formulario("Subir la partitura corregida", [h("p.explica", {}, "La que exportes en MuseScore como MusicXML. La de la ficha no cambia todavía: antes se repasa qué has cambiado."), h("label", {}, "Archivo", archivo), vista, h("label", {}, "Qué has cambiado (si quieres)", nota)],
        () => { if (!traida) throw new Error("Elige antes el archivo de la partitura."); return { texto: nota.value.trim() || "Partitura corregida, sin nota.", situacion: "pendiente", partitura: traida }; }, "Subirla");
    }
    const dicho = h("p.explica", { role: "status" });
    const boton = (t, hacer) => h("button", { type: "button", onclick: hacer }, t);
    const directo = (t, hacer) => { const b = h("button.enlace", { type: "button", onclick: async () => { b.disabled = true; quietas.add(f.id); try { await hacer(); } catch { b.disabled = false; b.textContent = `${t}: no se ha podido, repítelo`; } } }, t); return b; };
    // Se contesta aquí mismo.
    if (f.revision) {
      const decir = (t, estado) => { const b = directo(t, () => apuntar(f.id, { visto: f.revision.al, ...(seCorrige(f, "estado") && f.estado !== estado && { campos: { estado } }) })); b.className = ""; return b; };
      li.querySelector(".otra-vez").append(h("p.botones", {}, decir("Vale", "preparado"), seCorrige(f, "estado") && decir("No vale", "no")), h("p", {}, "Si hay que tocar algo, pídelo al pie."));
    }
    acciones.append(boton("Corregir los datos", corregir), boton("Pedir un cambio", pedir));
    if (f.partitura && almacen.bajar) { const b = boton("Descargar para MuseScore", descargar); b.className = "ida"; acciones.append(b); }
    if (f.partitura && almacen.dibujar) acciones.append(boton("Subir la corregida", devolver));
    return [
      f.corregido && h("div.apunte", {}, h("b", {}, "Corregido por ti"), h("ul", {}, Object.entries(f.corregido).map(([k, v]) => h("li", {}, `${ROTULOS[k]}. Antes: ${enPalabras(k, v)}`))), directo("Volver a lo de antes", () => apuntar(f.id, { campos: f.corregido }))),
      ...(f.peticiones ?? []).map((p) => h(`div.apunte.${p.situacion}`, {}, h("b", {}, SITUACION[p.situacion]), ` · ${fechaCorta(p.al)}`, h("p", {}, p.texto), p.partitura && [h("p", {}, `Tu archivo: ${p.partitura.nombre}`), dibujada(p.partitura, "Tu partitura corregida")], p.respuesta && h("p", {}, h("b", {}, "Respuesta: "), p.respuesta), p.situacion === "pendiente" && directo("Retirar la petición", () => { const { id, ...x } = p; return almacen.poner(id, { ...x, situacion: "retirada" }); }))),
      zona, acciones, dicho].filter(Boolean);
  }

  const nodos = new Map();                  // cada ficha se pinta una vez, y otra solo si ha cambiado
  function nodoDe(f) {
    const { texto: _, junto: __, ...x } = f, huella = `${listo}${!!almacen?.bajar}${JSON.stringify(x)}`, ya = nodos.get(f.id);
    if (ya && (ya.huella === huella || abiertas.has(f.id))) return ya.li;
    const li = ficha(f); nodos.set(f.id, { huella, li }); return li;
  }
  function pintar() {
    const salen = todas.filter((f) => vale(f) || quietas.has(f.id) || abiertas.has(f.id));
    // En cada lista, cuántos quedarían con lo demás que ya está puesto.
    for (const [k, [rotulo, opciones, si]] of Object.entries(FILTROS)) {
      const base = todas.filter((f) => vale(f, k)), l = Object.entries(opciones()).map(([v, t]) => [v, t, base.filter((f) => si(f, v)).length]).filter(([v, , n]) => n || v === puestos[k]);
      listas[k].replaceChildren(h("option", { value: "" }, `${rotulo}: todo`), ...l.map(([v, t, n]) => h("option", { value: v }, `${t} (${n})`)));
      listas[k].value = puestos[k] ?? ""; listas[k].classList.toggle("puesto", !!puestos[k]);
    }
    cuantas.textContent = salen.length ? cuantos(salen.length, "fragmento", "fragmentos") : "Ningún fragmento con eso.";
    const van = salen.slice(0, hasta).map(nodoDe), estan = [...lista.children];
    if (van.length !== estan.length || van.some((x, i) => x !== estan[i])) {
      for (const x of estan) if (!van.includes(x)) x.remove();
      van.forEach((x, i) => { if (lista.children[i] !== x) lista.insertBefore(x, lista.children[i] ?? null); });          // sin mover la que tiene el cursor
    }
    mas.hidden = salen.length <= hasta; mas.textContent = `Ver ${Math.min(TANDA, salen.length - hasta)} más`;
    limpiar.hidden = !texto && !Object.values(puestos).some(Boolean);
  }
  function poner(f) { puestos = { ...f }; texto = caja.value = ""; alFiltrar(); }
  function actualizar(fichas) { listo = true; guardado.textContent = "Puedes corregir los datos de cada ficha y pedir cambios en ella."; todas = preparar(fichas); pintar(); }
  const sinGuardar = () => { guardado.textContent = listo ? "Se ha perdido la conexión con tus correcciones. Recarga la página antes de seguir corrigiendo." : "No se han podido abrir tus correcciones: aquí se ven los datos sin ellas, y de momento no se puede corregir. Recarga la página para volver a intentarlo."; };
  pintar();
  return { poner, actualizar, sinGuardar, nodo: h("div.material", { hidden: true }, h("div.busca", {}, caja, ...Object.values(listas)), h("div.resumen", {}, cuantas, limpiar), guardado, lista, mas) };
}
