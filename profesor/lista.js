// La lista del curso: cargarla desde la hoja, dar de alta o descartar a quien intentó entrar, y borrar.
// Nada cambia sin que antes se vea qué va a pasar. Quien lo cumple es la base de datos (cargar_lista…).
import { h, cuantos, fechaCorta, hora } from "./piezas.js";

const COLUMNAS = ["nombre", "correo", "grupo", "asignatura"];
const llano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

// Lo copiado de la pestaña «Grupos»: columnas separadas por tabuladores, con su cabecera, en cualquier orden.
// Devuelve { filas, fallos }. Si hay fallos no se sigue.
export function leerPegado(texto) {
  const lineas = texto.split(/\r?\n/).map((l) => l.split("\t").map((c) => c.trim())), fallos = [];
  const cabecera = lineas.findIndex((l) => COLUMNAS.every((c) => l.some((x) => llano(x) === c)));
  if (cabecera < 0) return { filas: [], fallos: ["No encuentro la fila de títulos. Al copiar, incluye la primera fila, la que dice Nombre, Correo, Grupo y Asignatura."] };
  const donde = Object.fromEntries(COLUMNAS.map((c) => [c, lineas[cabecera].findIndex((x) => llano(x) === c)]));
  const filas = [], nombres = new Map();
  lineas.slice(cabecera + 1).forEach((l, i) => {
    const f = Object.fromEntries(COLUMNAS.map((c) => [c, l[donde[c]] ?? ""])), n = i + 2;
    if (COLUMNAS.every((c) => !f[c])) return;
    f.correo = f.correo.toLowerCase();
    const falta = COLUMNAS.filter((c) => !f[c]);
    if (falta.length) fallos.push(`Fila ${n}${f.nombre ? ` (${f.nombre})` : ""}: falta ${falta.join(" y ")}.`);
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo)) fallos.push(`Fila ${n} (${f.nombre}): «${f.correo}» no parece un correo.`);
    else if (nombres.has(f.correo) && nombres.get(f.correo) !== f.nombre) fallos.push(`Fila ${n}: el correo ${f.correo} está con dos nombres, ${nombres.get(f.correo)} y ${f.nombre}.`);
    else { nombres.set(f.correo, f.nombre); filas.push(f); }
  });
  if (!filas.length && !fallos.length) fallos.push("Debajo de los títulos no hay ningún alumno.");
  return { filas, fallos };
}

const cursoSiguiente = (c) => `${+c.slice(0, 4) + 1}-${String((+c.slice(0, 4) + 2) % 100).padStart(2, "0")}`;

