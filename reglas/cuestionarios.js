// Las pantallas de los cuestionarios. Cada práctica tiene su dirección (#cruce, #jefe…), para enlazarla o hacer un QR.
import { banco, clasificar, crearRipios, descartar, ERRORES, explicar, nota, notasQueFaltan, PALABRAS, TRIADAS, VOCES } from "./acordes.js";
import { cabeEn, conceptoDe, CONCEPTOS, esJefe, FAMILIAS, familiaDe, FILAS_XN, grupoDe, grupoDeRegla, GRUPOS, PRACTICAS, RAMAS, TITULOS, TODOS } from "./catalogo.js";
import { camino, entrada, vidas } from "./entrada.js";
import "./pasos.js";
import { casosDelUnisono, comoSeEvitan, comoSeEvitanDirectas, comoSePercibe, dibujarEnlace, dibujarEnlaceXS } from "./dibujo-enlaces.js";
import { descartarEnlaceXS, enfocar, explicarEnlaceXS, generarEnlaceXS, reconstruirEnlaceXS, REGLAS_XS, TIPOS_XS } from "./enlaces-xs.js";
import { descartarEnlace, EXCEPCIONES, explicarEnlace, generarEnlace, reconstruirEnlace, TEXTURAS } from "./enlaces.js";
import { cuadricula } from "./fichas.js";
import { ARMONIZADAS } from "./armonizadas.js";
import { dibujarMelodia } from "./dibujo-melodia.js";
import { delFinal, descartarMelodia, enfocarMelodia, esDelBajo, explicarMelodia, generarMelodia, reconstruirMelodia, REGLAS_M, TIPOS_M } from "./melodia.js";
import { combate, escena, monstruo } from "./monstruo.js";
import { dibujar, dibujarConCruce, dibujarConDistancia, dibujarConTesitura, dibujarTesitura, onceLineas, parentesco } from "./partitura.js";
import { PLATILLO } from "./platillo.js";
import { COMO_MUCHO, crearPractica, faltan as faltarian, mejorTramo, paraSuperar } from "./practica.js";
import { vigilarRaton } from "./raton.js";
import { barra as puntos, crearMemoria, dominio, luzDe, paraRepasar } from "./repaso.js";
import { callar, preparar, tocar } from "./sonido.js";
import { senal } from "./simbolos.js";

// En la del bajo no hay nada que señalar: siempre son la soprano y el bajo.
export const DE_ENLACE = [...Object.keys(FAMILIAS.XN).slice(1).filter((t) => !t.startsWith("unisono")),       // el unísono se ve: no hay nada que señalar
  ...Object.keys(TIPOS_XS).filter((t) => TIPOS_XS[t].pregunta)];
export const SENALAR = ["alienigena", ...DE_ENLACE];        // la nota alienígena, también (Diego)
const PREGUNTAS_REPASO = 10, MEZCLAR = 2;   // MEZCLAR: repasos dentro de cada práctica
const VIDA = paraSuperar(PRACTICAS.jefe.total);
const LECCION = "A-4", MODO = "Reglas de escritura";
const TODAS_LAS_VOCES = [0, 1, 2, 3];
const esEnlace = (a) => Boolean(a.acordes), esMelodia = (a) => a.familia === "M" || a.familia === "MF";
const minuscula = (t) => t[0].toLowerCase() + t.slice(1);
const EXPLICAR = { XS: explicarEnlaceXS, XN: explicarEnlace, M: explicarMelodia, MF: explicarMelodia }, DESCARTAR = { XS: descartarEnlaceXS, XN: descartarEnlace, M: descartarMelodia };
// Lo que sale en cada familia: su nombre en plural, y cómo se dice que está bien.
const BIEN_ESCRITO = { Y: "Este acorde está bien escrito.", XS: "Este enlace está bien escrito.", XN: "Este enlace está bien escrito.", M: "Esta voz está bien escrita." };
const decir = (a) => (EXPLICAR[a.familia] ?? explicar)(a);
// Lo que suena al pulsar «Escuchar»: [notas, segundos de espera, lo que dura, fuerza]. Las melodías, con sus otras tres voces, como se ven (Diego), algo más suaves: la que se juzga es ella.
export function golpesDe(a) {
  if (!esMelodia(a)) return (esEnlace(a) ? a.acordes.map((x) => x.map((n) => n.midi)) : [a.midi]).map((midi, i, l) => [midi, i * 1.3, i < l.length - 1 ? 1.8 : 2.6]);
  const seguidas = (figuras, notas, fuerza) => { let cuando = 0; return [...figuras].map(Number).map((d, i) => { const golpe = [notas(i), cuando, 0.5 + d * 0.45, fuerza]; cuando += d * 0.5; return golpe; }); }, conjunto = ARMONIZADAS[a.id];
  return [...seguidas(a.compases.join(""), (i) => [a.notas[i].midi], 1), ...(conjunto ? seguidas(conjunto.figuras.replaceAll("-", ""), (i) => conjunto.acordes[i].filter((_, v) => v !== conjunto.voz), 0.6) : [])];
}
// La melodía, en negro, dentro de las cuatro voces del ejercicio; las otras tres, en gris (Diego, 26-XII-2026).
// Solo las respuestas que pueden ser la buena en esa práctica: la suya y lo que se repasa en ella; en el monstruo, todas (Diego, 30-XII-2026).
// Son las mismas en todas sus preguntas: si aparecieran solo en la de repaso, lo delatarían.
export const respuestasDe = (familia, conceptos) => Object.keys(FAMILIAS[familia]).filter((t) => t === "correcto" || conceptos.some((c) => CONCEPTOS[c].tipos.includes(t)));
const enVoces = (a, mas) => dibujarMelodia(a, { conjunto: ARMONIZADAS[a.id] ?? null, ...mas });
const enlazados = (a, mas) => ({ XS: dibujarEnlaceXS, XN: dibujarEnlace, M: enVoces, MF: enVoces })[a.familia](a, mas);
const dibujarCorregido = (a) => (esEnlace(a) || esMelodia(a) ? enlazados(a, { corregido: true }) : a.tipo === "tesitura" ? dibujarConTesitura(a) : a.tipo === "distancia" ? dibujarConDistancia(a) : a.tipo === "cruce" ? dibujarConCruce(a) : dibujar(a, { marcar: a.voces, nombres: TODAS_LAS_VOCES }));
const dibujarPregunta = (a, mas) => (esEnlace(a) || esMelodia(a) ? enlazados(a, mas) : dibujar(a, mas));
const DIBUJOS = new URL("dibujos/", import.meta.url).href;
const PESTANAS = { lenguaje: "Escalas y acordes", inicio: "Reglas de escritura", sintaxis: "Sintaxis armónica" };
const EN_LETRA = { 3: "tres", 4: "cuatro", 5: "cinco", 6: "seis" };
const LUCES = { verde: "La dominas", ambar: "A veces se te escapa", rojo: "Todavía se te resiste" };
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const enLista = (cosas) => cosas.join(", ").replace(/, ([^,]*)$/, " y $1");

