import { banco, clasificar, descartar, ERRORES, explicar, nombrePaso, nota, SIN_ERROR, TIPOS, TRIADAS, VOCES, ZONAS } from "./acordes.js";
import { dibujar, dibujarConTesitura, dibujarTesitura } from "./partitura.js";
import { PLATILLO } from "./platillo.js";
import { crearPractica } from "./practica.js";
import { tocar } from "./sonido.js";

const pagina = document.querySelector("#pagina"), reglas = document.querySelector("#reglas");
const LLAVE = "reglas-escritura-1", PREGUNTAS = 10, PREGUNTAS_TODAS = 15;
const paraSuperar = (total) => Math.ceil(total * 0.9);        // un 9: 9 de 10, o 14 de 15 (decisión de Diego)
const TODAS_LAS_VOCES = [0, 1, 2, 3];
const dibujarCorregido = (a) => (a.tipo === "tesitura" ? dibujarConTesitura(a) : dibujar(a, { marcar: a.voces, nombres: TODAS_LAS_VOCES }));

// Lo que recuerda este aparato: qué reglas se fallan y la mejor marca de cada práctica.
const guardado = { memoria: {}, marcas: {} };
try { Object.assign(guardado, JSON.parse(localStorage.getItem(LLAVE))); } catch { /* sin memoria también se practica */ }
const guardar = () => { try { localStorage.setItem(LLAVE, JSON.stringify(guardado)); } catch { /* igual */ } };

const PRACTICAS = Object.fromEntries(ERRORES.map((t) => [t, { titulo: TIPOS[t].titulo, tipos: [t], total: PREGUNTAS, aviso: TIPOS[t].aviso }]));
PRACTICAS.todas = { titulo: "Todas las reglas", tipos: ERRORES, total: PREGUNTAS_TODAS, aviso: "Ahora pueden fallar las seis reglas. Repásalas en orden: notas del acorde, tesitura, distancia, cruces, unísonos." };

// Un ejemplo fijo de cada error para la portada.
const EJEMPLOS = { incompleto: "DoM·72-67-60-48", alienigena: "SolM·74-69-59-55", tesitura: "DoM·76-67-60-36", distancia: "FaM·77-72-57-53", cruce: "DoM·72-64-67-48", unisono: "Lam·76-72-72-57" };
function reconstruir(id) {
  const [nombre, alturas] = id.split("·"), triada = TRIADAS.find((t) => t.id === nombre), midi = alturas.split("-").map(Number);
  return { triada, midi, notas: midi.map((m) => nota(triada, m)), voces: clasificar(triada, midi)[0]?.voces ?? [] };
}

let practica, acorde, ripio, vuelta = Math.floor(Math.random() * SIN_ERROR.length);

function portada() {
  practica = null;
  const marca = (id) => {
    const m = guardado.marcas[id];
    if (!m) return "Sin hacer";
    return m.mejor >= paraSuperar(m.total) ? `<b class="superada">✓ Superada: ${m.mejor} de ${m.total}</b>` : `Tu mejor marca: ${m.mejor} de ${m.total}`;
  };
  pagina.innerHTML = `
    <div class="entrada"><h2>¿Está bien escrito este acorde?</h2>
    <p>Verás un acorde para coro mixto. Di si está bien o qué regla rompe: nunca hay más de un error. Empieza por las prácticas de una sola regla. Cada una se supera con un 9.</p></div>
    <div class="practicas">${ERRORES.map((t) => { const a = reconstruir(EJEMPLOS[t]); return `
      <button type="button" data-practica="${t}">${dibujar(a, { marcar: a.voces, titulo: "Ejemplo: " + TIPOS[t].titulo.toLowerCase() })}<strong>${TIPOS[t].titulo}</strong><small>${marca(t)}</small>${guardado.memoria[t]?.flojo ? '<small class="repasar">Conviene repasarla</small>' : ""}</button>`; }).join("")}</div>
    <div class="todas"><p><strong>Todas las reglas, mezcladas</strong><small>Lo que más falles te saldrá más, hasta que lo aciertes tres veces seguidas. ${marca("todas")}.</small></p>
      <button type="button" class="principal" data-practica="todas">Practicar todas</button></div>
    <p class="nota">Por ahora los resultados se quedan en este aparato: ni se guardan en tu cuenta ni le llegan a tu profesor.</p>`;
}