export async function pantallaLista({ rpc, cargarClase, fuente, enlace, ejemplo, repintar }) {
  const [clase, rechazadas] = await Promise.all([cargarClase(), rpc("entradas_rechazadas")]);
  const grupos = clase.grupos;

  // Hace algo que cambia la lista. Si sale bien, se vuelve a pintar todo; si no, lo dice al lado.
  const hacer = (boton, aviso, orden) => async () => {
    boton().disabled = true;
    try { await orden(); await repintar(); }
    catch (error) { aviso.textContent = error.message; boton().disabled = false; }
  };
  // Un botón que pregunta antes, en el sitio.
  function conPregunta(texto, pregunta, si, orden) {
    const caja = h("span.pregunta"), aviso = h("span.mal", { role: "alert" });
    const alPrincipio = () => caja.replaceChildren(h("button", { type: "button", onclick: () => {
      const b = h("button.peligro", { type: "button" }, si);
      b.addEventListener("click", hacer(() => b, aviso, orden));
      aviso.textContent = "";
      caja.replaceChildren(h("span", {}, pregunta), b, h("button", { type: "button", onclick: alPrincipio }, "Cancelar"), aviso);
      b.focus();
    } }, texto));
    alPrincipio();
    return caja;
  }

  // ---------- Quien intentó entrar ----------
  const intento = (r) => {
    const nombre = h("input", { type: "text", required: true, ariaLabel: `Nombre de ${r.correo}`, placeholder: "Nombre y apellidos" });
    const grupo = h("select", { required: true, ariaLabel: `Grupo de ${r.correo}` }, h("option", { value: "" }, "Elige grupo"), grupos.map((g) => h("option", { value: String(g.id) }, g.rotulo)));
    const aviso = h("span.mal", { role: "alert" }), alta = h("button", {}, "Dar de alta");
    const f = h("form.alta", {}, nombre, grupo, alta, conPregunta("Descartar", "Si vuelve a intentarlo, volverá a salir aquí.", "Descartar", () => rpc("descartar_entrada", { p_correo: r.correo })), aviso);
    f.addEventListener("submit", (e) => { e.preventDefault(); hacer(() => alta, aviso, () => rpc("dar_de_alta", { p_correo: r.correo, p_nombre: nombre.value, p_grupo_id: Number(grupo.value) }))(); });
    return h("li", {}, h("p", {}, h("strong", {}, r.correo), ` · ${fechaCorta(r.fecha)}, ${hora(r.fecha)}`), f);
  };

  // ---------- Cargar la lista ----------
  const curso = h("select", { id: "curso" }, h("option", { value: clase.curso }, `${clase.curso} (el de ahora)`), h("option", { value: cursoSiguiente(clase.curso) }, `${cursoSiguiente(clase.curso)} (empezar curso nuevo)`));
  const pegado = h("textarea", { id: "pegado", rows: 6, spellcheck: false, placeholder: "Nombre\tCorreo\tGrupo\tAsignatura", readOnly: ejemplo }, ejemplo ? ejemplo.lista : "");
  const revision = h("div.revision", { ariaLive: "polite" }), revisar = h("button.principal", {}, "Revisar");
  const olvidar = () => revision.replaceChildren();      // si cambia lo pegado, lo revisado ya no vale
  pegado.addEventListener("input", olvidar);
  curso.addEventListener("change", olvidar);

  async function alRevisar(e) {
    e.preventDefault();
    const { filas, fallos } = leerPegado(pegado.value);
    if (fallos.length) { revision.replaceChildren(h("div.mal", { role: "alert" }, h("p", {}, "Corrige esto en tu hoja y vuelve a copiarla. No se ha cambiado nada."), h("ul", {}, fallos.map((f) => h("li", {}, f))))); return; }
    revisar.disabled = true;
    try { pintarRevision(filas, curso.value, await rpc("cargar_lista", { p_curso: curso.value, p_filas: filas })); }
    catch (error) { revision.replaceChildren(h("p.mal", { role: "alert" }, error.message)); }
    revisar.disabled = false;
  }
  function pintarRevision(filas, delCurso, r) {
    const fuera = [...new Set(filas.filter((f) => !f.correo.endsWith("@alu.murciaeduca.es")).map((f) => f.correo))];
    const personas = (lista, dice) => h("ul", {}, lista.map((x) => h("li", {}, dice(x))));
    // Por cada uno que falta: borrar, que viene marcado; conservar; o es alguien de la lista con otro correo.
    const decisiones = r.faltan.map((p) => {
      const iguales = r.nuevos.filter((n) => llano(n.nombre) === llano(p.nombre));
      const que = h("select", { ariaLabel: `Qué hacer con ${p.nombre}` }, iguales.length > 0 && h("option", { value: "" }, "Elige qué hacer"), h("option", { value: "borrar" }, "Borrar su nombre y su correo"), h("option", { value: "conservar" }, "Conservarlo un curso más"),
        r.nuevos.map((n) => h("option", { value: n.correo }, `Es ${n.nombre}, con otro correo`)));
      return { p, que, iguales, dicha: () => (["", "borrar", "conservar"].includes(que.value) ? { codigo: p.codigo, que: que.value } : { codigo: p.codigo, que: "cambiar_correo", correo: que.value }) };
    });
    const boton = h("button.principal", { type: "button" }), aviso = h("p.mal", { role: "alert" });
    const rotular = () => { const n = decisiones.filter((d) => d.que.value === "borrar").length; boton.textContent = n ? `Cargar la lista y borrar a ${cuantos(n, "persona", "personas")}` : "Cargar la lista"; boton.classList.toggle("peligro", n > 0); };
    decisiones.forEach((d) => d.que.addEventListener("change", rotular));
    rotular();
    boton.addEventListener("click", hacer(() => boton, aviso, () => {
      const dichas = decisiones.map((d) => d.dicha()), correos = dichas.map((d) => d.correo).filter(Boolean);
      if (dichas.some((d) => !d.que)) throw new Error("Falta decidir qué hacer con alguno de los que ya no están.");
      if (new Set(correos).size < correos.length) throw new Error("Has dicho que dos personas distintas son la misma de la lista.");
      return rpc("cargar_lista", { p_curso: delCurso, p_filas: filas, p_decisiones: dichas, p_confirmar: true });
    }));
    revision.replaceChildren(...[h("h3", {}, "Esto es lo que va a pasar. Todavía no se ha cambiado nada."),
      r.curso_nuevo && h("p.aviso", {}, `Empieza el curso ${delCurso}. Quien no esté en esta lista dejará de poder entrar como alumno. No se puede volver atrás desde esta página.`),
      h("p", {}, `${cuantos(r.siguen, "alumno sigue", "alumnos siguen")} igual.`),
      r.nuevos.length > 0 && h("div", {}, h("p", {}, h("strong", {}, `${cuantos(r.nuevos.length, "alumno nuevo", "alumnos nuevos")}:`)), personas(r.nuevos, (x) => `${x.nombre}, ${x.correo}: ${x.grupos.join(" y ")}`)),
      r.cambian.length > 0 && h("div", {}, h("p", {}, h("strong", {}, `${cuantos(r.cambian.length, "cambia", "cambian")} de grupo o ${r.cambian.length === 1 ? "vuelve" : "vuelven"}:`)), personas(r.cambian, (x) => `${x.nombre}: de ${x.antes.join(" y ") || "ninguno"} a ${x.grupos.join(" y ")}`)),
      r.dos_asignaturas.length > 0 && h("p.aviso", {}, `En dos asignaturas a la vez: ${r.dos_asignaturas.join(", ")}. Si es así, sigue; si no, corrígelo en tu hoja.`),
      fuera.length > 0 && h("p.aviso", {}, `No son cuentas de alumno del centro (@alu.murciaeduca.es): ${fuera.slice(0, 4).join(", ")}${fuera.length > 4 ? ` y ${fuera.length - 4} más` : ""}. Compruébalo.`),
      decisiones.length > 0 && h("div.faltan", {}, h("p", {}, h("strong", {}, `${decisiones.length === 1 ? "Este alumno ya no está" : `Estos ${decisiones.length} alumnos ya no están`} en tu lista.`), " Se borrarán su nombre y su correo, y eso no se puede deshacer. Lo que practicaron queda guardado sin nombre. Decide uno por uno:"),
        h("ul", {}, decisiones.map((d) => h("li", {}, h("span", {}, d.p.nombre, h("small.debajo", {}, d.p.correo)), d.que, d.iguales.length > 0 && h("small.aviso", {}, "En la lista hay alguien nuevo con este nombre: quizá solo ha cambiado de correo."))))),
      h("p", {}, boton, " ", h("button", { type: "button", onclick: olvidar }, "Dejarlo como estaba")), aviso].filter(Boolean));
    revision.scrollIntoView({ block: "nearest" });
  }

  const deLista = clase.todos.filter((a) => !a.borrada);
  return [h("h1", {}, "Lista del curso ", clase.curso), ejemplo && h("p.aviso", {}, "Esto es un ejemplo: puedes pulsar «Revisar», pero nada se guarda."),
    h("section", {}, h("h2", {}, "Han intentado entrar sin estar en la lista"), rechazadas.length
      ? [h("p.explica", {}, "Suele ser un alumno que falta, o que ha entrado con otra cuenta. Si das de alta a alguien aquí, añádelo también a tu hoja: si no, la próxima vez que cargues la lista saldrá como que ya no está. Se borran solos a los 30 días."), h("ul.intentos", {}, rechazadas.map(intento))]
      : h("p.vacio", {}, "Nadie en los últimos 30 días.")),
    h("section", {}, h("h2", {}, "Cargar la lista desde tu hoja"),
      h("ol", {}, h("li", {}, "En tu hoja, abre la pestaña «Grupos» y selecciona las columnas Nombre, Correo, Grupo y Asignatura, con su primera fila."), h("li", {}, "Cópialas y pégalas en este recuadro."), h("li", {}, "Pulsa «Revisar». Verás qué cambiaría antes de que cambie nada.")),
      h("form", { onsubmit: alRevisar }, h("label", { htmlFor: "curso" }, "Curso "), curso, h("label", { htmlFor: "pegado" }, "Lo copiado de tu hoja"), pegado, revisar), revision),
    h("section", {}, h("h2", {}, `Quién está guardado (${deLista.length})`), h("p.explica", {}, "Al borrar a alguien desaparecen su nombre, su correo y su cuenta. Lo que practicó queda guardado sin nombre."),
      h("div.ancha", {}, h("table", {}, h("thead", {}, h("tr", {}, ["Nombre", "Correo", "Grupo", ""].map((t) => h("th", { scope: "col" }, t)))), h("tbody", {}, deLista.map((a) => h("tr", {}, h("td", {}, enlace(`alumno-${a.codigo}`, a.nombre)), h("td", {}, a.correo),
        h("td", {}, a.grupos.map((g) => g.rotulo).join(" y ") || "ya no está en la lista"), h("td", {}, conPregunta("Borrar", `¿Borrar a ${a.nombre}? No se puede deshacer.`, "Sí, borrar", () => rpc("borrar_alumno", { p_codigo: a.codigo }))))))))) ];
}
