// Anotar en clase. Se toca a un alumno, salen todos los modos a la vez y se guarda todo de una vez (Diego: elegir antes el modo obligaba
// a tres anotaciones por alumno). Lo que no se haya podido guardar se queda aquí y se vuelve a intentar solo.
import { h, coma, numero, diaDe, fechaCorta, mediodia, cuantos } from "./piezas.js";

export const CLASES = { casa: "Ejercicios de casa", prueba: "Prueba en clase", monstruo: "Monstruo en papel" };
const RAPIDAS = [5, 6, 7, 8, 9, 10];
const CORTOS = { "Bajo cifrado": "Cifrado", "Armonización de bajo": "Bajo", "Armonización de soprano": "Soprano" };
const corto = (modo) => CORTOS[modo] ?? modo;
export function modosDe(clase, asignatura) {
  if (clase === "monstruo") return ["Análisis"];
  const armonizar = ["Armonización de bajo", "Armonización de soprano"];
  if (clase === "prueba") return armonizar;
  return ["Bajo cifrado", ...armonizar, "Análisis", ...(/^ *co/i.test(asignatura) ? ["Contrapunto"] : [])];
}
// «7,5», «7.5» o «10». undefined: no es una nota.
export function leerNota(texto) {
  const t = texto.trim();
  if (!t) return null;
  const n = /^\d{1,2}([.,]\d{1,2})?$/.test(t) ? numero(t) : NaN;
  return n >= 0 && n <= 10 ? n : undefined;
}

const recordado = () => { try { return JSON.parse(sessionStorage.getItem("anotar")) ?? {}; } catch { return {}; } };
const recordar = (x) => { try { sessionStorage.setItem("anotar", JSON.stringify(x)); } catch { /* sin almacén, se elige otra vez */ } };

