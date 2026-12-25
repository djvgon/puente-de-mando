// Dibuja un acorde en escritura para coro: dos pentagramas, dos voces en cada uno, con las plicas contrarias.
// El marco es siempre el mismo, para que la partitura no baile de una pregunta a otra. Un espacio mide 10.
import { nombrePaso, VOCES, ZONAS } from "./acordes.js";

const ANCHO = 266, ALTO = 304, SOL = 105, FA = 245;        // SOL y FA: la línea de abajo de cada pentagrama
const X = 120, CABEZA = 11.8, PLICA = 30;
const G = { sol: "\ue050", fa: "\ue062", blanca: "\ue0a3", 1: "\ue262", "-1": "\ue260" };
const y = (v, paso) => (v < 2 ? SOL - (paso - 23) * 5 : FA - (paso - 11) * 5);   // 23 es mi3; 11, sol1
const linea = (x1, y1, x2, y2, g, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${g}" ${extra}/>`;
const signo = (x, yy, s) => `<text class="musica" x="${x}" y="${yy}">${s}</text>`;

// `marcar`: voces en rojo. `nombres`: escribe al lado la voz y la nota.
export function dibujar(acorde, { marcar = [], nombres = false, titulo = "Acorde a cuatro voces" } = {}) {
  let s = "";
  for (const base of [SOL, FA]) for (let i = 0; i < 5; i++) s += linea(22, base - i * 10, 168, base - i * 10, 1);
  s += linea(22, SOL - 40, 22, FA, 1.6) + linea(168, SOL - 40, 168, FA, 1.6);
  s += linea(14, SOL - 44, 14, FA + 4, 4.5) + `<path d="M12 ${SOL - 44}q8 -1 13 -7M12 ${FA + 4}q8 1 13 7" fill="none" stroke-width="2"/>`;
  s += signo(29, SOL - 10, G.sol) + signo(29, FA - 30, G.fa);

  const rotulos = [];
  for (const [alta, baja] of [[0, 1], [2, 3]]) {
    const pa = acorde.notas[alta].paso, pb = acorde.notas[baja].paso;
    // Una segunda se separa hacia la derecha; dos voces cruzadas, hacia la izquierda, para que se lean las plicas.
    const x = { [alta]: X, [baja]: pa - pb === 1 ? X + CABEZA : pa < pb ? X - CABEZA - 2 : X };
    const conSigno = [];
    for (const v of [alta, baja]) {
      const n = acorde.notas[v], yy = y(v, n.paso), base = v < 2 ? SOL : FA, arriba = v === alta;
      let t = "";
      for (let l = base + 10; l <= yy; l += 10) t += linea(x[v] - 4, l, x[v] + CABEZA + 4, l, 1.3);
      for (let l = base - 50; l >= yy; l -= 10) t += linea(x[v] - 4, l, x[v] + CABEZA + 4, l, 1.3);
      const xp = arriba ? x[v] + CABEZA - 0.6 : x[v] + 0.6;
      t += linea(xp, yy + (arriba ? -1.7 : 1.7), xp, yy + (arriba ? -PLICA : PLICA), 1.2) + signo(x[v], yy, G.blanca);
      if (n.alteracion && !(v === baja && pa === pb)) conSigno.push([v, yy, n.alteracion]);
      s += `<g class="${marcar.includes(v) ? "marcada" : ""}" data-voz="${VOCES[v]}">${t}</g>`;
      rotulos.push([yy, v]);
    }
    const izquierda = Math.min(x[alta], x[baja]);
    conSigno.sort((p, q) => p[1] - q[1]).forEach(([v, yy, a], i) => {
      const cerca = i && yy - conSigno[0][1] < 28 ? 11 : 0;
      s += `<g class="${marcar.includes(v) ? "marcada" : ""}">${signo(izquierda - 14 - cerca, yy, G[a])}</g>`;
    });
  }
  if (nombres) {
    rotulos.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    let hasta = -99;
    for (const [yy, v] of rotulos) {
      hasta = Math.max(yy + 4, hasta + 14);
      s += `<text class="rotulo ${marcar.includes(v) ? "marcada" : ""}" x="176" y="${hasta}">${VOCES[v]} ${acorde.notas[v].nombre}</text>`;
    }
  }
  return `<svg class="partitura" viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="${titulo}">${s}</svg>`;
}

// La tesitura de una voz, nota a nota, con sus tres zonas en color. Debajo, una barra más gruesa cuanto más cómoda es la
// zona, para que no dependa solo del color. `fuera`: la nota que se ha salido, en negro y aparte.
export function dibujarTesitura(v, fuera) {
  const { extremas: [grave, agudo], practicable, central } = ZONAS[v], base = v < 2 ? SOL : FA, PASO = 21;
  const zona = (p) => (p >= central[0] && p <= central[1] ? "central" : p >= practicable[0] && p <= practicable[1] ? "practicable" : "extrema");
  const porDebajo = fuera && fuera.paso < grave, x0 = porDebajo ? 96 : 50, x = (p) => x0 + (p - grave) * PASO;
  const ancho = x(agudo) + (fuera && !porDebajo ? 68 : 30);
  const cabeza = (p, xx, clase, extra = "") => {
    let t = "";
    for (let l = base + 10; l <= y(v, p); l += 10) t += linea(xx - 4, l, xx + CABEZA + 4, l, 1.3);
    for (let l = base - 50; l >= y(v, p); l -= 10) t += linea(xx - 4, l, xx + CABEZA + 4, l, 1.3);
    return `${t}<g class="${clase}">${extra}${signo(xx, y(v, p), "\ue0a4")}</g>`;
  };
  const pasos = [grave, agudo, ...(fuera ? [fuera.paso] : [])];
  const arriba = Math.min(base - 58, y(v, Math.max(...pasos)) - 14), barra = Math.max(base + 14, y(v, Math.min(...pasos)) + 16);
  let s = "";
  for (let i = 0; i < 5; i++) s += linea(4, base - i * 10, ancho - 4, base - i * 10, 1);
  s += v < 2 ? signo(10, SOL - 10, G.sol) : signo(10, FA - 30, G.fa);
  for (let p = grave; p <= agudo; p++) {
    const z = zona(p), grueso = { extrema: 3, practicable: 7, central: 12 }[z];
    s += cabeza(p, x(p), z) + `<rect class="${z}" x="${x(p) - 4.5}" y="${barra + 6 - grueso / 2}" width="${PASO}" height="${grueso}" fill="currentColor" stroke="none"/>`;
  }
  for (const p of [grave, practicable[0], central[0], central[1], practicable[1], agudo])
    s += `<text class="rotulo ${zona(p)}" text-anchor="middle" x="${x(p) + CABEZA / 2}" y="${barra + 26}">${nombrePaso(p)}</text>`;
  if (fuera) {
    const xx = porDebajo ? 58 : x(agudo) + 38;
    s += cabeza(fuera.paso, xx, "fuera", fuera.alteracion ? signo(xx - 12, y(v, fuera.paso), G[fuera.alteracion]) : "");
    s += `<text class="rotulo fuera" text-anchor="middle" x="${xx + CABEZA / 2}" y="${barra + 26}">${fuera.nombre}</text>`;
  }
  const texto = `Tesitura ${["de la soprano", "del contralto", "del tenor", "del bajo"][v]}, de ${nombrePaso(grave)} a ${nombrePaso(agudo)}` + (fuera ? `. La nota del acorde, ${fuera.nombre}, queda fuera` : "");
  return `<svg class="partitura tesitura" viewBox="0 ${arriba} ${ancho} ${barra + 32 - arriba}" role="img" aria-label="${texto}">${s}</svg>`;
}
