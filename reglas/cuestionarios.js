// Las pantallas de los cuestionarios. Cada práctica tiene su dirección (#cruce, #jefe…), para enlazarla o hacer un QR.
import { banco, clasificar, crearRipios, descartar, ERRORES, explicar, nota, TIPOS, TRIADAS, VOCES } from "./acordes.js";
import { cuadricula } from "./fichas.js";
import { monstruo } from "./monstruo.js";
import { dibujar, dibujarConCruce, dibujarConDistancia, dibujarConTesitura, dibujarTesitura } from "./partitura.js";
import { PLATILLO } from "./platillo.js";
import { crearPractica } from "./practica.js";
import { barra as puntos, crearMemoria, dominio, luzDe, paraRepasar } from "./repaso.js";
import { tocar } from "./sonido.js";

const PREGUNTAS = 15, PREGUNTAS_JEFE = 20, PREGUNTAS_REPASO = 10, MEZCLAR = 3;   // MEZCLAR: repasos dentro de cada práctica
const paraSuperar = (total) => Math.ceil(total * 0.9);        // un 9: 14 de 15, o 18 de 20 (decisión de Diego)
const VIDA = paraSuperar(PREGUNTAS_JEFE);
const LECCION = "A-4", MODO = "Reglas de escritura";
const TODAS_LAS_VOCES = [0, 1, 2, 3];
const dibujarCorregido = (a) => (a.tipo === "tesitura" ? dibujarConTesitura(a) : a.tipo === "distancia" ? dibujarConDistancia(a) : a.tipo === "cruce" ? dibujarConCruce(a) : dibujar(a, { marcar: a.voces, nombres: TODAS_LAS_VOCES }));
const DIBUJOS = new URL("dibujos/", import.meta.url).href;
const PESTANAS = { lenguaje: "Lenguaje musical", inicio: "Reglas de escritura", sintaxis: "Sintaxis armónica" };
const LUCES = { verde: "La dominas", ambar: "A veces se te escapa", rojo: "Todavía se te resiste" };
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const enLista = (cosas) => cosas.join(", ").replace(/, ([^,]*)$/, " y $1");

const PRACTICAS = Object.fromEntries(ERRORES.map((t) => [t, { titulo: TIPOS[t].titulo, tipos: [t], total: PREGUNTAS, aviso: TIPOS[t].aviso }]));
PRACTICAS.jefe = { titulo: "El monstruo de las cuatro voces", tipos: ERRORES, total: PREGUNTAS_JEFE, aviso: "Pueden fallar las seis reglas. Mira en orden: notas del acorde, tesitura, distancia, cruces, unísonos." };

// Lo que falta por construir, para que se vea entero. Los nombres salen de la Pauta de corrección de Diego.
const PROXIMOS = [["XS", "Al enlazar, lo que sí", ["Notas comunes", "Movimiento mínimo de las voces", "Movimiento contrario del bajo", "Notas tendenciales"]],
  ["XN", "Al enlazar, lo que no", ["Quintas y octavas seguidas", "Quintas y octavas directas", "Seguidas y directas, mezcladas"]],
  ["M", "La melodía", ["Dirección y punto culminante", "Sexto y séptimo grado en menor", "Saltos", "Extremos melódicos"]]];

// Un ejemplo fijo de cada error, para su primera pantalla.
const EJEMPLOS = { incompleto: "DoM·72-67-60-48", alienigena: "SolM·74-69-59-55", tesitura: "DoM·76-67-60-36", distancia: "FaM·77-72-57-53", cruce: "DoM·72-64-67-48", unisono: "Lam·76-72-72-57" };
function reconstruir(id) {
  const [nombre, alturas] = id.split("·"), triada = TRIADAS.find((t) => t.id === nombre), midi = alturas.split("-").map(Number);
  return { triada, midi, notas: midi.map((m) => nota(triada, m)), voces: clasificar(triada, midi)[0]?.voces ?? [] };
}

