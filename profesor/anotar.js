// Anotar en clase los ejercicios escritos: grupo, temas y alumno, y se tocan los errores. La nota se calcula sola.
// Es la pantalla que Diego encargó el 8 de diciembre para su hoja, con dos cambios suyos: varios temas a la vez, y solo pulsando.
// Lo que no se haya podido guardar se queda en el aparato, aunque se cierre la página, y se vuelve a intentar solo.
import { h, coma, diaDe, fechaCorta } from "./piezas.js";

// Las familias de la cuadrícula con la que corrige los exámenes. Los errores están también en base-de-datos/012-anotaciones.sql.
const FAMILIAS = [
  { eje: "escritura", familia: "El acorde", errores: ["Notas del acorde", "Duplicaciones", "Tesitura y distancias"] },
  { eje: "escritura", familia: "El enlace", errores: ["Paralelas y directas", "Notas tendenciales", "Movimiento y notas comunes"] },
  { eje: "escritura", familia: "Cifrado", errores: ["Cifrado barroco", "Cifrado funcional", "No se corresponden"] },
  { eje: "escritura", familia: "La melodía", errores: ["Perfil melódico", "Escala menor melódica", "Saltos y extremos"] },
  { eje: "sintaxis", familia: "Sintaxis diatónica", errores: ["Cadencias", "Prolongaciones armónicas", "Síncopa armónica", "Marchas progresivas"] },
  { eje: "sintaxis", familia: "Sintaxis cromática", errores: ["Préstamos tonales", "Préstamos modales", "Modulación"] },
];
const NIVELES = ["", "leve", "medio", "grave"], DESCUENTO = [0, 1, 2.5, 4];
const LECCION = { medias: { dice: "Lo usa a medias", tope: 6 }, no: { dice: "No lo usa", tope: 4 } };
const TITULOS = { 3: "Melodías y esquemas de acordes", 4: "Enlace de acordes. Escritura para coro", 5: "I, V y V7", 6: "I6, V6 y VII6", 7: "V7 en inversión", 8: "II, IV y II6", 9: "El 64 cadencial", 10: "El VI y IV6",
  11: "El II7", 12: "Otros usos del IV, IV6 y VI", 13: "Repaso: V7 y VII7", 14: "Serie de quintas", 15: "Dominante secundaria del V", 16: "Dominantes secundarias del II y del IV",
  17: "Dominantes secundarias del VI y del III", 18: "Préstamos del homónimo", 19: "La modulación al V", 20: "La modulación al relativo", 21: "Modulación a los demás tonos cercanos (I)", 22: "Modulación a los demás tonos cercanos (II)",
  23: "La sexta napolitana", 24: "Marchas progresivas (I)", 25: "Marchas progresivas (II)" };

// De cada eje solo descuenta el peor error: marcar varios explica mejor lo que ha pasado, sin castigar más.
export function notaDe(marcas, leccion) {
  const peor = { escritura: 0, sintaxis: 0 }, dice = [];
  for (const { eje, errores } of FAMILIAS) for (const e of errores) peor[eje] = Math.max(peor[eje], marcas[e] ?? 0);
  let nota = 10;
  for (const [eje, n] of Object.entries(peor)) if (n) { nota -= DESCUENTO[n]; dice.push(`${eje} ${NIVELES[n]} (−${coma(DESCUENTO[n])})`); }
  if (leccion) {
    const { dice: texto, tope } = LECCION[leccion];
    dice.push(tope < nota ? `${texto}: tope ${tope}` : texto);
    nota = Math.min(nota, tope);
  }
  return { nota, dice: dice.join(" · ") };
}
// Tres seguidos o más se juntan: «A-7 a A-9, A-12».
export function escribirTemas(temas) {
  const partes = [];
  for (const p of ["A-", "Co-"]) {
    const n = temas.filter((t) => t.startsWith(p)).map((t) => Number(t.slice(p.length))).sort((a, b) => a - b);
    for (let i = 0, j; i < n.length; i = j) {
      for (j = i + 1; n[j] === n[j - 1] + 1; j++);
      if (j - i > 2) partes.push(`${p}${n[i]} a ${p}${n[j - 1]}`); else for (let k = i; k < j; k++) partes.push(p + n[k]);
    }
  }
  return partes.join(", ");
}

