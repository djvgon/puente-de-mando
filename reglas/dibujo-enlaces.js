// Dibuja dos acordes enlazados, uno en cada compás: en escritura para coro (dos voces por pentagrama) o de piano (tres arriba
// y una abajo). Comparte medidas y signos con partitura.js.
import { VOCES } from "./acordes.js";
import { bajoComun, cifrar } from "./enlaces-xs.js";
import { acordeDeCoro, CABEZA, cifrado, conSuSigno, FA, G, linea, marco, nombreTono, PLICA, signo, SOL, toque, y } from "./partitura.js";
export { cifrado };

const X = [108, 206, 305], BARRA = 166, FIN = 266, FIN_3 = 366;

// Tres notas con una sola plica arriba, y una abajo. En una segunda, una de las dos cabezas pasa al otro lado de la plica.
function acordeDePiano(notas, x0, { tono, clase = {}, tocables = false }) {
  const cabezas = [];
  let s = "", toques = "";
  for (const voces of [[0, 1, 2], [3]]) {
    const base = voces[0] < 3 ? SOL : FA, pasos = voces.map((v) => notas[v].paso), alto = Math.max(...pasos), bajo = Math.min(...pasos), medio = base === SOL ? 27 : 15;
    const sube = medio - bajo > alto - medio, orden = sube ? [...voces].reverse() : voces, altura = (v) => (base - (notas[v].paso - (base === SOL ? 23 : 11)) * 5);
    let previa = null, apartada = false;
    for (const v of orden) {
      apartada = previa !== null && Math.abs(notas[v].paso - previa) === 1 && !apartada;
      previa = notas[v].paso;
      cabezas[v] = { x: x0 + (apartada ? (sube ? 1 : -1) * (CABEZA - 1.2) : 0), y: altura(v) };
    }
    const xp = sube ? x0 + CABEZA - 0.6 : x0 + 0.6, ys = voces.map((v) => cabezas[v].y);
    s += linea(xp, sube ? Math.max(...ys) - 1.7 : Math.min(...ys) + 1.7, xp, sube ? Math.min(...ys) - PLICA : Math.max(...ys) + PLICA, 1.2);
    // Las alteraciones, de arriba abajo: si dos quedan muy cerca, la segunda se aparta a la izquierda.
    const izquierda = Math.min(...voces.map((v) => cabezas[v].x)), puestas = [];
    for (const v of voces) {
      const { x, y: yy } = cabezas[v];
      let t = "";
      for (let l = base + 10; l <= yy; l += 10) t += linea(x - 4, l, x + CABEZA + 4, l, 1.3);
      for (let l = base - 50; l >= yy; l -= 10) t += linea(x - 4, l, x + CABEZA + 4, l, 1.3);
      t += signo(x, yy, G.blanca);
      if (conSuSigno(tono, notas[v])) {
        const columna = [0, 1, 2].find((c) => !puestas.some((p) => p.c === c && yy - p.y < 28));
        puestas.push({ c: columna, y: yy });
        t += signo(izquierda - 14 - columna * 11, yy, G[notas[v].alteracion]);
      }
      s += `<g class="${clase[v] ?? ""}" data-voz="${VOCES[v]}">${t}</g>`;
      if (tocables) toques += toque(v, x, yy);
    }
  }
  return { s, toques, cabezas };
}

const DONDE = [", primer acorde", ", segundo acorde"];
export const flecha = (x1, y1, x2, y2, extra = "") => { const g = Math.atan2(y2 - y1, x2 - x1), pata = (d) => `${x2 - 8 * Math.cos(g + d)} ${y2 - 8 * Math.sin(g + d)}`; return linea(x1, y1, x2, y2, 2, extra) + `<path d="M${pata(-0.5)}L${x2} ${y2}L${pata(0.5)}" fill="none" stroke-width="2"/>`; };

// En todo fragmento, los acordes llevan su cifrado interválico (6, 6/4…), sin tonalidad ni grados: no hay cadencia que la establezca, y aquí serían ruido
// (Diego, 31-XII-2026). En estado fundamental, nada. Devuelve también cómo se leen. Las XS sí llevan tonalidad y grados: van de la sensible y la dominante.
function cifras(e) {
  const c = e.acordes.map((x) => cifrar(e.tono, x).cifra), una = (t, i, yy) => `<text class="cifra suelta" text-anchor="middle" x="${X[i] + CABEZA / 2}" y="${yy}">${t}</text>`;
  // Las de la dominante, como en Armonizar: el 7 con el + debajo, y el 6/5 con el 5 tachado.
  const especial = (t, i, yy) => (t === "7+" ? una("7", i, yy) + una("+", i, yy + 15) : t === "65d" ? una("6", i, yy) + una("5", i, yy + 16) + linea(X[i] - 2, yy + 14, X[i] + CABEZA + 2, yy + 6, 1.1) : null);
  // Pegadas al bajo, y los dos acordes a la misma altura: que se vea a qué acorde cifran (Diego).
  const suelo = Math.max(FA, ...e.acordes.map((x) => y(3, x[3].paso) + (e.textura === "piano" && x[3].paso < 15 ? 5 : PLICA))) + 19;
  return { s: c.map((t, i) => (t === "64" ? una("6", i, suelo) + una("4", i, suelo + 16) : t ? especial(t, i, suelo) ?? una(t, i, suelo) : "")).join(""), dice: `cifrados: ${c.map((t) => ({ "": "estado fundamental", 64: "6/4" }[t] ?? t)).join(", ")}` };
}