// Un aviso dentro de una regla, con el dibujo de las once líneas detrás de su segundo párrafo.
const conOjo = (r) => (r?.ojo ? [r.ojo[0], r.ojo[1] + onceLineas(), r.ojo[2]] : []);
// Un ejemplo fijo de cada error, para su primera pantalla.
export const EJEMPLOS = { incompleto: "DoM·72-67-60-48", alienigena: "SolM·74-69-59-55", tesitura: "DoM·76-67-60-36", distancia: "FaM·77-72-57-53", cruce: "SolM·62-55-59-43", unisono: "DoM·76-67-67-48",
  comunes: ["XS·coro·DoM·76-72-69-57·74-69-65-62", 69], cercanas: ["XS·piano·DoM·69-64-57-48·71-67-62-43", 59], tendenciales: ["XS·coro·SolM·78-69-60-50·76-71-59-55", 79],
  "seguidas-piano": "XN·piano·DoM·74-71-67-55·76-72-64-57", "seguidas-coro": "XN·coro·DoM·65-60-57-41·72-64-55-48", "directas-piano": "XN·piano·DoM·72-67-64-52·67-64-59-43", "directas-coro": "XN·coro·DoM·64-57-52-48·60-57-53-41", "cruce_melodico-coro": "XN·coro·DoM·67-64-60-48·74-69-57-41", "unisonos-coro": "XN·coro·DoM·72-69-60-53·67-67-60-52",
  reposo: "M·DoM·1111-211-4·64-65-67-69-67-65-64-62", culminante: "M·FaM·211-211-22-4·69-70-72-74-77-74-77-76-77", menor: "M·Lam·22-1111-4·64-72-71-64-65-68-69", saltos: "M·ReM·1111-211-4·69-71-69-67-66-74-76-78", extremas: "M·DoM·1111-1111-4·67-65-67-69-71-69-67-65-64" };
function reconstruir(id) {
  if (Array.isArray(id) || id.startsWith("XS")) return reconstruirEnlaceXS(...[id].flat());
  if (id.startsWith("M·")) return reconstruirMelodia(id);
  if (id.startsWith("XN")) return reconstruirEnlace(id);
  const [nombre, alturas] = id.split("·"), triada = TRIADAS.find((t) => t.id === nombre), midi = alturas.split("-").map(Number);
  return { triada, midi, notas: midi.map((m) => nota(triada, m)), ...clasificar(triada, midi)[0] };
}

const OIR = '<button type="button" data-oir>Escuchar</button>';
// Los tres colores: en el globo, solo los nombres; en «Las seis reglas», con lo que Diego explica en clase.
const LEYENDA = `<ul class="zonas"><li class="extrema"><strong>Notas extremas</strong>: de vez en cuando, y llegando por grado conjunto, nunca por salto.</li>
  <li class="practicable"><strong>Tesitura practicable</strong>.</li>
  <li class="central"><strong>Registro central, o registro ducha</strong>: una quinta, donde la voz se siente más cómoda.</li></ul>`;

// La barra de entrada es de la pieza común y viene en azul; aquí lleva los colores de Armonizar.
function vestir(barra) {
  const hoja = new CSSStyleSheet();
  hoja.replaceSync(`:host { color: #1b1720; } .caja:not(.aviso, .mal) { background: #f1e9f6; border-color: #e2dce8; }
    button { background: #b026ff; } button.leve { color: #9412dc; background: none; }`);
  if (barra.shadowRoot) barra.shadowRoot.adoptedStyleSheets = [hoja];
}