// Lo que está a medio escribir o sin guardar vive aquí, para que no se pierda al ir a otra pantalla y volver.
export function crearAnotador({ rpc, fuente, cargarClase }) {
  const pendientes = new Map();      // de cada alumno, día y prueba: { envio, notas, estado: "escrito" | "guardando" | "falla", dice }
  let refrescar = () => {}, reloj = null, filas = [], turno = 0;
  const clave = (x) => [x.p_grupo_id, x.p_codigo, x.p_dia, x.p_clase, x.p_tema].join("|");
  const sinGuardar = () => [...pendientes.values()].filter((p) => p.estado !== "escrito");
  const guardarEscritos = () => { for (const p of [...pendientes.values()]) if (p.estado !== "falla") enviar(p); };
  const avisar = (ev) => { if (pendientes.size) ev.preventDefault(); };
  addEventListener("beforeunload", avisar);
  addEventListener("hashchange", guardarEscritos);     // se va a otra pantalla

  async function enviar(p) {
    if (p.estado === "guardando") { p.otraVez = true; return; }
    p.estado = "guardando";
    const enviadas = { ...p.notas };
    refrescar(p.envio.p_codigo);
    try {
      await rpc("anotar", { ...p.envio, p_notas: enviadas });
      const e = p.envio, suya = (f) => f.grupo_id === e.p_grupo_id && f.codigo === e.p_codigo && f.dia === e.p_dia && f.clase === e.p_clase && f.tema === e.p_tema;
      filas = filas.filter((f) => !(suya(f) && f.modo in enviadas));
      for (const [modo, nota] of Object.entries(enviadas)) if (nota !== null) filas.push({ codigo: e.p_codigo, grupo_id: e.p_grupo_id, dia: e.p_dia, clase: e.p_clase, tema: e.p_tema, modo, nota });
      for (const [modo, nota] of Object.entries(enviadas)) if (p.notas[modo] === nota) delete p.notas[modo];
      if (!Object.keys(p.notas).length) pendientes.delete(clave(e));
      else { p.estado = "escrito"; if (p.otraVez) { p.otraVez = false; return void enviar(p); } }      // ha seguido escribiendo mientras se guardaba
    } catch (error) {
      p.estado = "falla";
      p.dice = error.message;
      // Con un motivo, la base de datos lo ha rechazado y repetirlo no lo arregla; sin él, suele ser la conexión.
      p.repetir = !error.motivo;
      if (p.repetir) reloj ??= setTimeout(() => { reloj = null; for (const x of sinGuardar()) if (x.repetir) enviar(x); }, 8000);
    }
    refrescar(p.envio.p_codigo);
  }

  async function pantalla() {
    const clase = await cargarClase(), grupos = clase.grupos.filter((g) => g.alumnos.length);
    if (!grupos.length) return [h("h1", {}, "Anotar en clase"), h("p.vacio", {}, "Todavía no hay ningún grupo con alumnos.")];
    const hoy = diaDe(fuente.ahora()), antes = recordado();
    const elegido = { grupo: grupos.find((g) => g.id === antes.grupo) ?? grupos[0], clase: antes.clase in CLASES ? antes.clase : "casa", tema: antes.tema ?? "", dia: hoy };
    let abierto = null;
    const lista = h("ul.anotar"), resumen = h("p.explica", { role: "status" }), aviso = h("p.mal", { role: "alert" });
    const modos = () => modosDe(elegido.clase, elegido.grupo.asignatura);
    const envioDe = (a) => ({ p_codigo: a.codigo, p_grupo_id: elegido.grupo.id, p_dia: elegido.dia, p_clase: elegido.clase, p_tema: elegido.tema });
    const guardadas = (a) => new Map(filas.filter((f) => f.grupo_id === elegido.grupo.id && f.codigo === a.codigo && f.dia === elegido.dia && f.clase === elegido.clase && f.tema === elegido.tema).map((f) => [f.modo, Number(f.nota)]));
    const pendiente = (a) => pendientes.get(clave(envioDe(a)));

    function escribir(a, modo, nota) {
      const suyas = guardadas(a), p = pendiente(a) ?? { envio: envioDe(a), notas: {}, estado: "escrito" };
      const poner = (m, n) => { if (p.estado !== "guardando" && (suyas.get(m) ?? null) === n) delete p.notas[m]; else p.notas[m] = n; };
      poner(modo, nota);
      // La prueba es de una sola armonización, la que elija el alumno: al poner una se quita la otra.
      if (elegido.clase === "prueba" && nota !== null) for (const m of modos()) if (m !== modo) poner(m, null);
      if (p.estado === "falla") p.estado = "escrito";
      if (Object.keys(p.notas).length) pendientes.set(clave(p.envio), p); else pendientes.delete(clave(p.envio));
    }
    const valor = (a, modo) => { const p = pendiente(a); return p && modo in p.notas ? p.notas[modo] : guardadas(a).get(modo) ?? null; };

    function fila(a) {
      const p = pendiente(a), abierta = abierto === a.codigo, puestas = modos().filter((m) => valor(a, m) !== null);
      const estado = p && { guardando: "Guardando…", falla: "⚠ Sin guardar" }[p.estado];
      const cabeza = h("button.quien-es", { type: "button", ariaExpanded: String(abierta), onclick: () => abrir(abierta ? null : a.codigo) }, h("strong", {}, a.nombre),
        h("span.puestas", {}, puestas.map((m) => h("span.nota-puesta", {}, `${corto(m)} `, h("b", {}, coma(valor(a, m)))))), estado && h(`span.estado${p.estado === "falla" ? ".fuera" : ""}`, {}, estado));
      return h("li", { id: `anotar-${a.codigo}` }, cabeza, abierta && panel(a, p));
    }
    function panel(a, p) {
      const anteriores = filas.filter((f) => f.codigo === a.codigo && f.clase === elegido.clase && !(f.dia === elegido.dia && f.tema === elegido.tema)).slice(0, 6);
      const boton = h("button.principal", { type: "submit" }, "Guardar");
      const mal = h("p.mal", { role: "alert" }, p?.estado === "falla" && `No se ha guardado. ${p.dice}${p.repetir ? " Se vuelve a intentar solo." : ""}`);
      const campos = modos().map((modo) => {
        const campo = h("input", { type: "text", inputMode: "decimal", autocomplete: "off", maxLength: 5, placeholder: "otra", ariaLabel: `Nota de ${modo}` });
        const botones = RAPIDAS.map((n) => h("button", { type: "button", ariaLabel: `${modo}: ${n}`, onclick: () => { escribir(a, modo, valor(a, modo) === n ? null : n); pintarNotas(); } }, String(n)));
        campo.addEventListener("input", () => {
          const n = leerNota(campo.value);
          campo.setAttribute("aria-invalid", String(n === undefined));
          if (n !== undefined) { escribir(a, modo, n); pintarNotas(campo); }
        });
        return { modo, campo, botones };
      });
      function pintarNotas(menos) {
        for (const { modo, campo, botones } of campos) {
          const v = valor(a, modo);
          if (campo !== menos) { campo.value = v === null || RAPIDAS.includes(v) ? "" : coma(v); campo.removeAttribute("aria-invalid"); }
          botones.forEach((b, i) => b.setAttribute("aria-pressed", String(v === RAPIDAS[i])));
        }
      }
      pintarNotas();
      return h("form.panel", { onsubmit: (ev) => {
        ev.preventDefault();
        abrir(null);
        lista.querySelector(`#anotar-${a.codigo} button`)?.focus({ preventScroll: true });
      } }, campos.map(({ modo, campo, botones }) => h("div.modo", { role: "group", ariaLabel: modo }, h("span", {}, modo), h("span.rapidas", {}, botones, campo))),
        mal, h("div.mandos", {}, boton, anteriores.length > 0 && h("small", {}, "Antes: ", anteriores.map((f) => `${fechaCorta(mediodia(f.dia))}${f.tema && `, ${f.tema}`}, ${corto(f.modo)} ${coma(Number(f.nota))}`).join(" · "))));
    }
    // Pasar a otro alumno también guarda: en clase es fácil olvidarse del botón.
    function cerrar() {
      const caja = abierto && lista.querySelector(`#anotar-${abierto}`), mal = caja?.querySelector("[aria-invalid=true]");
      if (mal) { caja.querySelector(".mal").textContent = "Una nota ha de ser un número de 0 a 10."; mal.focus(); return false; }
      const p = abierto && pendiente({ codigo: abierto });
      if (p) enviar(p);
      return true;
    }
    function abrir(codigo) {
      if (!cerrar()) return;
      const cambian = [abierto, codigo];
      abierto = codigo;
      for (const c of cambian) if (c) repintar(c);
      if (codigo) lista.querySelector(`#anotar-${codigo}`)?.scrollIntoView({ block: "nearest" });
    }
    function repintar(codigo) {
      const a = elegido.grupo.alumnos.find((x) => x.codigo === codigo), vieja = lista.querySelector(`#anotar-${codigo}`);
      const escribiendo = vieja?.querySelector(".panel")?.contains(document.activeElement);     // no se le cambia nada debajo de los dedos
      if (a && vieja && !(escribiendo && abierto === codigo)) { const foco = vieja.contains(document.activeElement) && document.activeElement.matches(".quien-es"); const nueva = fila(a); vieja.replaceWith(nueva); if (foco) nueva.firstChild.focus({ preventScroll: true }); }
      contar();
    }
    function contar() {
      const con = elegido.grupo.alumnos.filter((a) => guardadas(a).size).length, fallan = sinGuardar().filter((p) => p.estado === "falla").length;
      resumen.textContent = con ? `${cuantos(con, "alumno anotado", "alumnos anotados")} de ${elegido.grupo.alumnos.length}.` : "Toca a un alumno para anotarle.";
      aviso.textContent = fallan ? `Hay ${cuantos(fallan, "alumno", "alumnos")} sin guardar. No cierres esta página: se vuelve a intentar solo cuando es la conexión.` : "";
    }
    function pintar() { lista.replaceChildren(...elegido.grupo.alumnos.map(fila)); contar(); }
    async function cargar() {
      const mio = ++turno;
      const nuevas = await fuente.pedir(`anotaciones?grupo_id=eq.${elegido.grupo.id}&select=codigo,grupo_id,dia,clase,tema,modo,nota&order=dia.desc,modo&limit=1000`);
      if (mio === turno) { filas = nuevas; pintar(); }
    }
    const cambiar = (que) => { cerrar(); Object.assign(elegido, que); abierto = null; recordar({ grupo: elegido.grupo.id, clase: elegido.clase, tema: elegido.tema }); };

    await cargar();
    refrescar = (codigo) => { if (lista.isConnected) repintar(codigo); };
    const botonesClase = Object.entries(CLASES).map(([c, texto]) => h("button", { type: "button", ariaPressed: String(c === elegido.clase), onclick: (ev) => {
      for (const b of botonesClase) b.setAttribute("aria-pressed", String(b === ev.currentTarget));
      cambiar({ clase: c }); pintar();
    } }, texto));
    const fallaCarga = (error) => { lista.replaceChildren(); resumen.textContent = ""; aviso.textContent = `No se ha podido cargar. ${error.message}`; };
    return [h("h1", {}, "Anotar en clase"),
      h("div.mandos.de-anotar", {},
        h("label", {}, "Grupo", h("select", { onchange: (e) => { cambiar({ grupo: grupos.find((g) => String(g.id) === e.target.value) }); cargar().catch(fallaCarga); } }, grupos.map((g) => h("option", { value: String(g.id), selected: g === elegido.grupo }, g.rotulo)))),
        h("label", {}, "Día", h("input", { type: "date", value: elegido.dia, max: hoy, min: `${clase.curso.slice(0, 4)}-09-01`, required: true, onchange: (e) => { if (!e.target.checkValidity()) e.target.value = elegido.dia; else { cambiar({ dia: e.target.value }); pintar(); } } })),
        h("label", {}, "Tema o ejercicio (si quieres)", h("input", { type: "text", maxLength: 60, value: elegido.tema, placeholder: "Tema 12", onchange: (e) => { cambiar({ tema: e.target.value.trim() }); pintar(); } }))),
      h("div.opciones", { role: "group", ariaLabel: "Qué anotas" }, botonesClase), resumen, aviso, lista];
  }
  return { pantalla, quitar: () => { clearTimeout(reloj); removeEventListener("beforeunload", avisar); removeEventListener("hashchange", guardarEscritos); refrescar = () => {}; } };
}

// Lo anotado a un alumno, para su página.
export function anotado(filas) {
  return h("section", {}, h("h2", {}, "Lo que le has anotado"), filas.length ? h("div.ancha", {}, h("table", {}, h("thead", {}, h("tr", {}, ["Día", "Qué", "Modo", "Nota"].map((t, i) => h(i === 3 ? "th.n" : "th", { scope: "col" }, t)))),
    h("tbody", {}, filas.map((f) => h("tr", {}, h("td.fecha", {}, fechaCorta(mediodia(f.dia))), h("td", {}, CLASES[f.clase], f.tema && h("small.debajo", {}, f.tema)), h("td", {}, f.modo), h("td.n", {}, coma(Number(f.nota)))))))) : h("p.vacio", {}, "Nada todavía."));
}