// La tonalidad va debajo de la clave de fa, delante de los acordes cifrados, y nunca encima del pentagrama (Diego).
// Un enlace de las XS. Sin corregir, solo las notas, la tonalidad y el cifrado (lo pidió Diego para ver mejor la dominante). Corregido: en rojo, la voz que falla y adónde va, y en verde,
// adónde debía ir; si está bien, en verde, las voces en las que se ve la regla. `marcadas`: notas ya señaladas ([acorde, voz]).
// `grados`: la tonalidad y los grados, solo donde hacen falta, con las notas tendenciales (Diego, 31-XII-2026); si no, solo las cifras. Lo decide el cuestionario
// entero (`e.grados`), para que verlos en una pregunta no diga cuál es. Corregido, lo que hace cada voz se lee a la derecha, dentro de la partitura.
export function dibujarEnlaceXS(e, { corregido = false, grados = e.grados ?? (e.foco === "tendenciales" || ["sin_resolver", "duplicada"].includes(e.tipo)), tocables = false, marcadas = [], titulo = "Dos acordes enlazados" } = {}) {
  const consejo = ["comun_perdida", "salto"].includes(e.tipo), color = e.tipo === "correcto" ? "practicable" : consejo ? "fuera" : "marcada", clase = [{}, {}], flechas = [];
  for (const [i, v] of marcadas) clase[i][v] = "fuera";
  if (corregido) {
    const voces = e.tipo !== "correcto" ? e.voces : { comunes: bajoComun(e) ? [...e.mantienen, 3] : e.mantienen, cercanas: [0, 1, 2], bajo: [3], tendenciales: e.tendenciales.map((t) => t.v) }[e.foco] ?? [];
    const soloSegundo = e.tipo === "duplicada" || (e.foco === "tendenciales" && e.tipo === "correcto" && e.tendenciales[0]?.acorde === 1);
    for (const v of voces) { clase[1][v] = color; if (!soloSegundo) { clase[0][v] = color; flechas.push([v, v]); } }
    // Si había dos notas comunes y una sí se queda, se ve también, en verde: la pregunta es por todas (Diego, 31-XII-2026).
    if (e.tipo === "comun_perdida") for (const v of e.mantienen) { clase[0][v] = clase[1][v] = "practicable"; }
    // Resolución indirecta: una flecha de puntos, de la sensible a la nota de la otra voz que la resuelve.
    if (e.foco === "tendenciales" && e.tipo === "correcto") for (const { v, en } of e.indirectas) { delete clase[1][v]; clase[1][en] = color; flechas.splice(flechas.findIndex((f) => f[0] === v), 1, [v, en]); }
  }
  const porNotas = tocables === "notas", arreglado = corregido ? e.debia?.acorde : null, todos = arreglado ? [...e.acordes, arreglado] : e.acordes, fin = arreglado ? FIN_3 : FIN;
  const [a, b] = e.acordes.map((notas, i) => (e.textura === "piano" ? acordeDePiano : acordeDeCoro)(notas, X[i], { tono: e.tono, clase: clase[i], tocables: tocables && !porNotas }));
  let s = "", toques = a.toques + b.toques;
  if (porNotas) toques = [a, b].map(({ cabezas }, i) => cabezas.map((c, v) => toque(v, c.x, c.y, i * 4 + v, DONDE[i])).join("")).join("");
  for (const [v, w] of flechas) {
    const de = a.cabezas[v], hasta = b.cabezas[w], x1 = de.x + CABEZA + 3, x2 = hasta.x - (conSuSigno(e.tono, e.acordes[1][w]) ? 18 : 4), quieta = de.y === hasta.y;
    s += quieta ? linea(x1, de.y, x2, hasta.y, 2.4) : flecha(x1, de.y, x2, de.y + ((hasta.y - de.y) * (x2 - x1)) / (hasta.x - x1), v === w ? "" : 'stroke-dasharray="5 4"');
  }
  s = `<g class="${color}">${s}</g>`;
  if (corregido && e.tipo === "comun_perdida") s += `<g class="practicable">${e.mantienen.map((v) => linea(a.cabezas[v].x + CABEZA + 3, a.cabezas[v].y, b.cabezas[v].x - 4, b.cabezas[v].y, 2.4)).join("")}</g>`;
  const dicen = [], de = (v) => Math.abs(e.acordes[1][v].paso - e.acordes[0][v].paso) + 1, mueve = (v) => { const p = e.acordes[1][v].paso - e.acordes[0][v].paso; return p ? `${p > 0 ? "sube" : "baja"} una ${de(v)}ª` : "se queda"; }, EL = { sensible: "sensible", septima: "séptima" };
  const decir = (clase, texto, v, x = b.cabezas[v].x + CABEZA + 4) => dicen.push({ clase, texto, y: b.cabezas[v].y, x });
  if (corregido && e.tipo === "correcto") {
    if (e.foco === "comunes") { for (const v of e.mantienen) decir(color, "se queda", v); if (bajoComun(e)) decir(color, bajoComun(e) === "quieto" ? "se queda" : `${e.acordes[1][3].sinOctava}, en otra octava`, 3); }
    if (e.foco === "cercanas") for (const v of [0, 1, 2]) decir(color, mueve(v), v);
    if (e.foco === "bajo") decir(color, mueve(3), 3);
    if (e.foco === "tendenciales") for (const { que, acorde, v } of e.tendenciales) { const otra = e.indirectas.find((x) => x.v === v); decir(color, acorde ? EL[que] : otra ? "la sensible resuelve aquí" : `${EL[que]}: ${mueve(v).replace(" una 2ª", "")}`, otra ? otra.en : v); }
  } else if (corregido) {
    if (e.tipo === "duplicada") for (const v of e.voces) decir(color, EL[e.que], v);
    else if (!arreglado) { const v = e.voces[0]; if (e.tipo === "comun_perdida") for (const w of e.mantienen) decir("practicable", "se queda", w); decir(color, e.tipo === "sin_resolver" ? `${EL[e.que]}: ${mueve(v)}` : mueve(v), v); }
  }
  // Lo que se podía haber escrito, en un compás más: el acorde entero, no solo esa nota (Diego, 31-XII-2026). Lo que hizo la voz y lo que debía hacer, encima de cada uno.
  if (arreglado) {
    const { v, nota: n } = e.debia, c = (e.textura === "piano" ? acordeDePiano : acordeDeCoro)(arreglado, X[2], { tono: e.tono, clase: { [v]: "practicable" } }), encima = (clase, i, t) => `<g class="${clase}"><text class="rotulo de-voz" text-anchor="middle" x="${X[i] + CABEZA / 2 + (i > 1 ? 6 : 0)}" y="14">${t}</text></g>`;
    s += linea(FIN + 4, SOL - 40, FIN + 4, FA, 1.2) + c.s + encima(color, 1, mueve(v)) + encima("practicable", 2, e.tipo === "comun_perdida" ? "podía quedarse" : e.tipo === "salto" ? "más cerca" : `debía ir a ${n.sinOctava}`);
  } else if (corregido && e.debia) {
    const { v, nota: n } = e.debia, suelta = conSuSigno(e.tono, n), base = v < (e.textura === "piano" ? 3 : 2) ? SOL : FA, yy = base - (n.paso - (base === SOL ? 23 : 11)) * 5, x = Math.max(...b.cabezas.map((c) => c.x)) + CABEZA + (suelta ? 21 : 9);
    let t = signo(x, yy, G.blanca) + (suelta ? signo(x - 12, yy, G[n.alteracion]) : "");
    for (let l = base + 10; l <= yy; l += 10) t += linea(x - 3, l, x + CABEZA + 3, l, 1.3);
    for (let l = base - 50; l >= yy; l -= 10) t += linea(x - 3, l, x + CABEZA + 3, l, 1.3);
    s += `<g class="practicable">${t}</g>`;
    dicen.push({ clase: "practicable", texto: e.tipo === "comun_perdida" ? "podía quedarse" : e.tipo === "salto" ? "más cerca" : `debía ir a ${n.sinOctava}`, y: yy, x: x + CABEZA + 4 });
  }
  // Los rótulos, a la derecha, en el orden en que están las notas y sin pisarse.
  dicen.sort((p, q) => p.y - q.y);
  dicen.forEach((d, i) => { d.a = Math.max(d.y, i ? dicen[i - 1].a + 16 : 0); });
  s += dicen.map((d) => `<g class="${d.clase}"><g class="hilo">${d.x < FIN + 6 ? linea(d.x, d.y, FIN + 8, d.a, 1, 'stroke-dasharray="1.5 3"') : ""}</g><text class="rotulo de-voz" x="${FIN + 12}" y="${d.a + 4.5}">${d.texto}</text></g>`).join("");
  const suyas = todos.map((x) => cifrar(e.tono, x)), nombre = nombreTono(e.tono), sueltas = cifras({ ...e, acordes: todos }), abajo = grados ? `<text class="tonalidad" x="13" y="316">${nombre}</text>${suyas.map((x, i) => cifrado(x, X[i] - 1)).join("")}` : sueltas.s;
  const dice = !grados ? sueltas.dice : `en ${nombre}: ${suyas.map((x) => `${x.grado} ${{ "7+": "7", "65d": "6/5", 64: "6/4" }[x.cifra] ?? x.cifra}`.trim()).join(", ")}`;
  return `<svg class="partitura${grados ? "" : " con-cifras"}${arreglado ? " con-arreglo" : ""}" viewBox="0 0 ${arreglado ? FIN_3 + 18 : dicen.length ? Math.max(372, Math.round(284 + 7.3 * Math.max(...dicen.map((d) => d.texto.length)))) : 284} 324" role="${tocables ? "group" : "img"}" aria-label="${titulo}, ${dice}${arreglado ? "; el tercero es como podía ser el segundo" : ""}">${marco(fin, e.tono)}${arreglado ? linea(FIN, SOL - 40, FIN, FA, 1.2) : ""}${linea(BARRA, SOL - 40, BARRA, FA, 1.2)}${a.s}${b.s}${s}${abajo}${toques}</svg>`;
}

