// Dibuja un acorde en escritura para coro: dos pentagramas, dos voces en cada uno, con las plicas contrarias.
// El marco es siempre el mismo, para que la partitura no baile de una pregunta a otra. Un espacio mide 10.
import { VOCES } from "./acordes.js";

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

// Las cuatro tesituras, de extremo a extremo, para el cuadro de las reglas.
export function dibujarTesituras() {
  const extremos = [[21, 33, "do3–la4"], [17, 29, "fa2–re4"], [14, 26, "do2–la3"], [10, 22, "fa1–re3"]];
  let s = "";
  for (const base of [SOL, FA]) for (let i = 0; i < 5; i++) s += linea(10, base - i * 10, 450, base - i * 10, 1);
  s += signo(16, SOL - 10, G.sol) + signo(16, FA - 30, G.fa);
  extremos.forEach(([bajo, alto, texto], v) => {
    const x = 70 + v * 98, base = v < 2 ? SOL : FA;
    [[bajo, x], [alto, x + 34]].forEach(([paso, xx]) => {
      const yy = y(v, paso);
      for (let l = base + 10; l <= yy; l += 10) s += linea(xx - 4, l, xx + CABEZA + 4, l, 1.3);
      for (let l = base - 50; l >= yy; l -= 10) s += linea(xx - 4, l, xx + CABEZA + 4, l, 1.3);
      s += signo(xx, yy, "\ue0a4");
    });
    s += `<text class="rotulo" x="${x - 4}" y="${ALTO - 18}">${VOCES[v]}</text><text class="rotulo" x="${x - 4}" y="${ALTO - 4}">${texto}</text>`;
  });
  return `<svg class="partitura" viewBox="0 0 460 ${ALTO}" role="img" aria-label="Tesituras: soprano do3–la4, contralto fa2–re4, tenor do2–la3, bajo fa1–re3">${s}</svg>`;
}
