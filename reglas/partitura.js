// Dibuja un acorde en escritura para coro: dos pentagramas, dos voces en cada uno, con las plicas contrarias.
// El marco es siempre el mismo, para que la partitura no baile de una pregunta a otra. Un espacio mide 10.
import { enOctavas, nombrePaso, TEXTO_TESITURA, TRIADAS, VOCES, ZONAS } from "./acordes.js";

const DE_LA_VOZ = ["de la soprano", "de la contralto", "del tenor", "del bajo"];
const ANCHO = 266, ALTO = 324;
export const SOL = 105, FA = 245;        // SOL y FA: la línea de abajo de cada pentagrama
const X = 120;
export const CABEZA = 11.8, PLICA = 30;
export const G = { sol: "\ue050", fa: "\ue062", blanca: "\ue0a3", 1: "\ue262", "-1": "\ue260", 0: "\ue261" };
export const y = (v, paso) => (v < 2 ? SOL - (paso - 23) * 5 : FA - (paso - 11) * 5);   // 23 es mi3; 11, sol1
export const linea = (x1, y1, x2, y2, g, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${g}" ${extra}/>`;
export const signo = (x, yy, s) => `<text class="musica" x="${x}" y="${yy}">${s}</text>`;

// La armadura: dónde va cada alteración en clave de sol, en su orden, y qué notas (0 = do) la llevan. En clave de fa, dos pasos más abajo.
const SOSTENIDOS = [31, 28, 32, 29, 26, 30, 27], BEMOLES = [27, 30, 26, 29, 25, 28, 24];
export function armadura(tono) {
  const suyas = Object.fromEntries(tono.grados.slice(0, 7).filter((g) => g.alteracion).map((g) => [g.letra, g.alteracion]));
  return { suyas, pasos: (Object.values(suyas)[0] > 0 ? SOSTENIDOS : BEMOLES).filter((p) => p % 7 in suyas) };
}
export const dibujarArmadura = (tono, x, base = SOL) => { const { suyas, pasos } = armadura(tono); return pasos.map((p, i) => signo(x + i * 10, base - (p - (base === SOL ? 23 : 25)) * 5, G[suyas[p % 7]])).join(""); };
// ¿Lleva la nota su alteración delante? Solo si no es la que ya da la armadura.
export const conSuSigno = (tono, n) => n.alteracion !== (armadura(tono).suyas[n.paso % 7] ?? 0);

// Los dos pentagramas, con su corchete, sus claves y su armadura, hasta la barra que los cierra.
// El cifrado, debajo de cada acorde: el grado y, a su derecha, las cifras una sobre otra.
export function cifrado({ grado, cifra }, x, suelo = 316) {
  const xc = x + { I: 11, II: 20, III: 29, IV: 26, V: 17, VI: 26, VII: 35 }[grado], c = (t, yy) => `<text class="cifra" x="${xc}" y="${yy + suelo - 316}">${t}</text>`;
  const cifras = { "7+": c("7", 304) + c("+", 317), "65d": c("6", 304) + c("5", 319) + linea(xc - 2, suelo + 1, xc + 11, suelo - 6, 1.1), 64: c("6", 304) + c("4", 319) }[cifra] ?? (cifra && c(cifra, 306));
  return `<text class="grado" x="${x}" y="${suelo}">${grado}</text>${cifras}`;
}
// «la menor», «La mayor» (Diego, 28-XII-2026).
export const nombreTono = ({ id }) => { const { nombre } = TRIADAS.find((t) => t.id === id); return nombre.endsWith("menor") ? nombre[0].toLowerCase() + nombre.slice(1) : nombre; };

export function marco(fin, tono) {
  let s = "";
  for (const base of [SOL, FA]) for (let i = 0; i < 5; i++) s += linea(22, base - i * 10, fin, base - i * 10, 1);
  s += linea(22, SOL - 40, 22, FA, 1.6) + linea(fin, SOL - 40, fin, FA, 1.6);
  s += linea(14, SOL - 44, 14, FA + 4, 4.5) + `<path d="M12 ${SOL - 44}q8 -1 13 -7M12 ${FA + 4}q8 1 13 7" fill="none" stroke-width="2"/>`;
  return s + signo(29, SOL - 10, G.sol) + signo(29, FA - 30, G.fa) + dibujarArmadura(tono, 60) + dibujarArmadura(tono, 60, FA);
}
// El círculo que se pulsa para señalar una voz.
// `cual`: el número que se da al pulsarlo, si no basta con la voz. `donde`: en qué acorde está.
export const toque = (v, x, yy, cual = v, donde = "") => `<circle class="toque" data-tocar="${cual}" cx="${x + CABEZA / 2}" cy="${yy}" r="13" role="button" tabindex="0" aria-pressed="false" aria-label="${VOCES[v][0].toUpperCase() + VOCES[v].slice(1)}${donde}"/>`;

// Un acorde, dos voces en cada pentagrama. `clase`: el color de cada voz que lo lleve. Devuelve también dónde está cada cabeza.
export function acordeDeCoro(notas, x0, { tono, clase = {}, tocables = false }) {
  const cabezas = [];
  let s = "", toques = "";
  for (const [alta, baja] of [[0, 1], [2, 3]]) {
    const pa = notas[alta].paso, pb = notas[baja].paso;
    // Una segunda se separa hacia la derecha; dos voces cruzadas, hacia la izquierda, para que se lean las plicas.
    const x = { [alta]: x0, [baja]: pa - pb === 1 ? x0 + CABEZA : pa < pb ? x0 - CABEZA - 2 : x0 };
    const conSigno = [];
    for (const v of [alta, baja]) {
      const n = notas[v], yy = y(v, n.paso), base = v < 2 ? SOL : FA, arriba = v === alta;
      let t = "";
      for (let l = base + 10; l <= yy; l += 10) t += linea(x[v] - 4, l, x[v] + CABEZA + 4, l, 1.3);
      for (let l = base - 50; l >= yy; l -= 10) t += linea(x[v] - 4, l, x[v] + CABEZA + 4, l, 1.3);
      const xp = arriba ? x[v] + CABEZA - 0.6 : x[v] + 0.6;
      t += linea(xp, yy + (arriba ? -1.7 : 1.7), xp, yy + (arriba ? -PLICA : PLICA), 1.2) + signo(x[v], yy, G.blanca);
      if (conSuSigno(tono, n) && !(v === baja && pa === pb)) conSigno.push([v, yy, n.alteracion]);
      s += `<g class="${clase[v] ?? ""}" data-voz="${VOCES[v]}">${t}</g>`;
      cabezas[v] = { x: x[v], y: yy };
      if (tocables) toques += toque(v, x[v], yy);
    }
    const izquierda = Math.min(x[alta], x[baja]);
    conSigno.sort((p, q) => p[1] - q[1]).forEach(([v, yy, a], i) => {
      const cerca = i && yy - conSigno[0][1] < 28 ? 11 : 0;
      s += `<g class="${clase[v] ?? ""}">${signo(izquierda - 14 - cerca, yy, G[a])}</g>`;
    });
  }
  return { s, toques, cabezas };
}

// `marcar`: voces destacadas, en rojo si no se da otra `clase` (una, o una para cada voz). `nombres`: las voces que llevan al
// lado su nombre y su nota. `tocables`: cada nota lleva encima un círculo que se puede pulsar.
// `ancho`, `alto`, `debajo` y `encima` dejan sitio y dibujo para la tesitura.
export function dibujar(acorde, { marcar = [], nombres = [], clase = "marcada", ancho = ANCHO, alto = ALTO, debajo = "", encima = "", titulo = "Acorde a cuatro voces", tocables = false } = {}) {
  const color = Object.fromEntries(marcar.map((v) => [v, typeof clase === "string" ? clase : clase[v]]));
  const { s, toques, cabezas } = acordeDeCoro(acorde.notas, X, { tono: acorde.triada, clase: color, tocables });
  let hasta = -99, rotulos = "";
  for (const v of [...nombres].sort((p, q) => cabezas[p].y - cabezas[q].y || p - q)) {
    hasta = Math.max(cabezas[v].y + 4, hasta + 14);
    rotulos += `<text class="rotulo ${color[v] ?? ""}" x="176" y="${hasta}">${VOCES[v]} ${acorde.notas[v].nombre}</text>`;
  }
  // Estos acordes son siempre la tónica de la armadura, en estado fundamental: con su grado se sabe qué notas le tocan.
  const abajo = `<text class="tonalidad" x="13" y="316">${nombreTono(acorde.triada)}</text>${cifrado({ grado: "I", cifra: "" }, X - 1)}`;
  return `<svg class="partitura" viewBox="0 0 ${ancho} ${alto}" role="${tocables ? "group" : "img"}" aria-label="${titulo}. ${nombreTono(acorde.triada)}: I">${debajo}${marco(168, acorde.triada)}${s}${abajo}${rotulos}${encima}${toques}</svg>`;
}

// La tesitura de una voz, nota a nota, con sus tres zonas en color. Junto a la escala, una barra más gruesa cuanto más
// cómoda es la zona, para que no dependa solo del color. `barra`: su altura; `rotulos`: la de los nombres.
function escala(v, x0, separacion, barra, rotulos) {
  const { extremas: [grave, agudo], practicable, central } = ZONAS[v], base = v < 2 ? SOL : FA;
  const zona = (p) => (p >= central[0] && p <= central[1] ? "central" : p >= practicable[0] && p <= practicable[1] ? "practicable" : "extrema");
  const x = (p) => x0 + (p - grave) * separacion;
  let s = "";
  for (let p = grave; p <= agudo; p++) {
    const z = zona(p), grueso = { extrema: 3, practicable: 7, central: 15 }[z], yy = y(v, p);
    // Las líneas adicionales, del color de su nota y sin tocarse: así las cinco del pentagrama, en negro, no se pierden de vista (Diego).
    let suyas = "";
    for (let l = base + 10; l <= yy; l += 10) suyas += linea(x(p) - 0.5, l, x(p) + CABEZA + 0.5, l, 1.2);
    for (let l = base - 50; l >= yy; l -= 10) suyas += linea(x(p) - 0.5, l, x(p) + CABEZA + 0.5, l, 1.2);
    s += `<g class="${z}">${suyas}${signo(x(p), yy, "\ue0a4")}<rect x="${x(p) + (CABEZA - separacion) / 2}" y="${barra - grueso / 2}" width="${separacion}" height="${grueso}" fill="currentColor" stroke="none"/></g>`;
  }
  // El registro central mide justo una quinta, en las cuatro voces.
  s += `<text class="quinta" text-anchor="middle" x="${(x(central[0]) + x(central[1]) + CABEZA) / 2}" y="${barra + 3.8}">una quinta</text>`;
  for (const p of [grave, practicable[0], central[0], central[1], practicable[1], agudo])
    s += `<text class="rotulo ${zona(p)}" text-anchor="middle" x="${x(p) + CABEZA / 2}" y="${rotulos}">${nombrePaso(p)}</text>`;
  return s;
}

// Un acorde con una voz fuera de su tesitura: la escala de esa voz sigue en su mismo pentagrama, y una línea de puntos lleva hasta ella la
// altura de la nota que se ha salido. Todo se dice en la partitura (Diego, 31-XII-2026): qué nota es y para qué voz, de quién es la tesitura y
// qué quiere decir cada color. Las demás voces no llevan nombre: aquí estorban.
export function dibujarConTesitura(acorde) {
  const v = acorde.voces[0], n = acorde.notas[v], base = v < 2 ? SOL : FA, yy = y(v, n.paso), FIN = 376, INICIO = 183, sube = n.paso > ZONAS[v].extremas[1];
  let s = "";
  for (let i = 0; i < 5; i++) s += linea(168, base - i * 10, FIN, base - i * 10, 1);
  const dice = sube ? yy - 6 : Math.max(yy, base) + 14, barra = sube ? Math.max(base, y(v, ZONAS[v].extremas[0])) + 14 : dice + 16, titulo = barra + 38, colores = barra + 55;
  s += escala(v, INICIO, 14.4, barra, barra + 20);
  s += `<g class="fuera">${linea(X + CABEZA + 6, yy, FIN, yy, 1.4, 'stroke-dasharray="2 4"')}<text class="rotulo" x="${INICIO}" y="${dice}">${n.nombre}: muy ${sube ? "agudo" : "grave"} para ${v < 2 ? "la" : "el"} ${VOCES[v]}</text></g>`;
  s += `<text class="rotulo de-quien" x="${INICIO}" y="${titulo}">Tesitura ${DE_LA_VOZ[v]}</text>`;
  s += `<text class="colores" x="${INICIO}" y="${colores}"><tspan class="extrema">extremas</tspan><tspan class="practicable" dx="8">practicable</tspan><tspan class="central" dx="8">registro ducha</tspan></text>`;
  return dibujar(acorde, { marcar: [v], clase: "fuera", ancho: FIN + 4, alto: Math.max(ALTO, colores + 8), debajo: s, titulo: `Acorde a cuatro voces: ${n.nombre} es muy ${sube ? "agudo" : "grave"} para ${v < 2 ? "la" : "el"} ${VOCES[v]}, que canta de ${TEXTO_TESITURA[v].replace("–", " a ")}` });
}

// La tesitura de una voz sola, para el cuadro de las reglas.
export function dibujarTesitura(v) {
  const [grave, agudo] = ZONAS[v].extremas, base = v < 2 ? SOL : FA, ancho = 332;
  const arriba = Math.min(base - 58, y(v, agudo) - 14), barra = Math.max(base + 14, y(v, grave) + 16) + 6;
  let s = "";
  for (let i = 0; i < 5; i++) s += linea(4, base - i * 10, ancho - 4, base - i * 10, 1);
  s += v < 2 ? signo(10, SOL - 10, G.sol) : signo(10, FA - 30, G.fa);
  return `<svg class="partitura" viewBox="0 ${arriba} ${ancho} ${barra + 26 - arriba}" role="img" aria-label="Tesitura ${DE_LA_VOZ[v]}: ${TEXTO_TESITURA[v]}">${s}${escala(v, 50, 21, barra, barra + 20)}</svg>`;
}

// Para memorizarlas (Diego, 31-XII-2026): las cuatro tesituras salen de la de la soprano, una 5.ª o una 8.ª más abajo.
export function parentesco() {
  const caja = (v, x, yy) => `<rect class="voz" x="${x}" y="${yy}" width="104" height="46" rx="8"/><text class="nombre" text-anchor="middle" x="${x + 52}" y="${yy + 20}">${VOCES[v][0].toUpperCase() + VOCES[v].slice(1)}</text><text class="notas" text-anchor="middle" x="${x + 52}" y="${yy + 37}">${TEXTO_TESITURA[v]}</text>`;
  // Tenor y bajo van un poco más abajo que soprano y contralto, para que se vea que todas las flechas bajan (Diego).
  const punta = "l-7 -5m7 5l-7 5", baja = (x, yy, lado) => `<g class="quintas"><path d="M${x} ${yy}v44l-5 -7m5 7l5 -7" fill="none" stroke-width="2.2"/><text class="cuanto" text-anchor="${lado > 0 ? "start" : "end"}" x="${x + lado * 10}" y="${yy + 18}">5ª</text><text class="hacia" text-anchor="${lado > 0 ? "start" : "end"}" x="${x + lado * 10}" y="${yy + 33}">descendente</text></g>`;
  const cruza = (yy) => `<g class="octavas" transform="translate(112 ${yy}) rotate(19.5)"><path d="M0 0H101${punta}" fill="none" stroke-width="2.2"/><text class="cuanto" text-anchor="middle" x="49" y="-7">8ª</text><text class="hacia" text-anchor="middle" x="49" y="15">descendente</text></g>`;
  return `<svg class="partitura parentesco" viewBox="0 0 320 184" role="img" aria-label="La contralto está una quinta por debajo de la soprano, y el bajo, una quinta por debajo del tenor. El tenor está una octava por debajo de la soprano, y el bajo, una octava por debajo de la contralto.">${caja(0, 4, 3)}${caja(2, 212, 37)}${caja(1, 4, 100)}${caja(3, 212, 134)}${baja(40, 52, 1)}${baja(280, 86, -1)}${cruza(26)}${cruza(123)}</svg>`;
}

// Dos voces demasiado lejos: a la derecha, las cuatro voces por su nombre y, entre una y otra, una flecha con su intervalo: en rojo el
// que se pasa de la octava, dicho como suma (8ª+3ª, no 10ª), y en verde los demás (Diego, 31-XII-2026). Con las voces muy juntas los
// nombres se apartan para que quepan las flechas; una línea de puntos une cada uno con su nota.
export function dibujarConDistancia(acorde) {
  const [mal] = acorde.voces, alto = acorde.notas.map((n, v) => y(v, n.paso)), sitio = [...alto], hueco = (v) => (v === mal ? 52 : 40);
  for (let k = 0; k < 200; k++) for (let v = 0; v < 3; v++) { const falta = hueco(v) - (sitio[v + 1] - sitio[v]); if (falta > 0) { sitio[v] -= falta / 2; sitio[v + 1] += falta / 2; } }
  let s = "";
  for (let v = 0; v < 4; v++) s += `<g class="hilo">${linea(X + CABEZA + 5, alto[v], 184, sitio[v], 1, 'stroke-dasharray="1.5 3"')}</g><text class="rotulo ${acorde.voces.includes(v) ? "marcada" : ""}" x="188" y="${sitio[v] + 4}">${VOCES[v]} <tspan class="su-nota">${acorde.notas[v].nombre}</tspan></text>`;
  for (let v = 0; v < 3; v++) {
    const de = sitio[v] + 9, a = sitio[v + 1] - 9, medio = (de + a) / 2, x = 200, cuanto = enOctavas(acorde, v), grueso = v === mal ? 2.4 : 1.6;
    const punta = (yy, d) => `M${x - 4.2} ${yy + d}L${x} ${yy}L${x + 4.2} ${yy + d}`;
    s += `<g class="${v === mal ? "marcada" : "practicable"}">${linea(x, de, x, a, grueso)}<path d="${punta(de, 7)}${punta(a, -7)}" fill="none" stroke-width="${grueso}"/>${v === mal
      ? `<text class="intervalo" x="210" y="${medio - 4}">Más de una octava</text><text class="intervalo" x="210" y="${medio + 13}">(${cuanto}) 💥</text>` : `<text class="intervalo" x="210" y="${medio + 5}">${cuanto}</text>`}</g>`;
  }
  return dibujar(acorde, { marcar: acorde.voces, ancho: 338, encima: s, titulo: `Acorde a cuatro voces: entre ${VOCES[mal]} y ${VOCES[mal + 1]} hay más de una octava, ${enOctavas(acorde, mal)}` });
}

// Dos voces cruzadas: sus nombres, a la derecha, en el orden en que deberían estar, y una línea de cada nombre a su nota.
// Como las notas están al revés, las líneas se cruzan. Contralto y tenor van en pentagramas distintos y ahí el cruce no
// se ve: la nota del tenor se repite, en color, a su altura en el pentagrama de arriba.
export function dibujarConCruce(acorde) {
  const [v, w] = acorde.voces, separadas = v === 1, alta = y(v, acorde.notas[v].paso), baja = y(v, acorde.notas[w].paso), medio = (alta + baja) / 2;
  const xAlta = X + CABEZA + 3, eco = X + CABEZA + 9, xBaja = separadas ? eco + CABEZA + 3 : X + 1;
  const hilo = (voz, x, yy, fin) => `<path d="M${x} ${yy}C${(x + 192) / 2} ${yy} ${(x + 192) / 2} ${fin} 192 ${fin}" fill="none" stroke-width="2"/><text class="rotulo" x="197" y="${fin + 4}">${VOCES[voz]}</text>`;
  let copia = "";
  if (separadas) {
    const real = y(w, acorde.notas[w].paso);
    for (let l = SOL + 10; l <= baja; l += 10) copia += linea(eco - 4, l, eco + CABEZA + 4, l, 1.3);
    copia += signo(eco, baja, G.blanca) + `<path d="M${X + CABEZA + 4} ${real}Q${eco + CABEZA / 2} ${real - 4} ${eco + CABEZA / 2} ${baja + 9}" fill="none" stroke-width="1.6" stroke-dasharray="2 4"/>`;
  }
  const encima = `<g class="marcada">${hilo(v, xAlta, alta, medio - 22)}</g><g class="fuera">${copia}${hilo(w, xBaja, baja, medio + 22)}</g>`;
  return dibujar(acorde, { marcar: [v, w], clase: { [v]: "marcada", [w]: "fuera" }, encima, titulo: `Acorde a cuatro voces: ${VOCES[v]} y ${VOCES[w]} están cruzadas` });
}

// Las mismas dos notas, contralto re3 y tenor fa3, en las once líneas y en la partitura (Diego, 31-XII-2026): ahí el tenor parece el más grave.
export function onceLineas() {
  const pauta = (x, abajo) => [0, 1, 2, 3, 4].map((i) => linea(x, abajo - i * 10, x + 98, abajo - i * 10, 1)).join("");
  const nota = (clase, voz, x, yy, xr, yr, lineas = []) => `<g class="${clase}">${lineas.map((l) => linea(x - 4, l, x + CABEZA + 4, l, 1.3)).join("")}${signo(x, yy, "\ue0a4")}<text class="rotulo" x="${xr}" y="${yr}">${voz}</text></g>`;
  const dice = (x, yy, clase, t) => `<text class="${clase}" x="${x}" y="${yy}">${t}</text>`;
  return `<svg class="partitura once-lineas" viewBox="0 0 328 230" role="img" aria-label="La contralto canta re3 y el tenor, fa3. En el pentagrama de once líneas se ve que el tenor está más agudo. En la partitura, escrito en el pentagrama de abajo con líneas adicionales, parece más grave.">
    ${dice(4, 14, "cabecera", "Once líneas")}${pauta(4, 108)}${pauta(4, 168)}<g class="central">${linea(4, 118, 102, 118, 1.8, 'stroke-dasharray="5 3"')}<text class="rotulo" x="106" y="131">do3</text></g>
    ${signo(8, 98, G.sol)}${signo(8, 138, G.fa)}${nota("fuera", "tenor", 52, 103, 106, 100)}${nota("marcada", "contralto", 72, 113, 106, 115.5)}
    ${dice(172, 14, "cabecera", "En la partitura")}${pauta(172, 78)}${pauta(172, 198)}${signo(176, 68, G.sol)}${signo(176, 168, G.fa)}
    ${nota("marcada", "contralto", 230, 83, 274, 91)}${nota("fuera", "tenor", 230, 133, 274, 137, [138, 148])}
    ${dice(4, 224, "leyenda-va", "El tenor está más agudo")}${dice(172, 224, "leyenda-va", "El tenor parece más grave")}</svg>`;
}