// Una flecha de una cabeza a otra; `antes` y `despues`, lo que se aparta de cada una.
function flechaDe(de, hasta, antes, despues = 3) {
  const x1 = de.x + CABEZA + despues, x2 = hasta.x - antes, y2 = de.y + ((hasta.y - de.y) * (x2 - x1)) / (hasta.x - x1), giro = Math.atan2(y2 - de.y, x2 - x1);
  return linea(x1, de.y, x2, y2, 2) + `<path d="M${x2 - 8 * Math.cos(giro - 0.5)} ${y2 - 8 * Math.sin(giro - 0.5)}L${x2} ${y2}L${x2 - 8 * Math.cos(giro + 0.5)} ${y2 - 8 * Math.sin(giro + 0.5)}" fill="none" stroke-width="2"/>`;
}

// Un cruzamiento melódico: en rojo, la voz que pasa, de una nota a otra; en morado, la nota que tenía su vecina, repetida junto a la nueva y a su
// misma altura, para que se vea cuál queda por encima. Si la vecina está en el otro pentagrama, se repite en el de la voz que pasa.
function dibujarCruceMelodico(e, titulo) {
  const { pasa } = e, vecina = e.voces.find((v) => v !== pasa), sube = vecina < pasa, suya = e.acordes[0][vecina], nueva = e.acordes[1][pasa], base = pasa < 2 ? SOL : FA;
  const [a, b] = e.acordes.map((notas, i) => acordeDeCoro(notas, X[i], { tono: e.tono, clase: { [pasa]: "marcada", ...(i ? {} : { [vecina]: "fuera" }) } }));
  const alto = y(pasa, suya.paso), eco = 172, de = a.cabezas[vecina], sale = a.cabezas[pasa], llega = b.cabezas[pasa], x0 = de.x + CABEZA + 3;
  let copia = signo(eco, alto, "\ue0a4");
  for (let l = base + 10; l <= alto; l += 10) copia += linea(eco - 4, l, eco + CABEZA + 4, l, 1.3);
  for (let l = base - 50; l >= alto; l -= 10) copia += linea(eco - 4, l, eco + CABEZA + 4, l, 1.3);
  copia += `<path d="M${x0} ${de.y}C${(x0 + eco) / 2} ${de.y} ${(x0 + eco) / 2} ${alto} ${eco - 3} ${alto}" fill="none" stroke-width="1.6" stroke-dasharray="2 4"/>`;
  // Los dos nombres, a la derecha, en el orden en que suenan.
  const medio = (alto + llega.y) / 2, rotulo = (clase, voz, n, yy, de_, x) => `<g class="${clase}"><g class="hilo">${linea(x, de_, FIN + 8, yy, 1, 'stroke-dasharray="1.5 3"')}</g><text class="rotulo" x="${FIN + 12}" y="${yy + 4}">${VOCES[voz]} <tspan class="su-nota">${n.nombre}</tspan></text></g>`;
  const arriba = medio - 10, abajo = medio + 10;
  const total = marco(FIN, e.tono) + linea(BARRA, SOL - 40, BARRA, FA, 1.2) + a.s + b.s + `<g class="marcada">${flechaDe(sale, llega, conSuSigno(e.tono, nueva) ? 18 : 4)}</g><g class="fuera">${copia}</g>`
    + rotulo("marcada", pasa, nueva, sube ? arriba : abajo, llega.y, llega.x + CABEZA + 4) + rotulo("fuera", vecina, suya, sube ? abajo : arriba, alto, llega.x + CABEZA + 4);
  return `<svg class="partitura" viewBox="0 0 366 324" role="img" aria-label="${titulo}: ${VOCES[pasa]} pasa de la nota que tenía ${VOCES[vecina]}; ${cifras(e).dice}">${total}${cifras(e).s}</svg>`;
}