const leer = (almacen, clave, siNo) => { try { return JSON.parse(globalThis[almacen].getItem(clave)) ?? siNo; } catch { return siNo; } };
const escribir = (almacen, clave, x) => { try { globalThis[almacen].setItem(clave, JSON.stringify(x)); return true; } catch { return false; } };
const COLA = "anotaciones-sin-guardar";      // sin nombres: solo el código de cada alumno

// «Quitar», y solo entonces «Sí, quitarla» o «No».
function botonQuitar(quitar) {
  const caja = h("span.quitar"), boton = (texto, onclick) => h("button", { type: "button", onclick }, texto);
  const enReposo = () => caja.replaceChildren(boton("Quitar", () => caja.replaceChildren(boton("Sí, quitarla", () => quitar(caja, enReposo)), " ", boton("No", enReposo))));
  enReposo();
  return caja;
}

export function crearAnotador({ rpc, fuente, cargarClase }) {
  // De cada anotación: { envio, nota, quitar, intentado, dice, rechazada }. Su identificador lo pone el aparato, y por eso repetir un envío no la duplica.
  const cola = new Map(leer("localStorage", COLA, []).map((p) => [p.envio.p_id, p])), enviando = new Set();
  let alCambiar = () => {}, reloj = null, cerrado = false, aSalvo = true;
  const guardarCola = () => { aSalvo = escribir("localStorage", COLA, [...cola.values()]); };
  const avisar = (ev) => { if (cola.size && !aSalvo) ev.preventDefault(); };       // sin sitio en el aparato, cerrar sí la perdería
  addEventListener("beforeunload", avisar);

  async function enviar(p) {
    const id = p.envio.p_id, quitar = p.quitar;
    if (enviando.has(id) || cerrado) return;
    enviando.add(id);
    let hecha = false;
    try {
      if (!quitar) { p.intentado = true; guardarCola(); await rpc("anotar", p.envio); }
      else if (p.intentado) await rpc("quitar_anotacion", { p_id: id });
      hecha = true;
      delete p.dice;
    } catch (error) {
      p.dice = error.message;
      // Con un motivo, la base de datos la ha rechazado y repetirla no lo arregla; sin él, suele ser la conexión.
      p.rechazada = Boolean(error.motivo);
      if (p.rechazada && p.quitar && !quitar) hecha = true;        // rechazada y ya deshecha: no hay nada que quitar
      else if (!p.rechazada) reloj ??= setTimeout(() => { reloj = null; enviarTodo(); }, 8000);
    }
    enviando.delete(id);
    if (hecha && p.quitar !== quitar && !p.rechazada) return enviar(p);      // la ha deshecho mientras se guardaba
    if (hecha) cola.delete(id);
    guardarCola();
    alCambiar(p, hecha);
  }
  function enviarTodo() { for (const p of cola.values()) if (!p.rechazada) enviar(p); }
  function apuntar(envio, nota) {
    const p = { envio, nota, quitar: false, intentado: false };
    cola.set(envio.p_id, p); guardarCola(); enviar(p);
    return p;
  }
  function deshacer(p) {
    p.quitar = true; p.rechazada = false;
    cola.set(p.envio.p_id, p); guardarCola();
    return enviar(p);
  }
  addEventListener("online", enviarTodo);
  enviarTodo();

  async function pantalla() {
    const clase = await cargarClase(), grupos = clase.grupos.filter((g) => g.alumnos.length), antes = leer("sessionStorage", "anotar", {});
    const titulo = h("span", { tabIndex: -1 }), donde = h("small"), atras = h("button.atras", { type: "button", onclick: () => (marcando ? dejarlo() : verGrupos()) }, "‹ Atrás");
    const cuerpo = h("div"), avisos = h("div", { role: "alert" }), aviso = h("div.dicho", { role: "status", hidden: true });
    const caja = h("div.anotar", {}, h("h1", {}, atras, titulo, donde), avisos, cuerpo, aviso);
    let grupo = grupos.find((g) => g.id === antes.grupo) ?? null, temas = grupo ? antes.temas ?? [] : [], abierta = !temas.length, guardadas = [], marcando = null, turno = 0, quitarAviso;

    const recordar = () => escribir("sessionStorage", "anotar", { grupo: grupo?.id, temas });
    const poner = (texto, subtitulo, ...contenido) => {
      titulo.textContent = texto; donde.textContent = subtitulo; atras.hidden = texto === "Anotar en clase";
      cuerpo.replaceChildren(...contenido.filter(Boolean));
    };
    function decir(texto, accion, rotulo = "Deshacer") {
      clearTimeout(quitarAviso);
      aviso.replaceChildren(h("span", {}, texto), accion ? h("button", { type: "button", onclick: accion }, rotulo) : "");
      aviso.hidden = false;
      quitarAviso = setTimeout(() => { aviso.hidden = true; }, 6000);
    }
    const nombre = (codigo) => clase.alumnos.get(codigo)?.nombre ?? "alguien que ya no está en tu lista";
    function pintarAvisos() {
      const esperan = [...cola.values()].filter((p) => p.dice && !p.rechazada), malas = [...cola.values()].filter((p) => p.rechazada);
      avisos.replaceChildren(...[esperan.length > 0 && h("p.aviso", {}, `${esperan.length === 1 ? "Hay una anotación" : `Hay ${esperan.length} anotaciones`} sin guardar. ${aSalvo ? "Se guarda en este aparato y se vuelve a intentar sola." : "No cierres esta página: se vuelve a intentar sola."}`),
        ...malas.map((p) => h("p.aviso", {}, `No se ha podido guardar lo de ${nombre(p.envio.p_codigo)}. ${p.dice} `, h("button", { type: "button", onclick: () => { cola.delete(p.envio.p_id); guardarCola(); alCambiar(); } }, "Descartar")))].filter(Boolean));
    }

    function verGrupos() {
      grupo = null; marcando = null;
      poner("Anotar en clase", "", grupos.length ? h("ul.pila", {}, grupos.map((g) => h("li", {}, h("button", { type: "button", onclick: () => entrar(g) }, h("b", {}, g.rotulo), h("small", {}, `${g.alumnos.length} alumnos`)))))
        : h("p.vacio", {}, "Todavía no hay ningún grupo con alumnos."));
      scrollTo(0, 0);
    }
    async function entrar(g) {
      if (g !== grupo) { temas = []; abierta = true; }
      grupo = g; guardadas = [];
      recordar(); verAlumnos(); scrollTo(0, 0);
      await cargar().catch((error) => decir(`No he podido leer lo que ya has anotado hoy. ${error.message}`));
    }
    async function cargar() {
      const mio = ++turno, filas = await fuente.pedir(`anotaciones?grupo_id=eq.${grupo.id}&quitada_en=is.null&anotada_en=gte.${encodeURIComponent(new Date(fuente.ahora() - 36 * 3600000).toISOString())}&select=id,codigo,nota,anotada_en&order=anotada_en`);
      if (mio !== turno) return;
      guardadas = filas.filter((f) => diaDe(f.anotada_en) === diaDe(fuente.ahora()));
      if (!marcando) pintarLista();
    }

    // ---------- Los temas y los alumnos ----------
    const cajaTemas = h("div.elegir-temas"), lista = h("ul.pila");
    function pintarTemas(foco) {
      const boton = (texto, onclick) => h("button", { type: "button", onclick }, texto);
      const elegir = (t) => { temas = temas.includes(t) ? temas.filter((x) => x !== t) : [...temas, t].sort((a, b) => a.localeCompare(b, "es", { numeric: true })); recordar(); pintarTemas(t); };
      cajaTemas.replaceChildren(h("div.elegidos", {}, h("span.rotulo", {}, "Temas"), h("b", { role: "status" }, escribirTemas(temas).replaceAll("-", "\u2011") || "Ninguno"),
        !abierta ? boton("Cambiar", () => { abierta = true; pintarTemas(); }) : temas.length > 0 ? boton("Quitar todos", () => { temas = []; recordar(); pintarTemas(); }) : ""));
      if (!abierta) return;
      cajaTemas.append(h("div.numeros", {}, Object.entries(TITULOS).map(([n, t]) => h("button", { type: "button", ariaPressed: String(temas.includes(`A-${n}`)), ariaLabel: `Tema ${n}: ${t}`, id: `tema-A-${n}`, onclick: () => elegir(`A-${n}`) }, n))),
        temas.length ? h("ul.dice", {}, temas.map((t) => h("li", {}, `${t} · ${TITULOS[t.slice(2)]}`))) : h("p.dice", {}, "Toca uno o varios."));
      if (foco) cajaTemas.querySelector(`#tema-${foco}`).focus({ preventScroll: true });
    }
    const sinLlegar = (a) => [...cola.values()].filter((p) => p.envio.p_codigo === a.codigo && p.envio.p_grupo_id === grupo.id && !p.quitar);
    const llegadas = (a) => guardadas.filter((f) => f.codigo === a.codigo && !cola.has(f.id));
    function pintarLista() {
      const foco = lista.contains(document.activeElement) && document.activeElement.id;
      lista.replaceChildren(...grupo.alumnos.map((a) => {
        const puestas = llegadas(a).map((f) => h("span.ya", {}, coma(Number(f.nota))));
        return h("li", {}, h("button", { type: "button", id: `anotar-${a.codigo}`, onclick: () => marcar(a) }, h("b", {}, a.nombre), puestas,
          sinLlegar(a).map((p) => h(`span.ya${p.dice ? ".fuera" : ""}`, {}, `${coma(p.nota)}${p.dice ? " sin guardar" : ""}`))));
      }));
      if (foco) lista.querySelector(`#${foco}`)?.focus({ preventScroll: true });
      pintarAvisos();
    }
    function verAlumnos() {
      const de = marcando; marcando = null;
      poner(grupo.rotulo, "", cajaTemas, lista);
      pintarTemas(); pintarLista();
      if (!de) return;
      // Se vuelve a la altura del alumno que se acaba de anotar, no arriba del todo.
      const b = lista.querySelector(`#anotar-${de.alumno.codigo}`);
      scrollBy(0, b.getBoundingClientRect().top - de.altura);
      b.focus({ preventScroll: true });
    }

    // ---------- Los errores ----------
    // Salir no guarda nada. Si había algo marcado, se puede volver a ello.
    function dejarlo() {
      const { alumno, loMarcado } = marcando, { marcas, leccion } = loMarcado();
      verAlumnos();
      if (Object.keys(marcas).length || leccion) decir(`Lo de ${alumno.nombre} no se ha guardado.`, () => marcar(alumno, marcas, leccion), "Volver");
    }
    // Lo que ya tiene hoy, con la manera de quitarlo aquí mismo.
    function yaTiene(alumno) {
      const una = (nota, quitar) => { const li = h("li", {}, h("span.ya", {}, coma(nota)), botonQuitar(() => { quitar(); li.remove(); if (!ul.children.length) caja.remove(); })); return li; };
      const quitar = (p) => { guardadas = guardadas.filter((f) => f.id !== p.envio.p_id); deshacer(p); decir(`Quitado: ${alumno.nombre}, ${coma(p.nota)}`); };
      const ul = h("ul", {}, llegadas(alumno).map((f) => una(Number(f.nota), () => quitar({ envio: { p_id: f.id, p_codigo: f.codigo, p_grupo_id: grupo.id }, nota: Number(f.nota), intentado: true }))),
        sinLlegar(alumno).map((p) => una(p.nota, () => quitar(p))));
      const caja = h("div.familia.ya-tiene", {}, h("h2", {}, "Hoy ya tiene"), ul);
      return ul.children.length > 0 && caja;
    }
    function marcar(alumno, marcas = {}, leccion = "") {
      marcando = { alumno, altura: lista.querySelector(`#anotar-${alumno.codigo}`).getBoundingClientRect().top, loMarcado: () => ({ marcas, leccion }) };
      if (temas.length) abierta = false;
      const cifra = h("strong"), desglose = h("small"), botones = [], deLeccion = [], pie = h("div.pie-anotar"), vacia = () => !Object.keys(marcas).length && !leccion;
      function calcular() {
        const r = notaDe(marcas, leccion);
        cifra.replaceChildren(...(vacia() ? ["—"] : [coma(r.nota), h("small", {}, " / 10")])); desglose.textContent = r.dice || "nada marcado";
        for (const [e, b, n] of botones) { b.dataset.nivel = marcas[e] ?? 0; n.textContent = NIVELES[marcas[e] ?? 0]; }
        for (const [l, b] of deLeccion) b.setAttribute("aria-pressed", String(l === leccion));
        pie.replaceChildren(h("span.nota-viva", { role: "status" }, cifra, desglose), h("button.limpiar", { type: "button", onclick: () => { marcas = {}; leccion = ""; calcular(); } }, "Limpiar"),
          h("button.principal", { type: "button", onclick: () => (vacia() ? preguntar() : guardar()) }, "Guardar"));
      }
      // Sin nada marcado no se guarda un 10 sin querer: se pregunta, y donde estaba «Guardar» queda «No».
      function preguntar() {
        const no = h("button", { type: "button", onclick: calcular }, "No");
        pie.replaceChildren(h("span.nota-viva", { role: "status" }, "Nada marcado. ¿Le pones un 10?"), h("button", { type: "button", onclick: guardar }, "Sí, un 10"), no);
        no.focus({ preventScroll: true });
      }
      const error = (e) => {
        const n = h("span.nivel"), b = h("button.error", { type: "button", onclick: () => { const x = ((marcas[e] ?? 0) + 1) % 4; if (x) marcas[e] = x; else delete marcas[e]; calcular(); } }, h("span", {}, e), n);
        botones.push([e, b, n]);
        return b;
      };
      const lecciones = Object.entries(LECCION).map(([l, { dice, tope }]) => {
        const b = h(`button.leccion.${l}`, { type: "button", onclick: () => { leccion = leccion === l ? "" : l; calcular(); } }, dice, h("small", {}, `la nota no pasa de ${tope}`));
        deLeccion.push([l, b]);
        return b;
      });
      const guardar = () => {
        const { nota } = notaDe(marcas, leccion);
        const p = apuntar({ p_id: crypto.randomUUID(), p_codigo: alumno.codigo, p_grupo_id: grupo.id, p_temas: temas, p_marcas: marcas, p_leccion: leccion, p_anotada_en: new Date(fuente.ahora()).toISOString() }, nota);
        verAlumnos();
        decir(`${alumno.nombre}: ${coma(nota)}`, () => {
          guardadas = guardadas.filter((f) => f.id !== p.envio.p_id);
          deshacer(p); pintarLista(); decir("Deshecho");
        });
      };
      poner(alumno.nombre, [grupo.rotulo, escribirTemas(temas)].filter(Boolean).join(" · "),
        yaTiene(alumno), h("div.familia", { role: "group", ariaLabel: "Lo que pedía la lección" }, h("h2", {}, "Lo que pedía la lección"), h("div.dos", {}, lecciones)),
        ...FAMILIAS.map(({ familia, errores }) => h("div.familia", { role: "group", ariaLabel: familia }, h("h2", {}, familia), h(errores.length === 4 ? "div.dos" : "div.tres", {}, errores.map(error)))),
        pie);
      calcular();
      aviso.hidden = true;
      scrollTo(0, 0);
      titulo.focus({ preventScroll: true });
    }

    alCambiar = (p, hecha) => {
      if (hecha && !p.quitar && p.envio.p_grupo_id === grupo?.id) guardadas = [...guardadas.filter((f) => f.id !== p.envio.p_id), { id: p.envio.p_id, codigo: p.envio.p_codigo, nota: p.nota, anotada_en: p.envio.p_anotada_en }];
      if (!caja.isConnected) return;
      if (grupo && !marcando) pintarLista(); else pintarAvisos();
    };
    if (grupo) { verAlumnos(); await cargar(); } else verGrupos();
    pintarAvisos();
    return [caja];
  }

  // Lo anotado a un alumno, para su página.
  function anotado(filas) {
    const leccion = (f) => f.leccion && h("small.debajo", {}, LECCION[f.leccion].dice);
    const caja = h("section", {}, h("h2", {}, "Ejercicios escritos anotados en clase"));
    if (!filas.length) { caja.append(h("p.vacio", {}, "Nada todavía.")); return caja; }
    const fila = (f) => {
      const errores = FAMILIAS.flatMap((x) => x.errores).filter((e) => f.marcas[e]).map((e) => `${e}, ${NIVELES[f.marcas[e]]}`).join(" · ");
      const quitar = async (caja, enReposo) => {
        caja.textContent = "Quitando…";
        try { await rpc("quitar_anotacion", { p_id: f.id }); tr.remove(); } catch (error) { enReposo(); caja.append(h("span.mal", { role: "alert" }, ` ${error.message}`)); }
      };
      const tr = h("tr", {}, h("td.fecha", {}, fechaCorta(f.anotada_en)), h("td", {}, escribirTemas(f.temas) || "—"), h("td", {}, errores || "Sin errores", leccion(f)), h("td.n", {}, h("strong", {}, coma(Number(f.nota)))), h("td", {}, botonQuitar(quitar)));
      return tr;
    };
    caja.append(h("div.ancha", {}, h("table", {}, h("thead", {}, h("tr", {}, ["Día", "Temas", "Qué ha fallado", "Nota", ""].map((t, i) => h(i === 3 ? "th.n" : "th", { scope: "col" }, t)))), h("tbody", {}, filas.map(fila)))));
    return caja;
  }
  return { pantalla, anotado, quitar: () => { cerrado = true; clearTimeout(reloj); removeEventListener("beforeunload", avisar); removeEventListener("online", enviarTodo); alCambiar = () => {}; } };
}