const OIR = '<button type="button" data-oir>Escuchar</button>';
// Los tres colores: en el globo, solo los nombres; en «Las seis reglas», con lo que Diego explica en clase.
const COLORES = `<ul class="zonas breve"><li class="extrema"><strong>Extremas</strong></li><li class="practicable"><strong>Practicable</strong></li><li class="central"><strong>Registro ducha</strong></li></ul>`;
const LEYENDA = `<ul class="zonas"><li class="extrema"><strong>Notas extremas</strong>: de vez en cuando, y llegando por grado conjunto, nunca por salto.</li>
  <li class="practicable"><strong>Tesitura practicable</strong>.</li>
  <li class="central"><strong>Registro central, o registro ducha</strong>: donde la voz se siente más cómoda.</li></ul>`;

// La barra de entrada es de la pieza común y viene en azul; aquí lleva los colores de Armonizar.
function vestir(barra) {
  const hoja = new CSSStyleSheet();
  hoja.replaceSync(`:host { color: #1b1720; } .caja:not(.aviso, .mal) { background: #f1e9f6; border-color: #e2dce8; }
    button { background: #b026ff; } button.leve { color: #9412dc; background: none; }`);
  if (barra.shadowRoot) barra.shadowRoot.adoptedStyleSheets = [hoja];
}