// Lo que suele oírse en un cruzamiento melódico, en tres voces y en clave de sol (Diego, 31-XII-2026): la nota más aguda parece una voz nueva, que
// estaba callada (en azul); la soprano parece seguir en la nota de la contralto, y la contralto, callarse. Es el del ejemplo de la pista (sol3-re4 y mi3-la3).
export function comoSePercibe() {
  const [x1, x2] = X, alto = (paso) => y(0, paso), plica = (x, yy, sube) => (sube ? linea(x + CABEZA - 0.6, yy - 1.7, x + CABEZA - 0.6, yy - PLICA, 1.2) : linea(x + 0.6, yy + 1.7, x + 0.6, yy + PLICA, 1.2));
  const nota = (x, paso, sube) => signo(x, alto(paso), G.blanca) + plica(x, alto(paso), sube), silencio = (x, yy) => `${linea(x - 4, yy, x + CABEZA + 4, yy, 1.2)}<rect x="${x}" y="${yy - 5}" width="${CABEZA}" height="5" fill="currentColor" stroke="none"/>`;
  const rotulo = (clase, yy, de, texto) => `<g class="${clase}"><g class="hilo">${linea(de, yy, FIN + 8, yy, 1, 'stroke-dasharray="1.5 3"')}</g><text class="rotulo" x="${FIN + 12}" y="${yy + 4}">${texto}</text></g>`;
  let s = linea(22, SOL - 40, 22, SOL, 1.6) + linea(BARRA, SOL - 40, BARRA, SOL, 1.2) + linea(FIN, SOL - 40, FIN, SOL, 1.6) + signo(29, SOL - 10, G.sol);
  for (let i = 0; i < 5; i++) s += linea(22, SOL - i * 10, FIN, SOL - i * 10, 1);
  s += `<g class="central">${silencio(x1, SOL - 50)}${nota(x2 + CABEZA + 3, 29, true)}</g><g class="fuera">${nota(x1, 25, true)}${nota(x2, 26, true)}${flecha(x1 + CABEZA + 4, alto(25), x2 - 5, alto(26))}</g><g class="marcada">${nota(x1, 23, false)}${silencio(x2, SOL + 10)}</g>`;
  s += rotulo("central", alto(29), x2 + 2 * CABEZA + 8, "¿voz nueva?") + rotulo("fuera", alto(26), x2 + CABEZA + 5, "¿soprano?") + rotulo("marcada", SOL + 8, x2 + CABEZA + 8, "¿se calla?");
  return `<p><b>Así suele percibirse:</b></p><svg class="partitura" viewBox="0 34 366 112" role="img" aria-label="Así suele percibirse: la soprano parece ir de sol3 a la3; el re4 parece una voz nueva, que antes callaba, y la voz del mi3 parece callarse">${s}</svg>`;
}