function empezar(id) {
  practica = { id, ...PRACTICAS[id], motor: crearPractica({ ...PRACTICAS[id], memoria: guardado.memoria }) };
  ripio = SIN_ERROR[vuelta++ % SIN_ERROR.length];
  preguntar();
}

const cabeza = (ahora) => {
  const r = practica.motor.respuestas;
  return `<div class="cabeza"><p class="cuenta"><strong>${practica.titulo}</strong><span>${ahora} de ${practica.total}</span></p>
    <div class="avance" aria-hidden="true">${Array.from({ length: practica.total }, (_, i) => `<i class="${r[i] ? (r[i].bien ? "bien" : "mal") : i === ahora - 1 ? "ahora" : ""}"></i>`).join("")}</div></div>`;
};
const OIR = '<button type="button" data-oir>Escuchar</button>';

// Los tres colores, con lo que Diego explica en clase de cada zona. Con `v`, además, sus notas.
function leyenda(v) {
  const z = v === undefined ? null : ZONAS[v], n = nombrePaso;
  const de = (texto) => (z ? ` (${texto()})` : "");
  return `<ul class="zonas">
    <li class="extrema"><strong>Notas extremas</strong>${de(() => `${n(z.extremas[0])}, ${n(z.extremas[0] + 1)}, ${n(z.extremas[1] - 1)} y ${n(z.extremas[1])}`)}: de vez en cuando, y llegando por grado conjunto, nunca por salto.</li>
    <li class="practicable"><strong>Tesitura practicable</strong>${de(() => `de ${n(z.practicable[0])} a ${n(z.practicable[1])}`)}.</li>
    <li class="central"><strong>Registro central, o registro ducha</strong>${de(() => `de ${n(z.central[0])} a ${n(z.central[1])}`)}: donde la voz se siente más cómoda.</li></ul>`;
}

function preguntar() {
  acorde = practica.motor.siguiente();
  const numero = practica.motor.numero;
  pagina.innerHTML = `<div class="pregunta">${cabeza(numero)}
    <div class="papel">${dibujar(acorde)}${OIR}</div>
    <div class="respuestas" role="group" aria-label="Respuestas">${numero === 1 ? `<p class="aviso">${practica.aviso}</p>` : ""}
      ${Object.keys(TIPOS).map((t) => `<button type="button" data-respuesta="${t}"><span>${TIPOS[t].respuesta ?? ripio}</span>${t === "alienigena" ? PLATILLO : ""}</button>`).join("")}</div></div>`;
  scrollTo(0, 0);
}

function corregir(marcada) {
  const bien = practica.motor.responder(marcada), r = TIPOS[acorde.tipo], ultima = practica.motor.terminada;
  guardar();
  const titular = acorde.tipo === "correcto" ? (bien ? "Eso es: no hay nada que corregir." : "Este acorde está bien escrito.") : bien ? `Eso es: ${r.titulo.toLowerCase()}.` : `El error es otro: ${r.titulo.toLowerCase()}.`;
  const porque = bien ? "" : marcada === "correcto" ? "" : descartar(acorde, marcada);
  pagina.innerHTML = `<div class="pregunta">${cabeza(practica.motor.numero - 1)}
    <div class="papel ${acorde.tipo === "tesitura" ? "ancho" : ""}">${dibujarCorregido(acorde)}${OIR}</div>
    <div class="globo ${bien ? "bien" : "mal"}" role="status">
      <h3>${bien || acorde.tipo === "correcto" || marcada !== "correcto" ? titular : `Sí hay un error: ${r.titulo.toLowerCase()}.`}</h3>
      <p>${explicar(acorde)}</p>
      ${porque ? `<p>Habías marcado «${TIPOS[marcada].respuesta.replace(/\.$/, "")}». ${porque}</p>` : ""}
      ${acorde.tipo === "tesitura" ? leyenda(acorde.voces[0]) : ""}
      ${r.codigo ? `<p class="fuente">Regla ${r.codigo}. Está en el libro: ${r.donde}.</p>` : ""}
      <button type="button" class="principal" data-seguir>${ultima ? "Ver el resultado" : "Siguiente"}</button></div></div>`;
  document.querySelector("[data-seguir]").focus({ preventScroll: true });
  scrollTo(0, 0);
}