// `promesa`: el puente con el registro, cuando esté. Si no llega, se practica igual, sin guardar.
// `senalar`: reglas en las que, además de decir qué falla, hay que pulsar las dos voces. A prueba, solo en el ejemplo: antes de
// usarlo en la página de verdad, el registro tiene que guardar también si se han señalado bien.
// `ahora`: la hora, para que el ejemplo pueda adelantar los días.
export function montar({ cabecera, pagina, reglas, barra, promesa, senalar = [], ahora = Date.now }) {
  let puente = null, quien = null, datos, memoria;
  let practica = null, acorde, ripio, elegidas;

  // ---------- Lo que se sabe de quien practica ----------
  // Manda el registro. La copia del aparato sirve sin conexión, y para quien practica sin cuenta.
  const llave = () => `reglas-escritura-3.${quien}`;
  function recordar(nuevos) {
    datos = { respuestas: [], marcas: {}, fichas: [], ...nuevos };
    memoria = crearMemoria(datos.respuestas);
  }
  function leerDelAparato() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(llave())); } catch { /* sin memoria también se practica */ }
    recordar(g?.respuestas && g.marcas ? g : null);
  }
  const guardarEnElAparato = () => { try { localStorage.setItem(llave(), JSON.stringify({ ...datos, respuestas: datos.respuestas.slice(-3000) })); } catch { /* igual */ } };

  async function alCambiar(e) {
    const ahoraEs = e.dentro ? `${e.alumno ? "alumno" : "otro"}.${e.nombre}` : "visitante";
    if (ahoraEs !== quien) {
      quien = ahoraEs;
      leerDelAparato();
      practica = null;           // lo que estuviera a medias era de otra persona
      abrir();
    }
    tapar(e);
    if (!e.alumno || e.pendientes || practica) return;
    const r = await puente.pedir("rpc/mi_progreso", {});
    if (r.fin !== "bien" || quien !== ahoraEs || practica || puente.estado.pendientes) return;
    const antes = JSON.stringify(datos);
    recordar(r.datos);
    guardarEnElAparato();
    if (JSON.stringify(datos) !== antes && !pagina.querySelector(".final")) abrir();
  }
  // Mientras se practica, la barra se aparta: solo vuelve si hay algo que decir.
  const tapar = (e = puente?.estado) => { barra.hidden = !e || (practica !== null && (e.dentro ? ["al_dia", "guardando"].includes(e.guardado) : true)); };

  const superada = (id) => { const m = datos.marcas[id]; return !!m && m.mejor >= paraSuperar(m.total); };
  const abiertos = () => ERRORES.filter(superada);
  const tocanHoy = () => paraRepasar(abiertos(), memoria, ahora());

  // ---------- Portada ----------
  const imagen = (color) => `<img class="candado" src="${DIBUJOS}candado-${color}.png" alt="">`;
  const candado = (id) => imagen(superada(id) ? "verde" : datos.marcas[id] ? "amarillo" : "gris");
  const marca = (id) => {
    const m = datos.marcas[id];
    if (!m) return id === "jefe" ? "Aún no lo has intentado" : "Sin hacer";
    return superada(id) ? `<b class="superada">${id === "jefe" ? "Vencido" : "Superada"}: ${m.mejor} de ${m.total}</b>` : `Tu mejor marca: ${m.mejor} de ${m.total}`;
  };
  // Como en Armonizar: la barra oscura con el menú y, debajo, la banda morada con el título. Mientras se practica solo queda
  // la banda, que hace de salida, para no robarle sitio al acorde.
  function encabezar(cual, titulo = PESTANAS[cual]) {
    cabecera.innerHTML = `${practica ? "" : `<div class="corcheas-y-menu"><a class="corcheas" href="#inicio" aria-label="Inicio"></a><nav class="pestanas" aria-label="Cuestionarios">${Object.entries(PESTANAS)
      .map(([id, t]) => `<a href="#${id}"${id === cual ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav></div>`}
      <div class="banda"><h1>${practica ? `<a href="#inicio" data-salir>‹ ${titulo}</a>` : titulo}</h1>${cual === "inicio" ? '<button id="ver-reglas" type="button">Las seis reglas</button>' : ""}</div>`;
  }

  // Todo de un golpe de vista: los cuatro bloques de la pauta, un candado por regla y, debajo de su nombre, cómo se lleva.
  function portada() {
    const hoy = tocanHoy(), n = abiertos().length;
    const casilla = (t) => {
      const { nota: n, ultimas } = dominio(datos.respuestas, t), luz = luzDe(n), dice = luz === "gris" ? marca(t) : LUCES[luz];
      return `<li><a class="regla" href="#${t}">${candado(t)}<span><strong>${TIPOS[t].titulo}</strong>
        ${puntos(ultimas, luz)}<small>${dice}</small></span></a></li>`;
    };
    const jefe = `<li><a class="regla jefe ${n < 6 ? "cerrada" : ""}" href="#jefe">${monstruo(superada("jefe") ? "vencido" : "")}<span><strong>${PRACTICAS.jefe.titulo}</strong>
      <small>${n < 6 ? `Abre los seis candados: llevas ${n}` : superada("jefe") || datos.marcas.jefe ? marca("jefe") : "Te espera"}</small></span></a></li>`;
    pagina.innerHTML = `${hoy.length ? `<div class="repaso"><p><strong>Hoy te toca repasar</strong><small>${mayuscula(enLista(hoy.map((t) => TIPOS[t].titulo.toLowerCase())))}. Son ${PREGUNTAS_REPASO} acordes.</small></p><button type="button" class="principal" data-empezar="repaso">Repasar</button></div>` : ""}
      <div class="bloques">
        <section class="bloque y"><h2><b>Y</b> El acorde</h2><ul>${ERRORES.map(casilla).join("")}${jefe}</ul></section>
        ${PROXIMOS.map(([codigo, titulo, reglas_]) => `<section class="bloque proximo"><h2><b>${codigo}</b> ${titulo} <small>En preparación</small></h2><ul>${reglas_.map((r) => `<li><span class="regla">${imagen("gris")}<strong>${r}</strong></span></li>`).join("")}</ul></section>`).join("")}
      </div>
      <p class="nota">Cada candado se abre con un 9. Los diez puntos son tus diez últimas respuestas de esa regla: los llenos, las que has acertado.</p>`;
  }
  function lenguaje() {
    pagina.innerHTML = `<div class="entrada"><p>Todavía no hay cuestionarios en esta pestaña.</p></div>`;
  }
  function sintaxis() {
    pagina.innerHTML = `<div class="entrada"><h2>Fragmentos para analizar y armonizar</h2>
      <p>Cada candado lleva a una ficha de Armonizar.</p></div>${cuadricula(datos.fichas, imagen)}`;
  }

  // La primera pantalla de una práctica, también para quien llega por un enlace o un QR.
  function presentar(id) {
    const p = PRACTICAS[id], jefe = id === "jefe", faltan = 6 - abiertos().length;
    pagina.innerHTML = `<p class="volver"><a href="#inicio">‹ Reglas de escritura</a></p>
      <div class="presentacion ${jefe ? "guarida" : ""}">${jefe ? monstruo(superada(id) ? "vencido" : "") : `<div class="ejemplo">${dibujar(reconstruir(EJEMPLOS[id]), { marcar: reconstruir(EJEMPLOS[id]).voces, titulo: "Ejemplo del error" })}</div>`}<div><h2>${jefe ? "" : candado(id)}${p.titulo}</h2>
      ${jefe ? `<p>Saldrán ${p.total} acordes con las seis reglas mezcladas. Cada acierto le quita una vida, y tiene ${VIDA}.</p>` : `<p>${TIPOS[id].regla}</p><p>Son ${p.total} acordes. El candado se abre con ${paraSuperar(p.total)} aciertos.</p>`}
      <p class="marca">${marca(id)}</p>
      ${jefe && faltan ? `<p><strong>Aún no puedes enfrentarte a él.</strong> Te ${faltan === 1 ? "falta un candado" : `faltan ${faltan} candados`}: ${enLista(ERRORES.filter((t) => !superada(t)).map((t) => TIPOS[t].titulo.toLowerCase()))}.</p>`
        : `<button type="button" class="principal" data-empezar="${id}">${jefe ? "Luchar" : "Empezar"}</button>`}</div></div>`;
  }

  // ---------- La práctica ----------
  async function empezar(id, boton) {
    if (!puente && promesa) {            // sin saber quién es no se empieza: se perdería lo que hiciera
      boton.disabled = true; boton.textContent = "Un momento…";
      await promesa.catch(() => {});
      if (!boton.isConnected && !pagina.querySelector(`[data-empezar="${id}"]`)) return;     // se ha ido a otra pantalla
    }
    const hoy = tocanHoy();
    if (id === "jefe" && abiertos().length < 6) return abrir();
    const p = id === "repaso" ? { titulo: "Repaso de hoy", tipos: hoy, total: PREGUNTAS_REPASO, aviso: `Hoy: ${enLista(hoy.map((t) => TIPOS[t].titulo.toLowerCase()))}.` } : PRACTICAS[id];
    if (!p.tipos.length) return abrir();
    // Dentro de cada regla, algún acorde de las ya superadas: antes las que tocan, y luego las que tocarán antes.
    const repasos = p.tipos.length > 1 || id === "repaso" ? [] : abiertos().filter((t) => t !== id).sort((a, b) => memoria.reglas[a].vence - memoria.reglas[b].vence).slice(0, MEZCLAR);
    const ficha = puente?.abrirFicha({ repartida: false, modo: MODO, titulo: `${MODO} · ${p.titulo}`, lecciones: [LECCION], filtro: { practica: id },
      fragmentos: Array.from({ length: p.total }, (_, i) => String(i + 1)) });
    practica = { id, ...p, ficha, comienzo: performance.now(), motor: crearPractica({ ...p, repasos, memoria, ahora }) };
    ripio = crearRipios();
    encabezar("inicio", p.titulo);
    tapar();
    preguntar();
  }

  const aciertos = () => practica.motor.respuestas.filter((x) => x.bien).length;
  const cabeza = (numero, estado = "") => {
    const r = practica.motor.respuestas, vida = Math.max(0, VIDA - (practica.id === "jefe" ? aciertos() : 0));
    return `<div class="cabeza"><p class="cuenta"><span>${numero} de ${practica.total}</span></p>
      ${practica.id === "jefe" ? `<div class="combate">${monstruo(vida ? estado : "vencido")}<div><p>${vida ? `Le ${vida === 1 ? "queda 1 vida" : `quedan ${vida} vidas`}` : "¡Vencido!"}</p><div class="vida" aria-hidden="true"><i style="width:${(100 * vida) / VIDA}%"></i></div></div></div>` : ""}
      <div class="avance" aria-hidden="true">${Array.from({ length: practica.total }, (_, i) => `<i class="${r[i] ? (r[i].bien ? "bien" : "mal") : i === numero - 1 ? "ahora" : ""}"></i>`).join("")}</div></div>`;
  };

  function preguntar() {
    acorde = practica.motor.siguiente();
    const numero = practica.motor.numero, mezcla = practica.motor.repasos;
    const aviso = mezcla.length ? `${practica.aviso.replace("Aquí solo puede", "Aquí casi siempre puede")} Ojo: también saldrá algún error de lo que ya has superado.` : practica.aviso;
    pagina.innerHTML = `<div class="pregunta">${cabeza(numero)}
      <div class="papel">${dibujar(acorde)}${OIR}</div>
      <div class="respuestas" role="group" aria-label="Respuestas">${numero === 1 ? `<p class="aviso">${aviso}</p>` : ""}
        ${Object.keys(TIPOS).map((t) => `<button type="button" data-respuesta="${t}"><span>${TIPOS[t].respuesta ?? ripio()}</span>${t === "alienigena" ? PLATILLO : ""}</button>`).join("")}</div></div>`;
    scrollTo(0, 0);
  }

  // Ha acertado qué falla: ahora, dónde. El acorde no se mueve de su sitio; solo cambian las respuestas.
  function pedirVoces() {
    elegidas = [];
    pagina.querySelector(".papel .partitura").outerHTML = dibujar(acorde, { tocables: true, titulo: "Pulsa las dos voces" });
    pagina.querySelector(".respuestas").outerHTML = `<div class="respuestas senalar"><h3>Sí, hay demasiada distancia. ¿Entre qué dos voces?</h3>
      <p>Pulsa las dos notas en el acorde.</p><button type="button" class="principal" data-comprobar disabled>Comprobar</button></div>`;
    pagina.querySelector(".papel").scrollIntoView({ block: "nearest" });
    pagina.querySelector(".toque").focus({ preventScroll: true, focusVisible: false });
  }
  function tocarVoz(v) {
    elegidas = elegidas.includes(v) ? elegidas.filter((x) => x !== v) : [...elegidas, v].slice(-2);      // una tercera quita la más antigua
    for (const t of pagina.querySelectorAll(".toque")) t.setAttribute("aria-pressed", elegidas.includes(Number(t.dataset.tocar)));
    pagina.querySelector("[data-comprobar]").disabled = elegidas.length < 2;
  }
  // Si dos notas están muy juntas, sus círculos se pisan: vale la más cercana al dedo.
  const masCercana = (e) => [...pagina.querySelectorAll(".toque")].map((t) => { const c = t.getBoundingClientRect(); return [Math.hypot(c.x + c.width / 2 - e.clientX, c.y + c.height / 2 - e.clientY), Number(t.dataset.tocar)]; }).sort((a, b) => a[0] - b[0])[0][1];

  const responder = (marcada) => (marcada === acorde.tipo && senalar.includes(marcada) ? pedirVoces() : corregir(marcada));
  function corregir(marcada, senaladas = true) {
    const { bien, id, tipo, cuando } = practica.motor.responder(marcada, senaladas), r = TIPOS[tipo], ejercicio = practica.motor.respuestas.length;
    practica.ficha?.foto({ ejercicio, segundos: (performance.now() - practica.comienzo) / 1000, aciertos: Number(bien), total: 1, datos: { acorde: id, tipo, marcada } });
    datos.respuestas.push({ tipo, marcada, cuando, ...(senaladas ? {} : { senaladas }) });
    guardarEnElAparato();
    const titular = tipo === "correcto" ? (bien ? "Eso es: no hay nada que corregir." : "Este acorde está bien escrito.") : !senaladas ? "Casi: no es entre esas dos voces." : bien ? `Eso es: ${r.titulo.toLowerCase()}.` : marcada === "correcto" ? `Sí hay un error: ${r.titulo.toLowerCase()}.` : `El error es otro: ${r.titulo.toLowerCase()}.`;
    pagina.innerHTML = `<div class="pregunta">${cabeza(ejercicio, bien ? "herido" : "rie")}
      <div class="papel ${tipo === "tesitura" ? "ancho" : ""}">${dibujarCorregido(acorde)}${OIR}</div>
      <div class="globo ${bien ? "bien" : "mal"}" role="status">
        <h3>${titular}</h3>
        <p>${tipo === "correcto" && !bien ? descartar(acorde, marcada) : explicar(acorde)}</p>
        ${tipo === "tesitura" ? COLORES : ""}
        <button type="button" class="principal" data-seguir>${practica.motor.terminada ? "Ver el resultado" : "Siguiente"}</button></div></div>`;
    pagina.querySelector("[data-seguir]").focus({ preventScroll: true });
    scrollTo(0, 0);
  }

  function terminar() {
    const { id, total, tipos, motor, ficha } = practica, r = motor.respuestas, n = aciertos(), jefe = id === "jefe", eranAbiertos = abiertos().length, estaba = superada(id);
    ficha?.terminar({ valores: { aciertos: n, total } });
    if (id !== "repaso" && n >= (datos.marcas[id]?.mejor ?? 0)) datos.marcas[id] = { mejor: n, total };
    guardarEnElAparato();
    const bien = n >= paraSuperar(total), estreno = bien && !estaba && id !== "repaso", despierta = estreno && !jefe && eranAbiertos === 5;
    const flojas = [...new Set([...tipos, ...motor.repasos])].filter((t) => memoria.toca(t, ahora()));
    const filas = Object.keys(TIPOS).map((t) => [t, r.filter((x) => x.tipo === t)]).filter(([, x]) => x.length);
    const texto = id === "repaso" ? (flojas.length ? "" : "Repaso hecho. Volverán a salirte más adelante, cada vez más espaciadas.")
      : jefe ? (bien ? "<b>Has vencido al monstruo de las cuatro voces.</b>" : `Le quedaban ${VIDA - n === 1 ? "1 vida" : `${VIDA - n} vidas`}. Los acordes serán distintos la próxima vez.`)
        : bien ? `<b class="superada">${estreno ? "Has abierto el candado." : "Candado abierto."}</b>` : `El candado se abre con ${paraSuperar(total)} aciertos. Da otra vuelta: los acordes serán distintos.`;
    pagina.innerHTML = `<div class="final">${jefe ? monstruo(bien ? "vencido" : "rie") : id === "repaso" ? "" : `<img class="candado grande ${estreno ? "estreno" : ""}" src="${DIBUJOS}candado-${superada(id) ? "verde" : "amarillo"}.png" alt="">`}
      <h2 tabindex="-1">${n} aciertos de ${total}</h2>
      ${texto && `<p>${texto}</p>`}${despierta ? "<p><b>Con este van los seis. El monstruo de las cuatro voces ha despertado.</b></p>" : ""}
      <table><caption hidden>Aciertos por regla</caption>${filas.map(([t, x]) => `<tr><td>${TIPOS[t].titulo ?? "Acordes sin error"}</td><td>${x.filter((y) => y.bien).length} de ${x.length}</td></tr>`).join("")}</table>
      ${flojas.length ? `<p>Conviene repasar: ${enLista(flojas.map((t) => TIPOS[t].titulo.toLowerCase()))}. Te saldrán más.</p>` : ""}
      <div class="botones">${despierta ? '<a class="boton principal" href="#jefe">Ir a por él</a>' : ""}${id !== "repaso" || flojas.length ? `<button type="button" class="${despierta ? "" : "principal"}" data-empezar="${id}">Otra vuelta</button>` : ""}<button type="button" data-inicio>Volver a los candados</button></div></div>`;
    practica = null;
    pagina.querySelector("h2").focus();
    tapar();
    if (puente) alCambiar(puente.estado);
  }

  // Para el profesor, en #muestra: acordes sacados al azar, con su respuesta, para revisarlos de un vistazo.
  function muestra() {
    const b = banco();
    pagina.innerHTML = `<div class="entrada"><h2>Muestra para revisar</h2><p>Ocho acordes al azar de cada clase, con la explicación que lee el estudiante.</p><p><button type="button" data-muestra>Sacar otros</button></p></div>
      ${Object.keys(TIPOS).map((t) => `<h3>${TIPOS[t].titulo ?? "Sin error"} (${b[t].length} acordes posibles)</h3><div class="muestra">${Array.from({ length: 8 }, () => b[t][Math.floor(Math.random() * b[t].length)])
        .map((a) => `<figure>${dibujarCorregido(a)}<figcaption>${explicar(a)}</figcaption></figure>`).join("")}</div>`).join("")}`;
  }

  reglas.innerHTML = `<h2 id="titulo-reglas" tabindex="-1" autofocus>Las seis reglas</h2><ul>${ERRORES.map((t) => `<li><strong>${TIPOS[t].titulo}.</strong> ${TIPOS[t].regla} <small>${TIPOS[t].codigo}</small></li>`).join("")}</ul>
    <h3>La tesitura de cada voz</h3>${LEYENDA}<div class="tesituras">${VOCES.map((voz, v) => `<figure><figcaption>${voz[0].toUpperCase() + voz.slice(1)}</figcaption>${dibujarTesitura(v)}</figure>`).join("")}</div>
    <button type="button" class="principal" data-cerrar>Cerrar</button>`;

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (e.target.closest("[data-salir]") && /^#?(inicio)?$/.test(location.hash)) return e.preventDefault(), abrir();
    if (e.target.closest(".toque")) return tocarVoz(masCercana(e));
    if (!b) return e.target === reglas && reglas.close();
    if (b.id === "ver-reglas") reglas.showModal();
    else if ("cerrar" in b.dataset) reglas.close();
    else if (b.dataset.empezar) empezar(b.dataset.empezar, b);
    else if (b.dataset.respuesta) responder(b.dataset.respuesta);
    else if ("comprobar" in b.dataset) corregir(acorde.tipo, acorde.voces.every((v) => elegidas.includes(v)));
    else if ("seguir" in b.dataset) practica.motor.terminada ? terminar() : preguntar();
    else if ("oir" in b.dataset) tocar(acorde.midi).catch(() => {});
    else if ("muestra" in b.dataset) muestra();
    else if ("inicio" in b.dataset) { if (/^#?(inicio)?$/.test(location.hash)) abrir(); else location.hash = "inicio"; }
  });

  document.addEventListener("keydown", (e) => {
    if (!e.target.matches?.(".toque") || ![" ", "Enter"].includes(e.key)) return;
    e.preventDefault();
    tocarVoz(Number(e.target.dataset.tocar));
  });

  function abrir() {
    const donde = location.hash.slice(1);
    practica = null;
    encabezar(["lenguaje", "sintaxis"].includes(donde) ? donde : "inicio");
    tapar();
    if (donde === "muestra") muestra();
    else if (Object.hasOwn(PRACTICAS, donde)) presentar(donde);
    else if (donde === "lenguaje") lenguaje();
    else if (donde === "sintaxis") sintaxis();
    else portada();
    scrollTo(0, 0);
  }
  addEventListener("hashchange", abrir);

  quien = "visitante";
  leerDelAparato();
  abrir();
  promesa?.then((p) => { puente = p; p.ponerBarra(barra); vestir(barra); p.alCambiar(alCambiar); return alCambiar(p.estado); })
    .catch((error) => { console.error(error); barra.hidden = false; barra.textContent = "Ahora mismo no se puede entrar: puedes practicar, pero no se guardará en tu cuenta."; });
  return { abrir, get datos() { return datos; }, poner(nuevos) { recordar(nuevos); guardarEnElAparato(); abrir(); } };
}