// Cómo se evitan las quintas y octavas seguidas, como un vídeo (guion de Diego, 31-XII-2026): en el primer acorde hay una octava y una quinta; primero se
// sigue la octava y luego la quinta, cada una bien, mal y arreglada, siempre desde el mismo acorde. Nada aparece de golpe: cada frase sale con su parte del
// dibujo. `--d` es el segundo en que empieza cada cosa. La octava, en morado, y la quinta, en azul, como en las tesituras; el resultado, en verde o en rojo.
// Las voces que se siguen son las que fallan en el enlace que está mal.
const LA_8A = { color: "fuera", nombre: "octava" }, LA_5A = { color: "central", nombre: "quinta", izquierda: true }, LA_VOZ = ["la soprano", "la contralto", "el tenor", "el bajo"], mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
function piezasDelVideo() {
  const cuanto = (x, [v, w]) => { const n = x[v].paso - x[w].paso; return `${n && n % 7 === 0 ? 8 : (n % 7) + 1}ª`; }, di = (n) => n.nombre.replace(/\d/g, "");
  const en = (d, que, dentro, mas = "") => `<g class="${que}" style="--d:${d}s${mas}">${dentro}</g>`, frases = (n, ...l) => `<b class='disco'>${n}</b> ${l.map(([d, t]) => `<span class="aparece" style="--d:${d}s">${t}</span>`).join(" ")}`;
  const raya = (d, m, dura = 0.7) => `<path class="traza" pathLength="1" style="--d:${d}s;--dura:${dura}s" d="${m}" fill="none" stroke-width="2"/>`;
  const acorde = (e, i, voces = [], color = "") => (e.textura === "piano" ? acordeDePiano : acordeDeCoro)(e.acordes[i], X[i], { tono: e.tono, clase: Object.fromEntries(voces.map((v) => [v, color])) });
  const corchete = ({ cabezas }, voces, texto, d, izquierda = false) => {
    const [y1, y2] = voces.map((v) => cabezas[v].y), x = izquierda ? Math.min(...cabezas.map((q) => q.x)) - 8 : Math.max(...cabezas.map((q) => q.x)) + CABEZA + 7, punta = izquierda ? x + 4 : x - 4;
    return raya(d, `M${punta} ${y1}H${x}V${y2}H${punta}`, 0.9) + en(d + 0.8, "salta", `<text class="rotulo intervalo late"${izquierda ? ' text-anchor="end"' : ""} x="${izquierda ? x - 4 : x + 4}" y="${(y1 + y2) / 2 + 5}">${texto}</text>`);
  };
  const parrafo = (d, clase, x, yy, ...l) => en(d, `aparece ${clase}`, l.map((t, k) => `<text class="rotulo en-el-dibujo" x="${x}" y="${yy + k * 15}">${t}</text>`).join(""));
  // El número, en un disco de color delante de su pregunta, en el mismo renglón; el del paso en el que se está, relleno (Diego).
  const pregunta = (i, n, texto, d) => { const x = [74, 172, 48][i]; return en(d ?? 0, d === null ? "" : "salta", `<g class="numero-paso${d === null ? "" : " va"}"><circle cx="${x}" cy="27" r="9.5"/><text text-anchor="middle" x="${x}" y="31.8">${n}</text></g><text class="pregunta-paso" x="${x + 14}" y="31.8">${texto}</text>`); };
  const flechas = (a, b, voces, d) => voces.map((v, k) => {
    const p = a.cabezas[v], q = b.cabezas[v], largo = Math.hypot(q.x - p.x, q.y - p.y), uy = (q.y - p.y) / largo, x1 = p.x + CABEZA + 5, y1 = p.y + uy * 5, x2 = q.x - 5, y2 = q.y - uy * 5, t = d + k * 1.1, g = Math.atan2(y2 - y1, x2 - x1), pata = (h) => `${x2 - 8 * Math.cos(h)} ${y2 - 8 * Math.sin(h)}`;
    return raya(t, `M${x1} ${y1}L${x2} ${y2}`, 0.9) + en(t + 0.8, "aparece", `<path d="M${pata(g - 0.5)}L${x2} ${y2}L${pata(g + 0.5)}" fill="none" stroke-width="2"/>`) + en(t, "viaja", signo(q.x, q.y, G.blanca), `;--dx:${p.x - q.x}px;--dy:${p.y - q.y}px`);
  }).join("");
  const escena = (e, dura, leyenda, dentro) => {
    const { s: abajo, dice } = cifras(e);
    return `<figure data-paso style="--escena:${dura}s"><figcaption>${leyenda}</figcaption><svg class="partitura" viewBox="0 14 284 272" role="img" aria-label="${dice}">${marco(FIN, e.tono)}${linea(BARRA, SOL - 40, BARRA, FA, 1.2)}${dentro}${abajo}</svg></figure>`;
  };
  const yaEsta = (que, e, a) => `<g class="${que.color} quieta">${corchete(a, que.voces, cuanto(e.acordes[0], que.voces), 0, que.izquierda)}</g>`;
  // Se siguen las dos voces: la nota viaja por su flecha, primero la de arriba y después la de abajo, y al llegar se mide.
  const seguir = (que, n, e, dura, leyenda, d = 0.8) => {
    const falla = e.tipo !== "correcto", color = falla ? "marcada" : "practicable", a = acorde(e, 0, que.voces, que.color), b = acorde(e, 1), llegan = d + 2.2;
    return escena(e, dura, leyenda, a.s + en(0.1, "aparece", en(llegan, "se-va-luego", `<g class="apagado">${b.s}</g>`)) + en(llegan, "aparece", acorde(e, 1, que.voces, color).s) + yaEsta(que, e, a) + `<g class="${que.color}">${en(llegan, "se-va-luego", flechas(a, b, que.voces, d))}</g><g class="${color} ">${en(llegan, "aparece", flechasQuietas(a, b, que.voces))}`
      + en(llegan + 1, falla ? "tiembla" : "", corchete(b, que.voces, `${cuanto(e.acordes[1], que.voces)} ${falla ? "✗" : "✓"}`, llegan + 0.2)) + "</g>" + pregunta(0, 1, "¿8ª o 5ª?", null) + pregunta(1, n, "¿Adónde van?", 0.1));
  };
  const flechasQuietas = (a, b, voces) => voces.map((v) => flechaDe(a.cabezas[v], b.cabezas[v], 5, 5)).join("");
  // Se arregla: una de las dos voces pasa de la nota mala a la buena.
  const arreglar = (que, n, mal, e, dura, leyenda, antes = true, tras = pregunta(0, 1, "¿8ª o 5ª?", null) + pregunta(1, n, "Otra nota", 0.1)) => {
    const v = que.voces[0], a = acorde(e, 0, que.voces, que.color), malo = acorde(mal, 1, que.voces, "marcada"), b = acorde(e, 1, que.voces, "practicable"), [p, q] = [malo, b].map((x) => x.cabezas[v]);
    return escena(e, dura, leyenda, a.s + en(2, "se-va", malo.s) + en(2, "aparece", b.s) + (antes ? yaEsta(que, e, a) : "") + en(0.3, "se-va", `<g class="marcada quieta">${corchete(malo, que.voces, `${cuanto(mal.acordes[1], que.voces)} ✗`, 0)}</g>`)
      + `<g class="practicable">${en(1.2, "viaja", signo(q.x, q.y, G.blanca), `;--dx:0px;--dy:${p.y - q.y}px`)}${flechas(a, b, que.voces, 2.3)}${corchete(b, que.voces, `${cuanto(e.acordes[1], que.voces)} ✓`, 4.3)}</g>` + tras);
  };
  // Lo que hace cada voz que cambia al arreglarlo, y qué forman ahora las dos.
  const cambia = (mal, e) => mayuscula([0, 1, 2].filter((v) => mal.acordes[1][v].midi !== e.acordes[1][v].midi).map((v) => { const p = e.acordes[1][v].midi - e.acordes[0][v].midi; return `${LA_VOZ[v]} ${p ? (p > 0 ? "sube al" : "baja al") : "se queda en el"} ${di(e.acordes[1][v])}`; }).join(" y ")) + ".";
  const sentidos = (e, { voces }) => voces.map((v) => Math.sign(e.acordes[1][v].midi - e.acordes[0][v].midi));
  const queda = (e, que) => { const [p, q] = sentidos(e, que), n = cuanto(e.acordes[1], que.voces); return `Ahora ${/[58]/.test(n) && p * q < 0 ? `van en sentido contrario a una ${n}` : `forman una ${n}`}: <b>está bien</b>.`; };
  return { cuanto, di, en, frases, acorde, corchete, parrafo, pregunta, flechas, escena, yaEsta, seguir, flechasQuietas, arreglar, cambia, sentidos, queda };
}
const video = (escenas) => `<p><b>¿Cómo se evitan al escribir a 4 voces?</b></p><pasos-de-partitura>${escenas.join("")}</pasos-de-partitura>`;
export function comoSeEvitan(octavaBien, octavaMal, octavaArreglada, quintaBien, quintaMal, quintaArreglada) {
  const { cuanto, di, en, frases, acorde, corchete, parrafo, pregunta, escena, seguir, arreglar, cambia, queda } = piezasDelVideo(), la8 = { ...LA_8A, voces: octavaMal.voces }, la5 = { ...LA_5A, voces: quintaMal.voces };
  // 1. El primer acorde: su octava, con los nombres de las notas, y su quinta. Lo que es normal se lee dentro del dibujo, en el compás que aún está vacío.
  const buscar = (e, dura) => {
    const a = acorde(e, 0), [o, q] = [la8, la5].map((x) => acorde(e, 0, x.voces, x.color)), medio = SOL + 15;
    const nombre = (v, k) => en(5 + k * 0.4, "salta", `<text class="rotulo intervalo${la8.voces.includes(v) ? " fuera" : ""}" text-anchor="end" x="${a.cabezas[v].x - 5}" y="${a.cabezas[v].y + 5}">${di(e.acordes[0][v])}</text>`);
    return escena(e, dura, frases(1, [0.2, "Mira si hay una octava o una quinta en el primer acorde."], [2.4, "Hay una octava"], [9.2, "y también una quinta."]),
      en(0.1, "aparece", a.s) + en(2.4, "aparece", en(9.2, "queda-gris", o.s)) + en(9.2, "aparece", q.s) + en(9, "se-va-luego", [3, 2, 1, 0].map(nombre).join(""))
      + `<g class="fuera">${corchete(a, la8.voces, "8ª", 2.6)}</g>` + parrafo(4.2, "fuera", 171, medio, "Es normal:", "tres sonidos", "para 4 voces.")
      + `<g class="central">${corchete(a, la5.voces, "5ª", 9.6, true)}</g>` + parrafo(11, "central", 171, medio + 50, "Es normal: los", "acordes suelen", "tener quinta.") + pregunta(0, 1, "¿8ª o 5ª?", 0.2));
  };
  const bien = (e, que) => `Aquí llegan a una ${cuanto(e.acordes[1], que.voces)}: <b>está bien</b>.`;
  return video([
    buscar(octavaBien, 15.5),
    ...[[la8, 2, octavaBien, octavaMal, octavaArreglada, "<b>Primero, la octava.</b>"], [la5, 3, quintaBien, quintaMal, quintaArreglada, "<b>Vamos con la quinta.</b>"]].flatMap(([que, n, b, m, a, dice]) => [
      seguir(que, n, b, 9, frases(n, [0.2, dice], [1, "Seguimos el movimiento de cada voz que la forma."], [4.6, bien(b, que)]), 1.6),
      seguir(que, n, m, 13, frases(n, [0.2, "Otro enlace desde el mismo acorde:"], [2.8, `aquí llegan a otra ${que.nombre}.`], [4.8, `<b>Son ${que.nombre}s seguidas:</b>`], [8.4, "lleva una de las dos a otra nota."])),
      arreglar(que, n, m, a, 8, frases(n, [0.2, cambia(m, a)], [4.4, queda(a, que)])),
    ]),
  ]);
}