function terminar() {
  const r = practica.motor.respuestas, aciertos = r.filter((x) => x.bien).length, id = practica.id, antes = guardado.marcas[id];
  if (!antes || aciertos > antes.mejor) guardado.marcas[id] = { mejor: aciertos, total: practica.total };
  guardar();
  const superada = aciertos >= paraSuperar(practica.total);
  const flojos = practica.tipos.filter((t) => guardado.memoria[t]?.flojo);
  const filas = Object.keys(TIPOS).map((t) => [t, r.filter((x) => x.tipo === t)]).filter(([, x]) => x.length);
  pagina.innerHTML = `<div class="final"><h2 tabindex="-1">${aciertos} aciertos de ${practica.total}</h2>
    <p>${superada ? '<b class="superada">✓ Práctica superada.</b>' : `Se supera con ${paraSuperar(practica.total)} aciertos. Da otra vuelta: los acordes serán distintos.`}</p>
    <table><caption hidden>Aciertos por regla</caption>${filas.map(([t, x]) => `<tr><td>${TIPOS[t].titulo ?? "Acordes sin error"}</td><td>${x.filter((y) => y.bien).length} de ${x.length}</td></tr>`).join("")}</table>
    ${flojos.length ? `<p>Conviene repasar: ${flojos.map((t) => TIPOS[t].titulo.toLowerCase()).join(", ")}. ${id === "todas" ? "En la próxima vuelta te saldrán más." : ""}</p>` : ""}
    <div class="botones"><button type="button" class="principal" data-practica="${id}">Otra vuelta</button><button type="button" data-inicio>Elegir otra práctica</button></div></div>`;
  document.querySelector("h2").focus();
  practica = null;
}

// Para el profesor, en #muestra: acordes sacados al azar, con su respuesta, para revisarlos de un vistazo.
function muestra() {
  practica = null;
  const b = banco();
  pagina.innerHTML = `<div class="entrada"><h2>Muestra para revisar</h2><p>Ocho acordes al azar de cada clase, con la explicación que lee el estudiante.</p><p><button type="button" data-muestra>Sacar otros</button></p></div>
    ${Object.keys(TIPOS).map((t) => `<h3>${TIPOS[t].titulo ?? "Sin error"} (${b[t].length} acordes posibles)</h3><div class="muestra">${Array.from({ length: 8 }, () => b[t][Math.floor(Math.random() * b[t].length)])
      .map((a) => `<figure>${dibujarCorregido(a)}<figcaption>${explicar(a)}</figcaption></figure>`).join("")}</div>`).join("")}`;
}

reglas.innerHTML = `<h2 id="titulo-reglas" tabindex="-1" autofocus>Las seis reglas</h2><ul>${ERRORES.map((t) => `<li><strong>${TIPOS[t].titulo}.</strong> ${TIPOS[t].regla} <small>${TIPOS[t].codigo} · ${TIPOS[t].donde}</small></li>`).join("")}</ul>
  <h3>La tesitura de cada voz</h3>${leyenda()}<div class="tesituras">${VOCES.map((voz, v) => `<figure><figcaption>${voz[0].toUpperCase() + voz.slice(1)}</figcaption>${dibujarTesitura(v)}</figure>`).join("")}</div>
  <button type="button" class="principal" data-cerrar>Cerrar</button>`;

document.addEventListener("click", (e) => {
  const b = e.target.closest("button, a");
  if (!b) return e.target === reglas && reglas.close();
  if (b.id === "ver-reglas") reglas.showModal();
  else if ("cerrar" in b.dataset) reglas.close();
  else if (b.dataset.practica) empezar(b.dataset.practica);
  else if (b.dataset.respuesta) corregir(b.dataset.respuesta);
  else if ("seguir" in b.dataset) practica.motor.terminada ? terminar() : preguntar();
  else if ("oir" in b.dataset) tocar(acorde.midi).catch(() => {});
  else if ("muestra" in b.dataset) muestra();
  else if ("inicio" in b.dataset || b.getAttribute("href") === "#inicio") { e.preventDefault(); portada(); scrollTo(0, 0); }
});
const abrir = () => (location.hash === "#muestra" ? muestra() : portada());
addEventListener("hashchange", abrir);
abrir();
