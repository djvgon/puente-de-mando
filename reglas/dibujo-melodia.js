// Dibuja una melodía en un pentagrama, con la tonalidad debajo de la clave y, en modo menor, los acordes cifrados.
// Comparte medidas y signos con partitura.js.
import { TRIADAS } from "./acordes.js";
import { cifrado } from "./dibujo-enlaces.js";
import { nombreEntre } from "./melodia.js";
import { CABEZA, G, linea, PLICA, signo, SOL } from "./partitura.js";

const ANCHO = 430, FIN = 420, INICIO = 84, CIFRAS = 176, REDONDA = "\ue0a2", NEGRA = "\ue0a4", CUATRO = "\ue084", BECUADRO = "\ue261";
const alto = (n) => SOL - (n.paso - 23) * 5;

// `corregido`: en rojo, lo que falla y por qué; en verde, lo que había que poner o, si está bien, dónde se ve la regla.
export function dibujarMelodia(e, { corregido = false, titulo = "Una melodía" } = {}) {
  const { notas, compases } = e, ritmo = compases.map((c) => [...c].map(Number)), peso = { 1: 1, 2: 1.45, 4: 1.6 }, HUECO = 0.45;
  const unidad = (FIN - INICIO) / (ritmo.flat().reduce((a, d) => a + peso[d], 0) + HUECO * (ritmo.length - 1)), x = [], barras = [];
  let xx = INICIO;
  ritmo.forEach((c, i) => { if (i) { barras.push(xx + (HUECO * unidad) / 2 - 7); xx += HUECO * unidad; } for (const d of c) { x.push(xx); xx += peso[d] * unidad; } });
  const dura = ritmo.flat(), sube = (n) => n.paso < 27, tope = (i) => alto(notas[i]) - (sube(notas[i]) && dura[i] < 4 ? PLICA + 3 : 9);

  const bien = e.tipo === "correcto", color = bien ? "practicable" : "marcada", clase = {};
  let encima = "";
  const pintar = (...l) => { for (const i of l) clase[i] = color; };
  // Un corchete por encima, de una nota a otra, con lo que hay entre las dos.
  const corchete = (i, j, texto = nombreEntre(e, i, j)) => {
    pintar(i, j);
    const yy = Math.min(...Array.from({ length: j - i + 1 }, (_, k) => tope(i + k))) - 9, a = x[i] + CABEZA / 2, b = x[j] + CABEZA / 2, medio = Math.min(Math.max((a + b) / 2, 46), ANCHO - 60);
    encima += linea(a, yy, b, yy, 1.8) + linea(a, yy, a, yy + 6, 1.8) + linea(b, yy, b, yy + 6, 1.8) + `<text class="rotulo ${color}" text-anchor="middle" x="${medio}" y="${yy - 5}">${texto}</text>`;
  };
  // La alteración que falta, en verde, delante de su nota.
  const falta = (i, n = notas[i]) => { encima += `<g class="practicable">${signo(x[i] - (n.alteracion ? 23 : 13), alto(n), n.alteracion < 0 ? BECUADRO : G[1])}</g>`; };
  if (corregido) {
    const [i, j, k] = e.marcadas;
    if (!bien) {
      pintar(...e.marcadas);
      if (e.tipo === "salto_grande") corchete(i, j);
      if (e.tipo === "extremos") corchete(i, j);
      if (e.tipo === "segunda_aumentada") { corchete(i, j, "segunda aumentada"); falta(i); }
      if (e.tipo === "sin_alterar") falta(i);
      if (e.tipo === "sin_compensar") { corchete(i, j); pintar(k); }
    } else if (e.foco === "reposo") pintar(notas.length - 1);
    else if (e.foco === "culminante") pintar(e.cima);
    else if (e.foco === "menor") pintar(...e.alteradas);
    else if (e.foco === "saltos") { corchete(e.grandes[0], e.grandes[0] + 1); pintar(e.grandes[0] + 2); }
    else if (e.foco === "extremas" && e.resueltos.length) { corchete(e.resueltos[0][0], e.resueltos[0][1]); pintar(e.resueltos[0][2]); }
  }

  let s = "";
  for (let l = 0; l < 5; l++) s += linea(8, SOL - l * 10, FIN + 6, SOL - l * 10, 1);
  s += signo(14, SOL - 10, G.sol) + signo(52, SOL - 30, CUATRO) + signo(52, SOL - 10, CUATRO);
  for (const b of barras) s += linea(b, SOL - 40, b, SOL, 1.2);
  s += linea(FIN, SOL - 40, FIN, SOL, 1.2) + linea(FIN + 4.5, SOL - 40, FIN + 4.5, SOL, 3.6);
  const bemoles = new Set(e.tono.grados.filter((g) => g.alteracion < 0).map((g) => g.letra));
  notas.forEach((n, i) => {
    const yy = alto(n), d = dura[i];
    let t = "";
    for (let l = SOL + 10; l <= yy; l += 10) t += linea(x[i] - 4, l, x[i] + (d === 4 ? 21 : CABEZA + 4), l, 1.3);
    for (let l = SOL - 50; l >= yy; l -= 10) t += linea(x[i] - 4, l, x[i] + (d === 4 ? 21 : CABEZA + 4), l, 1.3);
    t += signo(x[i], yy, d === 4 ? REDONDA : d === 2 ? G.blanca : NEGRA);
    if (d < 4) { const xp = sube(n) ? x[i] + CABEZA - 0.6 : x[i] + 0.6; t += linea(xp, yy + (sube(n) ? -1.7 : 1.7), xp, yy + (sube(n) ? -PLICA : PLICA), 1.2); }
    if (n.alteracion || (n.alterada && bemoles.has(((n.paso % 7) + 7) % 7))) t += signo(x[i] - 13, yy, n.alteracion ? G[n.alteracion] : BECUADRO);
    s += `<g class="${clase[i] ?? ""}" data-nota="${i}">${t}</g>`;
  });
  let abajo = `<text class="tonalidad" x="8" y="${CIFRAS}">${TRIADAS.find((t) => t.id === e.tono.id).nombre}</text>`, primera = 0;
  e.cifras.forEach((c, i) => { abajo += cifrado(c, x[primera], CIFRAS); primera += compases[i].length; });
  return `<svg class="partitura melodia" viewBox="0 6 ${ANCHO} 176" role="img" aria-label="${titulo}">${s}<g class="${color}">${encima}</g>${abajo}</svg>`;
}