// Lo mismo con las directas (Diego, 31-XII-2026), pero al revés: aquí la octava o la quinta está en el segundo acorde, y se mira cómo llegan a ella las dos
// voces. La octava, bien, mal, arreglada y admitida, porque la voz de arriba va por grado conjunto; y la quinta, bien, mal y arreglada.
export function comoSeEvitanDirectas(octavaBien, octavaMal, octavaArreglada, octavaAdmitida, quintaBien, quintaMal, quintaArreglada) {
  const { en, frases, acorde, corchete, pregunta, flechas, escena, flechasQuietas, arreglar, cambia, sentidos, queda } = piezasDelVideo(), la8 = { ...LA_8A, voces: octavaMal.voces }, la5 = { ...LA_5A, voces: quintaMal.voces };
  const hay = (que) => (que === la8 ? "8ª" : "5ª"), paso1 = (d) => pregunta(1, 1, "¿8ª o 5ª?", d), paso2 = (n, d, texto = "¿Cómo llegan?") => pregunta(2, n, texto, d);
  const van = (e, que) => { const [p, q] = sentidos(e, que), [v, w] = que.voces.map((x) => LA_VOZ[x]), va = (s) => (s > 0 ? "sube" : "baja"); return p === q ? `${v} y ${w} ${va(p)}n a la vez` : `${v} ${va(p)} y ${w} ${va(q)}`; };
  const buscar = (que, e, dura) => { const a = acorde(e, 0), b = acorde(e, 1), q = acorde(e, 1, que.voces, que.color); return escena(e, dura, frases(1, [0.2, "Mira si hay una octava o una quinta en el segundo acorde."], [3.2, `Aquí hay una ${que.nombre}.`]),
    `<g class="apagado">${a.s}</g>` + en(0.1, "aparece", b.s) + en(3.2, "aparece", q.s) + `<g class="${que.color}">${corchete(q, que.voces, hay(que), 3.4)}</g>` + paso1(0.2)); };
  // `marca`: cuándo se señala la octava o la quinta; si no se da, ya venía señalada. `d`: cuándo se empieza a seguir a las voces.
  const llegar = (que, n, e, dura, leyenda, d, marca = null) => {
    const falla = e.tipo !== "correcto", color = falla ? "marcada" : "practicable", a = acorde(e, 0), suyas = acorde(e, 0, que.voces, que.color), b = acorde(e, 1, que.voces, que.color), fin = d + 2.4;
    return escena(e, dura, leyenda, (marca === null ? b.s : en(0.1, "aparece", acorde(e, 1).s) + en(marca, "aparece", b.s)) + a.s + en(d, "aparece", suyas.s) + en(fin, "aparece", acorde(e, 1, que.voces, color).s)
      + en(fin, "se-va-luego", `<g class="${que.color}${marca === null ? " quieta" : ""}">${corchete(b, que.voces, hay(que), marca ?? 0)}</g>`) + `<g class="${que.color}">${en(fin, "se-va-luego", flechas(a, b, que.voces, d))}</g>`
      + `<g class="${color}">${en(fin, "aparece", flechasQuietas(a, b, que.voces))}${en(fin + 1, falla ? "tiembla" : "", corchete(b, que.voces, `${hay(que)} ${falla ? "✗" : "✓"}`, fin + 0.1))}</g>` + paso1(marca === null ? null : 0.1) + paso2(n, marca === null ? 0.1 : d - 0.4));
  };
  const mal = (que, n, e) => llegar(que, n, e, 14, frases(n, [0.2, "Otro enlace desde el mismo acorde:"], [2.6, `${van(e, que)}.`], [5.4, `<b>Es una ${que.nombre} directa:</b>`], [8.6, `lleva ${LA_VOZ[que.voces[0]]} a otra nota.`]), 2.8, 1);
  const arreglada = (que, n, m, e) => arreglar(que, n, m, e, 8, frases(n, [0.2, cambia(m, e)], [4.4, queda(e, que)]), false, paso1(null) + paso2(n, 0.1, "Otra nota"));
  const contrario = (e, que) => `${mayuscula(van(e, que))}, en sentido contrario: <b>está bien</b>.`;
  return video([
    buscar(la8, octavaBien, 7),
    llegar(la8, 2, octavaBien, 9.5, frases(2, [0.2, "Mira cómo llegan las dos voces que la forman."], [3.8, contrario(octavaBien, la8)]), 1.4),
    mal(la8, 2, octavaMal), arreglada(la8, 2, octavaMal, octavaArreglada),
    llegar(la8, 2, octavaAdmitida, 12, frases(2, [0.2, "<b>Excepción:</b>"], [2.6, `${van(octavaAdmitida, la8)},`], [5.2, `pero ${LA_VOZ[la8.voces[0]]} va por grado conjunto: <b>se admite</b>.`]), 2.8, 1),
    llegar(la5, 3, quintaBien, 11, frases(3, [0.2, "<b>Vamos con la quinta.</b>"], [2.6, `${mayuscula(van(quintaBien, la5))},`], [5.4, "en sentido contrario: <b>está bien</b>."]), 2.8, 1),
    mal(la5, 3, quintaMal), arreglada(la5, 3, quintaMal, quintaArreglada),
  ]);
}