const BOMBILLA = `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 14.5c0-2-2.5-3-2.5-6.3a5.5 5.5 0 0 1 11 0c0 3.300-2.500 4.300-2.500 6.300zM7.500 17.500h5" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// `promesa`: el puente con el registro, cuando esté. Si no llega, se practica igual, sin guardar.
// `senalar`: errores en los que, además de decir qué falla, hay que pulsar las dos voces. En los enlaces y en la nota alienígena, siempre (Diego); entre
// qué voces hay demasiada distancia, a prueba en el ejemplo.
// `enPreparacion`: grupos que se anuncian, pero en los que aún no se entra.
// `ahora`: la hora, para que el ejemplo pueda adelantar los días.
export function montar({ cabecera, pagina, reglas, barra, promesa, senalar = SENALAR, ahora = Date.now, enPreparacion = [] }) {
  vigilarRaton();
  let puente = null, quien = null, datos, memoria;
  let fuera = false, sabido = null;          // `fuera`: su asignatura no tiene estos cuestionarios. `sabido`: cuando se sepa
  let conCamino = false;                     // su grupo tiene abierto el camino (../camino/): es su inicio, y aquí se viene desde él
  let practica = null, acorde, ripio, elegidas, cuantas;
  let conPista = false, corregida = null;       // `corregida`: la regla de la que trata la pregunta, cuando ya se ha dicho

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
      fuera = false;
      sabido = e.alumno ? averiguar(ahoraEs) : null;
      conCamino = e.alumno && tieneCopia(ahoraEs);
      if (e.alumno) averiguarCamino(ahoraEs);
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
  // Si el registro todavía no sabe contestar a esto (008-sin-reglas.sql), los cuestionarios son para todos.
  async function averiguar(deQuien) {
    const r = await puente.pedir("rpc/tengo_reglas", {});
    if (quien !== deQuien || r.fin !== "bien" || r.datos !== false) return;
    fuera = true;
    if (!practica) abrir();
  }
  // Quien tiene camino y llega sin pedir nada, va a él. Con la copia que deja en el aparato se sabe enseguida; manda el registro (019-camino.sql).
  const CAMINO = "../camino/", tieneCopia = (deQuien) => { try { return localStorage.getItem(`camino-1.${deQuien}`) !== null; } catch { return false; } };
  const alCamino = () => conCamino && !practica && !location.hash && (location.replace(CAMINO), true);
  async function averiguarCamino(deQuien) {
    if (alCamino()) return;
    const r = await puente.pedir("rpc/mi_camino", {}), antes = conCamino;
    if (quien !== deQuien || r.fin !== "bien") return;
    conCamino = Boolean(r.datos);
    if (!alCamino() && antes !== conCamino && !practica && !pagina.querySelector(".final")) abrir();
  }
  // Mientras se practica, la barra se aparta: solo vuelve si hay algo que decir.
  const tapar = (e = puente?.estado) => { barra.hidden = !e || (practica !== null && (e.dentro ? ["al_dia", "guardando"].includes(e.guardado) : true)); };

  // Una regla del enlace está superada con cualquiera de sus dos texturas: la regla es la misma.
  const reglaSuperada = (c) => Object.entries(PRACTICAS).some(([id, p]) => p.conceptos.length === 1 && p.conceptos[0] === c && superada(id));
  const conSuMarca = (id) => { const m = datos.marcas[id]; return !!m && m.mejor >= paraSuperar(m.total); };
  // A un monstruo se puede ir en cualquier momento, sin abrir antes los candados; vencerlo da por superado todo su grupo (Diego, 27-XII-2026 y 1-I-2027).
  const superada = (id) => conSuMarca(id) || (!!PRACTICAS[id] && !esJefe(id) && conSuMarca(GRUPOS[grupoDe(id)].jefe));
  const cerrados = (f) => GRUPOS[f].candados.filter((id) => !superada(id));       // los que faltan en el grupo
  const vencido = (f) => superada(GRUPOS[f].jefe);
  // Haber ido al monstruo sin vencerlo no abre los candados de su grupo.
  const empezado = (f) => vencido(f) || GRUPOS[f].candados.some((id) => datos.marcas[id]);
  const suMonstruo = (id, estado = superada(id) ? "vencido" : "", entero = false) => monstruo(estado, grupoDe(id), entero);
  const superadas = () => TODOS.filter(reglaSuperada);
  const tocanHoy = () => paraRepasar(superadas(), memoria, ahora());

  const suNombre = (id) => PRACTICAS[id].titulo.replace("El ", "");             // «monstruo de…»

  // ---------- Portada ----------
  const imagen = (color) => `<img class="candado" src="${DIBUJOS}candado-${color}.png" alt="">`;
  const candado = (id) => imagen(superada(id) ? "verde" : datos.marcas[id] ? "amarillo" : "gris");
  const marca = (id) => {
    const m = datos.marcas[id];
    if (!m) return esJefe(id) ? "Aún no lo has intentado" : superada(id) ? "Superada con el monstruo" : "Sin hacer";
    if (superada(id) && !conSuMarca(id)) return "Superada con el monstruo";
    return superada(id) ? `<b class="superada">${esJefe(id) ? "Vencido" : "Superada"}: ${m.mejor} de ${m.total}</b>` : `Tu mejor marca: ${m.mejor} de ${m.total}`;
  };
  // Como en Armonizar: la barra oscura con el menú y, debajo, la banda morada con el título. Mientras se practica solo queda
  // la banda, que hace de salida, para no robarle sitio al acorde.
  function encabezar(cual, titulo = PESTANAS[cual]) {
    cabecera.innerHTML = `${practica ? "" : `<div class="corcheas-y-menu"><a class="corcheas" href="${conCamino ? CAMINO : "#inicio"}" aria-label="Inicio"></a><nav class="pestanas" aria-label="Cuestionarios">${conCamino ? `<a href="${CAMINO}">Inicio</a>` : ""}${Object.entries(PESTANAS).filter(([id]) => !fuera || id !== "inicio")
      .map(([id, t]) => `<a href="#${id}"${id === cual ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav></div>`}
      <div class="banda"><h1>${practica ? `<a href="#inicio" data-salir>‹ ${titulo}</a>` : titulo}</h1>${practica ? `<button id="ver-pista" type="button" aria-expanded="false" hidden>${BOMBILLA}Pista</button>` : cual === "inicio" && !fuera ? '<button id="ver-reglas" type="button">Las reglas</button>' : ""}</div>`;
  }

  // Qué está abierto. Con uno de los dos monstruos de las ramas, «lo que sí»; con los dos, «lo que no», y dentro, las directas al
  // terminar lo demás. Lo que ya se hubiera empezado sigue abierto. Quien llega por un enlace o un QR entra en cualquier práctica.
  const ramas = RAMAS.filter((f) => !enPreparacion.includes(f)), DIRECTAS = GRUPOS.XN.candados.filter((id) => id.startsWith("directas"));
  const antesDeDirectas = () => cerrados("XN").filter((id) => !DIRECTAS.includes(id));
  const abiertos = () => {
    const XN = ramas.every(vencido) || empezado("XN");
    return { ...Object.fromEntries(ramas.map((f) => [f, true])), XS: ramas.some(vencido) || empezado("XS") || XN, XN, directas: XN && (!antesDeDirectas().length || superada(GRUPOS.XN.jefe) || DIRECTAS.some((id) => datos.marcas[id])) };
  };
  // Solo se despliega el grupo por el que se va, para que no agobien tantos candados: el de lo último que se ha practicado o, si
  // su monstruo ya está vencido, el más avanzado de los abiertos.
  function porDondeVa(hay) {
    const ultima = datos.respuestas.filter((r) => r.tipo !== "correcto").reduce((a, r) => (!a || r.cuando >= a.cuando ? r : a), null), suyo = ultima && grupoDeRegla(conceptoDe(ultima.tipo));
    return [suyo, "XN", "XS", "Y", "M"].find((f) => f && hay[f] && !vencido(f)) ?? "XN";
  }
  const loQueFalta = (f) => {
    const nombres = ramas.map((r) => suNombre(GRUPOS[r].jefe)), faltan = ramas.filter((r) => !vencido(r));
    if (nombres.length < 2) return `Se abre al vencer al ${nombres[0]}`;
    return f === "XS" ? `Se abre al vencer al ${nombres[0]} o al ${nombres[1].replace("monstruo ", "")}` : faltan.length > 1 ? `Se abre al vencer a los dos: al ${nombres[0]} y al ${nombres[1].replace("monstruo ", "")}` : `Ya solo te falta vencer al ${suNombre(GRUPOS[faltan[0]].jefe)}`;
  };
  const grupo = (codigo, titulo, dice, dentro, abierto) => `<details class="grupo"${abierto ? " open" : ""}><summary>${senal(codigo)}<span><strong>${titulo}</strong><small>${dice}</small></span></summary><ul>${dentro}</ul></details>`;
  const cerrado = (codigo, dice) => `<div class="grupo cerrado">${senal(codigo)}<p><strong>${GRUPOS[codigo].titulo}</strong><small>${dice}</small>${enPreparacion.includes(codigo) ? "" : `<a href="#${GRUPOS[codigo].jefe}">O ve directo a su monstruo</a>`}</p>${imagen("gris")}</div>`;
  // El itinerario, dibujado: dos ramas que confluyen. En gris, lo que aún no se ha abierto.
  function itinerario(hay) {
    if (ramas.length < 2) return "";
    const parada = (f, dice = "") => `<div class="parada ${f} ${vencido(f) ? "hecha" : hay[f] ? "" : "por-abrir"}">${senal(f)}${dice && `<small>${dice}</small>`}</div>`;
    const linea = (d, abierta) => `<path d="${d}"${abierta ? "" : ' class="por-abrir"'}/>`;
    return `<div class="itinerario" role="img" aria-label="Itinerario: empieza por el acorde o por la melodía, como prefieras. Al vencer a uno de sus monstruos se abre lo que sí hacer al enlazar acordes; al vencer a los dos, lo que no hacer.">
      <div class="ramas">${parada("Y")}${parada("M")}</div>
      <svg viewBox="0 0 48 100" preserveAspectRatio="none" aria-hidden="true">${linea("M2 24C26 24 20 50 46 50", vencido("Y"))}${linea("M2 76C26 76 20 50 46 50", vencido("M"))}</svg>
      ${parada("XS", "con un monstruo")}<svg viewBox="0 0 48 100" preserveAspectRatio="none" aria-hidden="true">${linea("M2 50H46", hay.XN)}</svg>${parada("XN", "con los dos")}</div>`;
  }
  function portada() {
    const hoy = tocanHoy(), hay = abiertos(), va = porDondeVa(hay);
    const casilla = (t) => {
      const { nota: n, ultimas } = dominio(datos.respuestas, t), luz = luzDe(n), dice = luz === "gris" ? marca(t) : LUCES[luz];
      return `<li><a class="regla" href="#${t}">${candado(t)}<span><strong>${PRACTICAS[t].titulo}</strong>${PRACTICAS[t].subtitulo ? `<small>${PRACTICAS[t].subtitulo}</small>` : ""}
        ${puntos(ultimas, luz)}<small>${dice}</small></span></a></li>`;
    };
    // En los enlaces, cada regla lleva dos candados: con la escritura de piano y con la de coro.
    const fila = ([c, titulo, texturas]) => {
      if (c === "directas" && !hay.directas) { const n = antesDeDirectas().length; return `<li class="doble cerrada"><div><strong>${titulo}</strong><small>Se abren al terminar las demás: ${n === 1 ? "te falta un candado" : `te faltan ${n} candados`}</small></div>${imagen("gris")}</li>`; }
      const { nota: n, ultimas } = CONCEPTOS[c] ? dominio(datos.respuestas, c) : { nota: null, ultimas: 0 }, luz = luzDe(n);
      return `<li class="doble"><div><strong>${titulo}</strong>${CONCEPTOS[c] ? puntos(ultimas, luz) : ""}${luz === "gris" ? "" : `<small>${LUCES[luz]}</small>`}</div>
        ${texturas.map((x) => `<a class="regla" href="#${c}-${x}" aria-label="${titulo}, ${x}">${candado(`${c}-${x}`)}<span>${mayuscula(x)}</span></a>`).join("")}</li>`;
    };
    const conJefe = (f, candados) => {
      const { titulo, jefe, candados: suyos } = GRUPOS[f], n = suyos.length - cerrados(f).length;
      return grupo(f, titulo, `${n} de ${suyos.length} candados abiertos${superada(jefe) ? " · Monstruo vencido" : ""}`, `${candados}<li><a class="regla jefe" href="#${jefe}">${suMonstruo(jefe)}<span><strong>${PRACTICAS[jefe].titulo}</strong>
        <small>${datos.marcas[jefe] ? marca(jefe) : n < suyos.length ? "Puedes ir ya, sin abrir los candados" : "Te espera"}</small></span></a></li>`, va === f);
    };
    pagina.innerHTML = `${hoy.length ? `<div class="repaso"><p><strong>Hoy te toca repasar</strong><small>${mayuscula(enLista(hoy.map((t) => CONCEPTOS[t].titulo.toLowerCase())))}. Son ${PREGUNTAS_REPASO} preguntas.</small></p><button type="button" class="principal" data-empezar="repaso">Repasar</button></div>` : ""}
      ${itinerario(hay)}
      <div class="grupos">
        ${conJefe("Y", ERRORES.map(casilla).join(""))}
        ${hay.M ? conJefe("M", GRUPOS.M.candados.map(casilla).join("")) : cerrado("M", "En preparación")}
        ${hay.XS ? conJefe("XS", Object.keys(REGLAS_XS).map(casilla).join("")) : cerrado("XS", loQueFalta("XS"))}
        ${hay.XN ? conJefe("XN", FILAS_XN.map(fila).join("")) : cerrado("XN", loQueFalta("XN"))}
      </div>
      <p class="nota">Cada candado se abre con ${paraSuperar(PRACTICAS.cruce.total)} aciertos en tus ${PRACTICAS.cruce.total} últimas respuestas: aunque empieces mal, siempre puedes llegar. Los diez puntos son tus diez últimas respuestas de esa regla: los llenos, las que has acertado.</p>`;
  }
  function lenguaje() {
    pagina.innerHTML = `<div class="entrada"><p>Todavía no hay cuestionarios en esta pestaña.</p></div>`;
  }
  function sintaxis(todos = false) {
    pagina.innerHTML = `<div class="entrada"><h2>Fragmentos para analizar y armonizar</h2>
      <p>Cada candado lleva a una ficha de Armonizar.</p></div>${cuadricula(datos.fichas, imagen, todos)}`;
  }

  // Quien llega por un enlace o un QR que no era para su clase.
  function noEsParaTi() {
    pagina.innerHTML = `<div class="entrada"><h2>Este cuestionario no es de tu asignatura</h2><p>Es para quienes escriben armonía. Lo tuyo está en <a href="#sintaxis">Sintaxis armónica</a>.</p></div>`;
  }

  const volver = () => `<p class="volver">${conCamino ? `<a href="${CAMINO}">‹ Inicio</a>` : '<a href="#inicio">‹ Reglas de escritura</a>'}</p>`;
  const ejemploDe = (id) => (id === "reposo" ? delFinal : (e) => e)(reconstruir(EJEMPLOS[id]));
  const PREGUNTA = { Y: "¿Está bien este acorde?", XS: "¿Está bien este enlace?", XN: "¿Está bien este enlace?", M: "¿Está bien esta voz?", MF: "¿Cómo de conclusivo es este final?" };
  // La primera pantalla de una práctica, también para quien llega por un enlace o un QR.
  function presentar(id) {
    const p = PRACTICAS[id], jefe = esJefe(id), suGrupo = GRUPOS[grupoDe(id)], regla = p.conceptos.length === 1 ? CONCEPTOS[p.conceptos[0]] : null, faltan = jefe && !superada(id) ? cerrados(grupoDe(id)) : [];
    if (enPreparacion.includes(grupoDe(id))) { pagina.innerHTML = `${volver()}<div class="entrada"><h2>${p.titulo}</h2><p>Este cuestionario está en preparación.</p></div>`; return; }
    // Casi sin texto, como en «Escalas y acordes»: la música arriba, el juego abajo y la regla, plegada (Diego).
    const a = jefe ? null : ejemploDe(id), familia = a && (a.familia ?? familiaDe(p.conceptos[0])), tipo = id === "unisono" ? id : a?.tipo, suyo = a && FAMILIAS[familia]?.[tipo], dice = suyo && (familia === "MF" ? suyo.titulo : suyo.respuesta);
    pagina.innerHTML = `${volver()}${entrada({
      clase: jefe ? "del-monstruo" : "", titulo: p.titulo + (p.subtitulo ? ` · ${p.subtitulo}` : ""), candado: jefe ? "" : candado(id), pregunta: jefe ? "Todo mezclado" : p.pregunta ?? PREGUNTA[familia] ?? PREGUNTA[grupoDe(id)],
      muestra: jefe ? suMonstruo(id, "", true) : dibujarCorregido(a), contestado: dice ? [dice.replace(/\.$/, "")] : [],
      regla: jefe ? "" : [p.lema, regla ? regla.regla : p.aviso, regla?.salvo && regla.salvo + (regla.motivo ?? ""), regla?.tambien, ...conOjo(regla), regla?.ademas, regla?.casos && conCasos(p.conceptos[0], p.textura), regla?.casos && !regla.evitar && regla.motivo, id === "tesitura" && parentesco(), id === "cruce_melodico-coro" && comoSePercibe(), id === "unisonos-coro" && casosDelUnisono(), suGrupo.nota, id === "tendenciales" && "En cada enlace, primero pulsa las notas tendenciales y luego di qué pasa con ellas."].filter(Boolean).map((x) => `<p>${x}</p>`).join(""), marca: datos.marcas[id] ? marca(id) : "",
      juego: jefe ? vidas(VIDA, `Cada acierto le quita una vida, y tiene ${VIDA}. Te perdona un fallo; si hay más, puede recuperar vidas.`) + (faltan.length ? `<p><strong>Si lo vences, se ${faltan.length === 1 ? "abre el candado que te falta" : `abren los ${faltan.length} candados que te faltan`} de su grupo.</strong></p>` : "")
        : camino(p.total, paraSuperar(p.total), imagen("amarillo") + imagen("verde"), `Son ${p.total} preguntas. El candado se abre con ${paraSuperar(p.total)} aciertos en las ${p.total} últimas.`),
      boton: `<button type="button" class="principal" data-empezar="${id}">${jefe ? (superada(id) ? "Luchar otra vez" : "Luchar") : "Empezar"}</button>` })}`;
  }

  // ---------- La práctica ----------
  async function empezar(id, boton) {
    if (!puente && promesa) {            // sin saber quién es no se empieza: se perdería lo que hiciera
      boton.disabled = true; boton.textContent = "Un momento…";
      await promesa.catch(() => {});
      if (!boton.isConnected && !pagina.querySelector(`[data-empezar="${id}"]`)) return;     // se ha ido a otra pantalla
    }
    if (sabido) {                        // ni sin saber si es de su asignatura; con la red lenta, no más de dos segundos
      boton.disabled = true;
      await Promise.race([sabido, new Promise((r) => setTimeout(r, 2000))]);
      if (fuera || practica || (!boton.isConnected && !pagina.querySelector(`[data-empezar="${id}"]`))) return;
    }
    const hoy = tocanHoy();
    const p = id === "repaso" ? { titulo: "Repaso de hoy", conceptos: hoy, total: PREGUNTAS_REPASO, aviso: `Hoy: ${enLista(hoy.map((t) => CONCEPTOS[t].titulo.toLowerCase()))}.` } : PRACTICAS[id];
    if (!p.conceptos.length) return abrir();
    // Dentro de cada regla, algún caso de las ya superadas de su misma familia, con las mismas respuestas: antes las que tocan, y luego las que tocarán antes.
    const repasos = p.conceptos.length > 1 || id === "repaso" || CONCEPTOS[p.conceptos[0]].aparte || CONCEPTOS[p.conceptos[0]].sola ? [] : superadas().filter((t) => t !== p.conceptos[0] && familiaDe(t) === familiaDe(p.conceptos[0]) && cabeEn(t, p.textura)).sort((a, b) => memoria.reglas[a].vence - memoria.reglas[b].vence).slice(0, MEZCLAR);
    const ficha = puente?.abrirFicha({ repartida: false, modo: MODO, titulo: `${MODO} · ${p.enRegistro ?? p.titulo}`, lecciones: [LECCION], filtro: { practica: id },
      fragmentos: Array.from({ length: id === "repaso" ? p.total : COMO_MUCHO }, (_, i) => String(i + 1)) });
    practica = { id, ...p, ficha, comienzo: performance.now(), motor: crearPractica({ ...p, hastaLograrlo: id !== "repaso", minimo: esJefe(id) ? 0 : p.total, repasos, memoria, ahora }) };
    ripio = crearRipios();
    preparar();
    encabezar("inicio", p.titulo);
    tapar();
    preguntar();
  }

  // Las vidas del monstruo son los aciertos seguidos que hacen falta para vencerlo: cada acierto le quita una, y muchos fallos se las devuelven.
  const cabeza = (numero, estado) => {
    const { motor, total, id } = practica, jefe = esJefe(id), vida = motor.faltan;
    // Se ven las últimas, que son las que cuentan. Mientras se contesta, el hueco de la que toca.
    const desde = Math.max(0, numero - total), r = motor.respuestas.slice(desde);
    const alargada = id !== "repaso" && (numero > total || vida > total - motor.respuestas.length);
    const animo = !alargada || jefe || !vida ? "" : `<strong>${vida === 1 ? "Acierta la siguiente" : `Acierta ${vida} seguidas`} y ${superada(id) ? "terminas" : "se abre"}</strong>`;
    return `<div class="cabeza"><p class="cuenta"><span>${alargada || jefe ? `Pregunta ${numero}` : `${numero} de ${total}`}</span>${animo}</p>
      ${jefe ? combate(grupoDe(id), estado ?? "", { vida, antes: estado === undefined ? vida : faltarian(motor.respuestas.slice(0, -1).map((x) => x.bien), total, 0), total: VIDA }) : ""}
      <div class="avance" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${r[i] ? (r[i].bien ? "bien" : "mal") : i === numero - 1 - desde ? "ahora" : ""}"></i>`).join("")}</div></div>`;
  };

  // En la práctica de las notas tendenciales, lo primero es encontrarlas (Diego); solo después se dice qué pasa con ellas.
  // Donde no se busca un error, la otra respuesta tampoco dice que esté «sin errores».
  const siBien = () => (practica.conceptos.length === 1 && practica.id !== "repaso" ? CONCEPTOS[practica.conceptos[0]].siBien : undefined);
  const buscaTendenciales = () => practica.conceptos.length === 1 && practica.conceptos[0] === "tendenciales" && acorde.tendenciales?.length > 0;
  function preguntar() {
    callar();
    acorde = practica.motor.siguiente(); if (acorde.familia === "XS") acorde.grados = [...practica.conceptos, ...practica.motor.repasos].includes("tendenciales"); conPista = false; corregida = null;
    if (buscaTendenciales()) pedirTendenciales(); else ofrecer();
    scrollTo(0, 0);
  }
  function pedirTendenciales() {
    elegidas = []; cuantas = null;
    pagina.innerHTML = `<div class="pregunta">${cabeza(practica.motor.numero)}
      <div class="papel">${dibujarPregunta(acorde, { tocables: "notas", titulo: "Pulsa las notas tendenciales" })}${OIR}</div>
      <div class="respuestas senalar"><h3>Pulsa las notas tendenciales</h3><p>Busca el acorde de dominante: la sensible y, si la lleva, la séptima. Si una está dos veces, pulsa las dos.</p>
      <button type="button" class="principal" data-comprobar disabled>Comprobar</button></div></div>`;
    ponerPista();
  }
  // `marcadas`: las notas tendenciales, cuando ya las ha encontrado.
  function ofrecer(marcadas = []) {
    const enlace = esEnlace(acorde), respuestas = FAMILIAS[acorde.familia ?? "Y"];
    const salen = respuestasDe(acorde.familia ?? "Y", marcadas.length ? ["tendenciales"] : [...practica.conceptos, ...practica.motor.repasos]);
    const numero = practica.motor.numero;
    const aviso = Array.isArray(practica.aviso) ? practica.aviso.join("</p><p class=\"aviso\">") : practica.aviso;
    pagina.innerHTML = `<div class="pregunta">${cabeza(numero)}
      <div class="papel ${esMelodia(acorde) ? "ancho" : ""}">${dibujarPregunta(acorde, marcadas.length ? { marcadas } : undefined)}${OIR}</div>
      <div class="respuestas" role="group" aria-label="Respuestas">${numero === 1 ? `<div class="avisos"><p class="aviso">${aviso}</p></div>` : ""}${acorde.familia === "MF" ? '<h3 class="paso">¿Cómo de conclusivo es el final de esta soprano?</h3>' : acorde.familia === "M" ? `<h3 class="paso">Mira ${esDelBajo(acorde) ? "el bajo" : "la soprano"}, en negro. ¿Está bien?</h3>` : ""}
        ${salen.map((t) => `<button type="button" data-respuesta="${t}"><span>${respuestas[t].respuesta ?? siBien() ?? ripio(esMelodia(acorde) ? "fragmento" : enlace ? "enlace" : "acorde")}</span>${t === "alienigena" ? PLATILLO : ""}</button>`).join("")}</div></div>`;
    ponerPista();
  }

  // ---------- La pista ----------
  // Las reglas que pueden salir en la práctica, y ninguna más (Diego, 31-XII-2026): la suya, abierta, y las que se repasan, con solo el título. Son las
  // mismas en todas las preguntas: si fuera la de cada una, diría la respuesta. En el repaso y con los monstruos, solo tras fallar la pregunta.
  const TASADA = () => practica.conceptos.length > 1 || practica.id === "repaso";
  function ponerPista() {
    const boton = cabecera.querySelector("#ver-pista"), fallada = corregida && !practica.motor.respuestas.at(-1).bien;
    boton.hidden = TASADA() && !fallada;
    boton.setAttribute("aria-expanded", conPista);
    pagina.querySelector(".pista")?.remove();
    if (!conPista) return;
    // Tras fallar, la abierta es la regla de esa pregunta. Las de repaso van bajo su rótulo (la frase es de Diego).
    const { conceptos, motor: { repasos } } = practica, suyas = [...conceptos, ...repasos], abierta = fallada && suyas.includes(corregida) ? corregida : conceptos[0], globo = pagina.querySelector(".globo");
    const una = (c) => `<details${c === abierta ? " open" : ""}><summary>${CONCEPTOS[c].titulo}</summary>${enPista(c, practica.textura ?? acorde.textura)}</details>`, orden = TASADA() ? [abierta, ...conceptos.filter((c) => c !== abierta)] : conceptos;
    const html = `<div class="pista" role="note">${orden.map(una).join("")}${repasos.length ? `<h4>En episodios anteriores…</h4>${repasos.map(una).join("")}` : ""}</div>`;
    if (globo) globo.querySelector("[data-seguir]").insertAdjacentHTML("beforebegin", html); else pagina.querySelector(".respuestas").insertAdjacentHTML("afterbegin", html);
  }

  // Ha acertado qué falla: ahora, dónde. El acorde no se mueve de su sitio; solo cambian las respuestas.
  function pedirVoces() {
    elegidas = []; cuantas = acorde.voces.length;
    const tipo = FAMILIAS[familiaDe(acorde.tipo)][acorde.tipo], una = cuantas === 1;
    pagina.querySelector(".papel .partitura").outerHTML = dibujarPregunta(acorde, { tocables: true, titulo: una ? "Pulsa la nota" : "Pulsa las dos voces" });
    pagina.querySelector(".respuestas").outerHTML = `<div class="respuestas senalar"><h3>${tipo.pregunta ?? `Sí, hay ${tipo.hay}. ¿Entre qué dos voces?`}</h3>
      <p>${esEnlace(acorde) ? `Pulsa ${una ? "la voz" : "las dos voces"}, en cualquiera de los acordes o aquí.` : `Pulsa ${una ? "la nota" : "las dos notas"}, en el acorde o aquí.`}</p>
      <div class="voces">${VOCES.map((v, i) => `<button type="button" data-tocar="${i}" aria-pressed="false">${mayuscula(v)}</button>`).join("")}</div><button type="button" class="principal" data-comprobar disabled>Comprobar</button></div>`;
    ponerPista();
    pagina.querySelector(".papel").scrollIntoView({ block: "nearest" });
    pagina.querySelector(".toque").focus({ preventScroll: true, focusVisible: false });
  }
  // En el acorde incompleto no hay voces que señalar: se dice qué nota falta, con un solo toque.
  function pedirNota() {
    pagina.querySelector(".respuestas").outerHTML = `<div class="respuestas senalar"><h3>Sí, falta una nota. ¿Cuál?</h3>
      <div class="voces">${notasQueFaltan(acorde.triada).map((n) => `<button type="button" data-falta="${n.nombre}">${n.nombre}</button>`).join("")}</div></div>`;
    ponerPista();
    pagina.querySelector(".papel").scrollIntoView({ block: "nearest" });
    pagina.querySelector("[data-falta]").focus({ preventScroll: true, focusVisible: false });
  }
  function tocarVoz(v) {
    elegidas = elegidas.includes(v) ? elegidas.filter((x) => x !== v) : [...elegidas, v].slice(-(cuantas ?? 8));      // una de más quita la más antigua
    for (const t of pagina.querySelectorAll("[data-tocar]")) t.setAttribute("aria-pressed", elegidas.includes(Number(t.dataset.tocar)));
    pagina.querySelector("[data-comprobar]").disabled = elegidas.length < (cuantas ?? 1);
  }
  // Si dos notas están muy juntas, sus círculos se pisan: vale la más cercana al dedo.
  const masCercana = (e) => [...pagina.querySelectorAll(".toque")].map((t) => { const c = t.getBoundingClientRect(); return [Math.hypot(c.x + c.width / 2 - e.clientX, c.y + c.height / 2 - e.clientY), Number(t.dataset.tocar)]; }).sort((a, b) => a[0] - b[0])[0][1];

  function comprobar() {
    if (cuantas !== null) return corregir(acorde.tipo, acorde.voces.every((v) => elegidas.includes(v)));
    const suyas = acorde.tendenciales.map((t) => t.acorde * 4 + t.v);
    if (suyas.length !== elegidas.length || !suyas.every((n) => elegidas.includes(n))) return corregir(acorde.tipo, false);
    ofrecer(acorde.tendenciales.map((t) => [t.acorde, t.v]));
    pagina.querySelector("[data-respuesta]").focus({ preventScroll: true, focusVisible: false });
  }
  const responder = (marcada) => (marcada === acorde.tipo && marcada === "incompleto" ? pedirNota() : marcada === acorde.tipo && senalar.includes(marcada) && !buscaTendenciales() ? pedirVoces() : corregir(marcada));
  function corregir(marcada, senaladas = true) {
    const perdido = !senaladas && buscaTendenciales();        // no ha encontrado las tendenciales
    if (acorde.familia === "XS") acorde = enfocar(acorde, perdido ? "sin_resolver" : marcada);
    if (acorde.familia === "M") acorde = enfocarMelodia(acorde, marcada);
    const { bien, id, tipo, cuando } = practica.motor.responder(marcada, senaladas), suTitulo = TITULOS[tipo].toLowerCase(), enlace = esEnlace(acorde), ejercicio = practica.motor.respuestas.length;
    practica.ficha?.foto({ ejercicio, segundos: (performance.now() - practica.comienzo) / 1000, aciertos: Number(bien), total: 1, datos: { acorde: id, tipo, marcada, ...(senaladas ? {} : { senaladas }) } });
    datos.respuestas.push({ tipo, marcada, cuando, ...(senaladas ? {} : { senaladas }) });
    guardarEnElAparato();
    const titular = tipo === "fin_otra" ? `${bien ? "Eso es: no" : "No"} es conclusivo.` : acorde.familia === "MF" ? `${bien ? "Eso es:" : "No, es"} ${suTitulo}.` : perdido ? "Las notas tendenciales eran otras." : tipo === "correcto" && siBien() ? `${bien ? "Eso es" : "No"}: ${minuscula(siBien())}` : FAMILIAS[acorde.familia ?? "Y"][tipo].consejo && senaladas ? `${bien ? "Eso es" : "No"}: ${suTitulo}.` : tipo === "correcto" ? (bien ? "Eso es: no hay nada que corregir." : BIEN_ESCRITO[acorde.familia ?? "Y"]) : !senaladas ? (tipo === "incompleto" ? "Falta una, pero no es esa." : tipo === "alienigena" ? "Hay una, pero no es esa." : acorde.voces.length === 1 ? "Casi: no es esa voz." : acorde.familia === "XS" ? "Casi: no son esas dos voces." : "Casi: no es entre esas dos voces.") : bien ? `Eso es: ${suTitulo}.` : marcada === "correcto" ? `Sí hay un error: ${suTitulo}.` : `El error es otro: ${suTitulo}.`;
    const dibujo = dibujarCorregido(acorde);
    pagina.innerHTML = `<div class="pregunta">${cabeza(ejercicio, bien ? "herido" : "rie")}
      <div class="papel ${["tesitura", "distancia", "cruce_melodico"].includes(tipo) || esMelodia(acorde) || (enlace && /hilo|con-arreglo/.test(dibujo)) ? "ancho" : ""}">${dibujo}${OIR}</div>
      <div class="globo ${bien ? "bien" : "mal"}" role="status">
        <h3>${titular}</h3>
        <p>${tipo === "correcto" && marcada !== tipo ? (DESCARTAR[acorde.familia] ?? descartar)(acorde, marcada) : decir(acorde)}</p>
        <button type="button" class="principal" data-seguir>${practica.motor.terminada ? "Ver el resultado" : "Siguiente"}</button></div></div>`;
    corregida = conceptoDe(tipo === "correcto" ? marcada : tipo); ponerPista();
    pagina.querySelector("[data-seguir]").focus({ preventScroll: true });
    scrollTo(0, 0);
  }

  function terminar() {
    const { id, total, conceptos, familia, motor, ficha } = practica, r = motor.respuestas, n = mejorTramo(r.map((x) => x.bien), total), jefe = esJefe(id), f = grupoDe(id), suGrupo = GRUPOS[f], estaba = superada(id), faltaban = f ? cerrados(f).length : 0, habia = abiertos();
    ficha?.terminar({ valores: { aciertos: r.filter((x) => x.bien).length, total: r.length }, hechos: r.length });
    // Una marca de cuando se pedían quince no se compara con las de ahora; pero el candado que abrió sigue abierto.
    const antes = datos.marcas[id];
    if (id !== "repaso" && (!antes || (antes.total === total ? n >= antes.mejor : !estaba || n >= paraSuperar(total)))) datos.marcas[id] = { mejor: n, total };
    guardarEnElAparato();
    const bien = n >= paraSuperar(total), estreno = bien && !estaba && id !== "repaso", despierta = estreno && !jefe && !cerrados(f).length;
    const hay = abiertos(), nuevos = Object.keys(GRUPOS).filter((g) => hay[g] && !habia[g]), directasNuevas = estreno && !jefe && hay.directas && !habia.directas, sigue = nuevos.length > 0;
    const hecha = bien || id === "repaso";          // si no, lo que toca es descansar
    const flojas = [...new Set([...conceptos, ...motor.repasos])].filter((t) => memoria.toca(t, ahora()));
    const filas = Object.keys(TITULOS).map((t) => [t, r.filter((x) => x.tipo === t)]).filter(([, x]) => x.length), dicho = (t) => (t === "correcto" && siBien()?.replace(/\.$/, "")) || TITULOS[t];
    const texto = id === "repaso" ? (flojas.length ? "" : "Repaso hecho. Volverán a salirte más adelante, cada vez más espaciadas.")
      : jefe ? (bien ? `<b>Has vencido al ${suNombre(id)}.</b>${estreno && faltaban ? ` Se ${faltaban === 1 ? "ha abierto el candado que te faltaba" : `han abierto los ${faltaban} candados que te faltaban`}.` : ""}${estreno && sigue ? ` Se ha abierto lo siguiente: ${GRUPOS[nuevos[0]].titulo.toLowerCase()}.` : ""}` : `${motor.faltan === 1 ? "Le quedaba 1 vida" : `Le quedaban ${motor.faltan} vidas`}. Llevas ${r.length} preguntas: con la cabeza fresca caerá.`)
        : bien ? `<b class="superada">${estreno ? "Has abierto el candado." : "Candado abierto."}</b>${directasNuevas ? " Y se han abierto las quintas y octavas directas." : ""}` : `Lo mejor que has tenido han sido ${n} aciertos de ${total} seguidas, y hacen falta ${paraSuperar(total)}. Llevas ${r.length} preguntas: con la cabeza fresca saldrá mejor.`;
    pagina.innerHTML = `<div class="final">${jefe ? escena(bien ? "vencido" : "", f, true, { vida: motor.faltan, total: VIDA }) : id === "repaso" ? "" : `<img class="candado grande ${estreno ? "estreno" : ""}" src="${DIBUJOS}candado-${superada(id) ? "verde" : "amarillo"}.png" alt="">`}
      <h2 tabindex="-1">${!hecha ? "Descansa y vuelve luego" : r.length <= total ? `${n} aciertos de ${r.length}` : `${n} aciertos en las ${total} últimas`}</h2>
      ${texto && `<p>${texto}</p>`}${despierta ? `<p><b>Con este van los ${EN_LETRA[suGrupo.candados.length]}. Te espera ${PRACTICAS[suGrupo.jefe].titulo.replace("El ", "el ")}.</b></p>` : ""}
      <table><caption hidden>Aciertos por regla</caption>${filas.map(([t, x]) => `<tr><td>${dicho(t)}</td><td>${x.filter((y) => y.bien).length} de ${x.length}</td></tr>`).join("")}</table>
      ${flojas.length ? `<p>Conviene repasar: ${enLista(flojas.map((t) => CONCEPTOS[t].titulo.toLowerCase()))}. Te saldrán más.</p>` : ""}
      <div class="botones">${despierta ? `<a class="boton principal" href="#${suGrupo.jefe}">Ir a por él</a>` : ""}${jefe && estreno && sigue ? '<button type="button" class="principal" data-inicio>Ver el grupo nuevo</button>' : ""}${id !== "repaso" || flojas.length ? `<button type="button" class="${despierta || !hecha || (jefe && estreno && sigue) ? "" : "principal"}" data-empezar="${id}">Otra vuelta</button>` : ""}${jefe && estreno && sigue ? "" : `<button type="button" class="${hecha ? "" : "principal"}" ${conCamino ? "data-camino>Volver al camino" : "data-inicio>Volver a los candados"}</button>`}</div></div>`;
    practica = null;
    pagina.querySelector("h2").focus();
    tapar();
    if (puente) alCambiar(puente.estado);
  }

  const sonar = () => tocar(golpesDe(acorde)).catch(() => {});

  // Para el profesor, en #muestra: casos sacados al azar, con su respuesta, para revisarlos de un vistazo.
  function muestra() {
    const b = banco(), ocho = (sacar) => Array.from({ length: 8 }, sacar).filter(Boolean);
    const grupo = (titulo, casos) => `<h3>${titulo}</h3><div class="muestra">${casos.map((a) => `<figure>${dibujarCorregido(a)}<figcaption>${decir(a)}</figcaption></figure>`).join("")}</div>`;
    pagina.innerHTML = `<div class="entrada"><h2>Muestra para revisar</h2><p>Ocho casos al azar de cada clase, con la explicación que lee el estudiante.</p><p><button type="button" data-muestra>Sacar otros</button></p></div>
      ${Object.keys(FAMILIAS.Y).map((t) => grupo(`${TITULOS[t]} (${b[t].length} acordes posibles)`, ocho(() => b[t][Math.floor(Math.random() * b[t].length)]))).join("")}
      ${[...Object.keys(TIPOS_XS).slice(1).map((tipo) => [TITULOS[tipo], { tipo }]), ...Object.keys(REGLAS_XS).map((foco) => [`Sin error: ${REGLAS_XS[foco].titulo.toLowerCase()}`, { tipo: "correcto", foco }])]
        .map(([titulo, pedido]) => grupo(`XS. ${titulo}`, ocho(() => generarEnlaceXS(pedido)))).join("")}
      ${["final", "correcto"].map((tipo) => grupo(`M. El final${tipo === "final" ? ", en otra nota" : ", en la tónica o en su tercera"}`, ocho(() => delFinal(generarMelodia({ tipo, foco: "reposo" }))))).join("")}
      ${[...Object.keys(TIPOS_M).slice(1).map((tipo) => [TITULOS[tipo], { tipo }]), ...Object.keys(REGLAS_M).map((foco) => [`Sin error: ${REGLAS_M[foco].titulo.toLowerCase()}`, { tipo: "correcto", foco }])]
        .map(([titulo, pedido]) => grupo(`M. ${titulo}`, ocho(() => generarMelodia(pedido)))).join("")}
      ${Object.keys(TEXTURAS).map((textura) => [...Object.keys(FAMILIAS.XN).filter((t) => !(CONCEPTOS[conceptoDe(t)]?.texturas ?? [textura]).every((x) => x !== textura)).map((tipo) => ({ tipo })), ...Object.values(EXCEPCIONES).flat().map((excepcion) => ({ tipo: "correcto", excepcion }))]
        .map((pedido) => grupo(`Enlaces, ${textura}. ${TITULOS[pedido.tipo]}${pedido.excepcion ? `: excepción ${pedido.excepcion}` : ""}`, ocho(() => generarEnlace({ ...pedido, textura })))).join("")).join("")}`;
  }

  // En el cuadro de las reglas, las que se entienden mejor viéndolas llevan un ejemplo.
  const enDibujo = (t) => (["distancia", "cruce", "unisono"].includes(t) ? dibujarCorregido(reconstruir(EJEMPLOS[t])) : "");
  // Un caso de las XS o de la melodía: lo que está bien, mirando la regla de la que se habla.
  const deUnCaso = (c, id, debia, foco) => { const a = reconstruir(debia ? [id, debia] : id), e = a.tipo === "correcto" || c === "reposo" ? { ...a, foco: foco ?? c } : a; return id.startsWith("XS") ? dibujarEnlaceXS(e, { corregido: true, grados: c === "tendenciales" }) : dibujarMelodia(c === "reposo" ? delFinal(e) : e, { corregido: true }); };
  const conCasos = (c, textura) => `<div class="con-casos">${CONCEPTOS[c].casos.map(([dice, en, debia, foco]) => (dice ? `<p>${dice}</p>` : "") + (typeof en === "string" ? deUnCaso(c, en, debia, foco) : dibujarEnlace(reconstruir(`XN·${textura}·DoM·${en[textura]}`), { corregido: true }))).join("")}${CONCEPTOS[c].evitar ? `<p>${CONCEPTOS[c].motivo}</p>` + (c === "directas" ? comoSeEvitanDirectas : comoSeEvitan)(...CONCEPTOS[c].evitar[textura].map((x) => reconstruir(`XN·${textura}·DoM·${x}`))) : ""}</div>`;
  const reglaEnDibujo = (t, textura = "piano") => { if (t === "unisonos") return casosDelUnisono(); if (CONCEPTOS[t].casos) return conCasos(t, textura); const f = grupoDeRegla(t); return f === "Y" ? enDibujo(t) : f === "XN" ? dibujarEnlace(reconstruir(EJEMPLOS[`${t}-${CONCEPTOS[t].texturas?.[0] ?? "piano"}`]), { corregido: true }) : dibujarCorregido(ejemploDe(t)); };
  const TESITURAS = `<div class="memorizar"><p><strong>Para memorizarlas:</strong> apréndete la de la soprano y baja desde ella.</p>${parentesco()}</div>${LEYENDA}<div class="tesituras">${VOCES.map((voz, v) => `<figure><figcaption>${mayuscula(voz)}</figcaption>${dibujarTesitura(v)}</figure>`).join("")}</div>`;
  const trasElDibujo = (c) => [!c.evitar && c.motivo, c.tambien, ...conOjo(c), c.ademas].filter(Boolean).map((x) => `<p>${x}</p>`).join("");
  const enPista = (c, textura) => `<p>${CONCEPTOS[c].regla}</p>${CONCEPTOS[c].salvo ? `<p>${CONCEPTOS[c].salvo}</p>` : ""}${c === "tesitura" ? TESITURAS : reglaEnDibujo(c, textura)}${c === "cruce_melodico" ? comoSePercibe() : ""}${trasElDibujo(CONCEPTOS[c])}`;
  reglas.innerHTML = `<h2 id="titulo-reglas" tabindex="-1" autofocus>Las reglas</h2>
    ${Object.entries(GRUPOS).filter(([f]) => !enPreparacion.includes(f)).map(([f, { titulo }]) => `<h3>${titulo}</h3>${GRUPOS[f].nota ? `<p>${GRUPOS[f].nota}</p>` : ""}<ul>${TODOS.filter((t) => grupoDeRegla(t) === f).map((t) => { const c = CONCEPTOS[t]; return `<li><div><strong>${c.titulo}.</strong> <span class="norma">${c.regla}</span>${c.salvo ? `<br>${c.salvo}` : ""} <small>${c.codigo}</small></div>${reglaEnDibujo(t)}${c.ademas || (c.casos && c.motivo) ? `<div class="ademas">${trasElDibujo(c)}</div>` : ""}</li>`; }).join("")}</ul>`).join("")}
    <h3>La tesitura de cada voz</h3>${TESITURAS}
    <button type="button" class="principal" data-cerrar>Cerrar</button>`;

  // La explicación de una palabra sale debajo de su párrafo, sin tapar nada; otro toque la quita, y otra palabra la cambia.
  function significado(b) {
    const parrafo = b.closest(".porque, .norma, p"), abierta = b.getAttribute("aria-expanded") === "true";
    parrafo.querySelector(".significa")?.remove();
    for (const o of parrafo.querySelectorAll("[data-palabra]")) o.setAttribute("aria-expanded", String(o === b && !abierta));
    if (!abierta) parrafo.insertAdjacentHTML("beforeend", `<span class="significa" role="status">${PALABRAS[b.dataset.palabra]}</span>`);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (e.target.closest("[data-salir]") && /^#?(inicio)?$/.test(location.hash)) return e.preventDefault(), abrir();
    if (e.target.closest(".toque")) return tocarVoz(masCercana(e));
    if (!b) return e.target === reglas && reglas.close();
    if (b.id === "ver-reglas") reglas.showModal();
    else if (b.id === "ver-pista") { conPista = !conPista; ponerPista(); }
    else if ("cerrar" in b.dataset) reglas.close();
    else if (b.dataset.palabra) significado(b);
    else if (b.dataset.empezar) empezar(b.dataset.empezar, b);
    else if (b.dataset.respuesta) responder(b.dataset.respuesta);
    else if (b.dataset.falta) corregir("incompleto", notasQueFaltan(acorde.triada).some((n) => n.bien && n.nombre === b.dataset.falta));
    else if (b.dataset.tocar) tocarVoz(Number(b.dataset.tocar));
    else if ("comprobar" in b.dataset) comprobar();
    else if ("seguir" in b.dataset) practica.motor.terminada ? terminar() : preguntar();
    else if ("oir" in b.dataset) sonar();
    else if ("temas" in b.dataset) { sintaxis(true); pagina.querySelector(".fichas a").focus({ preventScroll: true }); }
    else if ("muestra" in b.dataset) muestra();
    else if ("camino" in b.dataset) location.href = CAMINO;
    else if ("inicio" in b.dataset) { if (/^#?(inicio)?$/.test(location.hash)) abrir(); else location.hash = "inicio"; }
  });

  document.addEventListener("keydown", (e) => {
    if (!e.target.matches?.(".toque") || ![" ", "Enter"].includes(e.key)) return;
    e.preventDefault();
    tocarVoz(Number(e.target.dataset.tocar));
  });

  function abrir() {
    const pedido = location.hash.slice(1), donde = fuera && ["", "inicio"].includes(pedido) ? "sintaxis" : pedido;
    practica = null; callar();
    encabezar(["lenguaje", "sintaxis"].includes(donde) ? donde : "inicio");
    tapar();
    if (donde === "muestra") muestra();
    else if (Object.hasOwn(PRACTICAS, donde)) fuera ? noEsParaTi() : presentar(donde);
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