// Los casos del unísono, cada uno con su guion y su dibujo (Diego, 31-XII-2026): soprano y contralto, siempre con el unísono en sol3.
const CASOS = [
  ["Para llegar al unísono", "practicable", [["<b>Por movimiento contrario:</b> una voz baja y la otra sube.", [27, 23], [25, 25]]]],
  ["Para salir del unísono", "practicable", [["<b>Por movimiento contrario:</b> una voz sube y la otra baja.", [25, 25], [27, 23]], ["<b>Por movimiento oblicuo:</b> una voz se mueve y la otra se queda.", [25, 25], [28, 25]]]],
  ["Lo que no hay que hacer", "marcada", [["<b>Llegar</b> bajando o subiendo las dos a la vez.", [29, 27], [25, 25]], ["<b>Salir</b> subiendo o bajando las dos a la vez.", [25, 25], [29, 27]]]],
];
export function casosDelUnisono() {
  const x = [76, 150], barra = 122, fin = 186, alto = (paso) => y(0, paso);
  const dibujo = (clase, dice, ...dos) => {
    let s = linea(22, SOL - 40, 22, SOL, 1.6) + linea(barra, SOL - 40, barra, SOL, 1.2) + linea(fin, SOL - 40, fin, SOL, 1.6) + signo(29, SOL - 10, G.sol), encima = "";
    for (let i = 0; i < 5; i++) s += linea(22, SOL - i * 10, fin, SOL - i * 10, 1);
    dos.forEach(([alta, baja], i) => {
      s += signo(x[i], alto(alta), G.blanca) + linea(x[i] + CABEZA - 0.6, alto(alta) - 1.7, x[i] + CABEZA - 0.6, alto(alta) - PLICA, 1.2) + (alta === baja ? "" : signo(x[i], alto(baja), G.blanca)) + linea(x[i] + 0.6, alto(baja) + 1.7, x[i] + 0.6, alto(baja) + PLICA, 1.2);
      if (alta === baja) encima += `<circle cx="${x[i] + CABEZA / 2}" cy="${alto(alta)}" r="10.5" fill="none" stroke-width="1.8"/>`;
    });
    const llega = dos[1][0] === dos[1][1];
    for (const v of [0, 1]) encima += flechaDe({ x: x[0], y: alto(dos[0][v]) }, { x: x[1], y: alto(dos[1][v]) }, llega ? 8 : 5, llega ? 3 : 6);
    return `<svg class="partitura" viewBox="8 40 190 94" role="img" aria-label="${dice.replace(/<[^>]+>/g, "")}">${s}<g class="${clase}">${encima}</g></svg>`;
  };
  return `<div class="casos">${CASOS.map(([titulo, clase, casos]) => `<h4>${titulo}</h4><ul>${casos.map(([dice, a, b]) => `<li><span>${dice}</span>${dibujo(clase, dice, a, b)}</li>`).join("")}</ul>`).join("")}
    <p class="porque"><b>¿Por qué?</b> Si las dos voces van a la vez en el mismo sentido, al llegar o al salir, se cruzan melódicamente.</p></div>`;
}

// `corregido`: une las dos voces culpables y dice qué intervalo forman. En verde, si parecía un error y se admite.
export function dibujarEnlace(e, { corregido = false, tocables = false, titulo = `Dos acordes enlazados, en ${e.textura === "piano" ? "escritura de piano" : "escritura para coro"}` } = {}) {
  if (corregido && e.tipo === "cruce_melodico") return dibujarCruceMelodico(e, titulo);
  const color = e.tipo === "correcto" ? "practicable" : "marcada", clase = corregido ? Object.fromEntries(e.voces.map((v) => [v, color])) : {};
  const [a, b] = e.acordes.map((notas, i) => (e.textura === "piano" ? acordeDePiano : acordeDeCoro)(notas, X[i], { tono: e.tono, clase, tocables }));
  let encima = "", ancho = 284;
  // El unísono, en un círculo, y una flecha para cada una de sus dos voces, hacia él o desde él.
  if (corregido && e.unisono) {
    const donde = (e.unisono.tipo === "unisono_llega" ? b : a).cabezas;
    for (const v of e.voces) encima += flechaDe(a.cabezas[v], b.cabezas[v], (conSuSigno(e.tono, e.acordes[1][v]) ? 18 : 6) + (donde === b.cabezas ? 3 : 0), donde === a.cabezas ? 5 : 3);
    for (const [x, yy] of new Map(e.voces.map((v) => [donde[v].y, [donde[v].x, donde[v].y]])).values()) encima += `<circle cx="${x + CABEZA / 2}" cy="${yy}" r="10.5" fill="none" stroke-width="1.8"/>`;
    encima = `<g class="${color}">${encima}</g>`;
  } else if (corregido && e.voces.length) {
    const directa = e.tipo.endsWith("directa") || (e.admitida && e.admitida.codigo !== "XN1e");
    const cual = e.admitida && e.tipo === "correcto" ? e.admitida.llega : e.tipo.startsWith("quinta") ? "5ª" : "8ª";
    for (const v of e.voces) {
      const de = a.cabezas[v], hasta = b.cabezas[v], x1 = de.x + CABEZA + 3, x2 = hasta.x - (conSuSigno(e.tono, e.acordes[1][v]) ? 18 : 4), y1 = de.y, y2 = y1 + ((hasta.y - y1) * (x2 - x1)) / (hasta.x - x1), giro = Math.atan2(y2 - y1, x2 - x1);
      encima += linea(x1, y1, x2, y2, 2, directa ? "" : 'stroke-dasharray="5 4"');
      if (directa) encima += `<path d="M${x2 - 8 * Math.cos(giro - 0.5)} ${y2 - 8 * Math.sin(giro - 0.5)}L${x2} ${y2}L${x2 - 8 * Math.cos(giro + 0.5)} ${y2 - 8 * Math.sin(giro + 0.5)}" fill="none" stroke-width="2"/>`;
    }
    [a, b].forEach(({ cabezas }, i) => {
      if (directa && !i) return;                       // en las directas, lo que cuenta es adónde llegan
      const [y1, y2] = e.voces.map((v) => cabezas[v].y), x = Math.max(...cabezas.map((c) => c.x)) + CABEZA + 7, nombre = i || !e.admitida || e.tipo !== "correcto" ? cual : "5ª";
      encima += `<path d="M${x - 4} ${y1}H${x}V${y2}H${x - 4}" fill="none" stroke-width="1.8"/><text class="rotulo intervalo" x="${x + 4}" y="${(y1 + y2) / 2 + 5}">${nombre}</text>`;
    });
    // Adónde va cada una de las dos voces, a la derecha, como en las demás correcciones.
    const aire = e.admitida?.codigo === "XN1e" ? 25 : 12;      // «5ª dis.» ocupa más
    const dicen = e.voces.map((v) => { const p = e.acordes[1][v].paso - e.acordes[0][v].paso; return { y: b.cabezas[v].y, x: b.cabezas[v].x + CABEZA + 4, texto: `${VOCES[v]} ${p > 0 ? "sube" : p ? "baja" : "se queda"}` }; }).sort((p, q) => p.y - q.y);
    dicen.forEach((d, i) => { d.a = Math.max(d.y, i ? dicen[i - 1].a + 16 : 0); });
    encima = `<g class="${color}">${encima}${dicen.map((d) => `<g class="hilo">${linea(d.x, d.y, FIN + aire - 4, d.a, 1, 'stroke-dasharray="1.5 3"')}</g><text class="rotulo de-voz" x="${FIN + aire}" y="${d.a + 4.5}">${d.texto}</text>`).join("")}</g>`;
    ancho = 382 + aire;
  }
  const total = marco(FIN, e.tono) + linea(BARRA, SOL - 40, BARRA, FA, 1.2) + a.s + b.s + encima + a.toques + b.toques;
  return `<svg class="partitura con-cifras" viewBox="0 0 ${ancho} 324" role="${tocables ? "group" : "img"}" aria-label="${titulo}, ${cifras(e).dice}">${total}${cifras(e).s}</svg>`;
}
