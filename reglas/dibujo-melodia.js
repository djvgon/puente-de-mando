// Dibuja una melodía en un pentagrama, con su armadura, la tonalidad debajo de la clave y, en modo menor, los acordes cifrados.
// Comparte medidas y signos con partitura.js.
import { TRIADAS } from "./acordes.js";
import { cifrado } from "./dibujo-enlaces.js";
import { nombreEntre, sensibleYSexto } from "./melodia.js";
import { CABEZA, G, linea, PLICA, signo, SOL } from "./partitura.js";

const ANCHO = 430, FIN = 420, CIFRAS = 176, REDONDA = "\ue0a2", NEGRA = "\ue0a4", CUATRO = "\ue084", BECUADRO = "\ue261";
const altura = (paso) => SOL - (paso - 23) * 5, alto = (n) => altura(n.paso);

// La armadura: dónde va cada alteración en clave de sol, en su orden, y qué notas (0 = do) la llevan.
const SOSTENIDOS = [31, 28, 32, 29, 26, 30, 27], BEMOLES = [27, 30, 26, 29, 25, 28, 24];
export function armadura(tono) {
  const suyas = Object.fromEntries(tono.grados.slice(0, 7).filter((g) => g.alteracion).map((g) => [g.letra, g.alteracion]));
  return { suyas, pasos: (Object.values(suyas)[0] > 0 ? SOSTENIDOS : BEMOLES).filter((p) => p % 7 in suyas) };
}
// Qué alteraciones se escriben delante de cada nota: solo si no están en la armadura ni han salido ya en ese compás.
export function accidentales({ tono, compases, notas }) {
  const { suyas } = armadura(tono);
  let i = 0;
  return compases.flatMap((c) => {
    const puestas = {};
    return [...c].map(() => { const n = notas[i++], vale = puestas[n.paso] ?? suyas[n.paso % 7] ?? 0; puestas[n.paso] = n.alteracion; return n.alteracion === vale ? null : n.alteracion ? G[n.alteracion] : BECUADRO; });
  });
}

// `corregido`: en rojo, lo que falla y por qué; en verde, lo que había que poner o, si está bien, dónde se ve la regla.
export function dibujarMelodia(e, { corregido = false, titulo = "Una melodía" } = {}) {
  const { notas, compases } = e, ritmo = compases.map((c) => [...c].map(Number)), peso = { 1: 1, 2: 1.45, 4: 1.6 }, HUECO = 0.45, { suyas, pasos } = armadura(e.tono), signos = accidentales(e), COMPAS = 52 + pasos.length * 10, INICIO = COMPAS + 34;
  const unidad = (FIN - INICIO) / (ritmo.flat().reduce((a, d) => a + peso[d], 0) + HUECO * (ritmo.length - 1)), x = [], barras = [];
  let xx = INICIO;
  ritmo.forEach((c, i) => { if (i) { barras.push(xx + (HUECO * unidad) / 2 - 7); xx += HUECO * unidad; } for (const d of c) { x.push(xx); xx += peso[d] * unidad; } });
  const dura = ritmo.flat(), sube = (n) => n.paso < 27, tope = (i) => alto(notas[i]) - (sube(notas[i]) && dura[i] < 4 ? PLICA + 3 : 9);

  const bien = e.tipo === "correcto", color = bien ? "practicable" : "marcada", clase = {};
  let encima = "";
  const pintar = (...l) => { for (const i of l) clase[i] = color; };
  // Un corchete por encima, de una nota a otra, con lo que hay entre las dos.
  const corchete = (i, j, texto = nombreEntre(e, i, j), sitio = 9) => {
    pintar(i, j);
    const yy = Math.min(...Array.from({ length: j - i + 1 }, (_, k) => tope(i + k))) - sitio, a = x[i] + CABEZA / 2, b = x[j] + CABEZA / 2, medio = Math.min(Math.max((a + b) / 2, 46), ANCHO - 60);
    encima += linea(a, yy, b, yy, 1.8) + linea(a, yy, a, yy + 6, 1.8) + linea(b, yy, b, yy + 6, 1.8) + `<text class="rotulo ${color}" text-anchor="middle" x="${medio}" y="${yy - 5}">${texto}</text>`;
  };
  const rotulo = (texto, cx, yy) => `<text class="rotulo ${color}" text-anchor="middle" x="${cx}" y="${yy}">${texto}</text>`;
  const cima = (...l) => Math.min(...l.map(tope)), gradoDe = (i, yy) => { encima += rotulo(`${notas[i].g + 1}.º`, x[i] + CABEZA / 2, yy); };
  // El sexto y el séptimo grado, medio tono más altos porque la melodía sube a la tónica (Diego): cada uno con su número, y una flecha hasta ella.
  const elevados = (l) => {
    const hasta = l.at(-1) + 1, yy = cima(...l, hasta) - 5, a = x[l[0]] + CABEZA / 2, b = x[hasta] + CABEZA / 2, y1 = yy - 14, y2 = yy - 22, giro = Math.atan2(y2 - y1, b - a), pata = (d) => `${b - 8 * Math.cos(giro + d)} ${y2 - 8 * Math.sin(giro + d)}`;
    pintar(...l); for (const i of l) gradoDe(i, yy);
    encima += linea(a, y1, b, y2, 1.8) + `<path d="M${pata(-0.5)}L${b} ${y2}L${pata(0.5)}" fill="none" stroke-width="1.8"/>` + rotulo(l.length > 1 ? "suben medio tono" : "sube medio tono", Math.min((a + b) / 2, ANCHO - 60), y2 - 7);
  };
  // La alteración que falta, en verde, delante de su nota.
  const falta = (i, n = notas[i]) => { encima += `<g class="practicable">${signo(x[i] - (signos[i] ? 23 : 13), alto(n), n.alteracion < 0 ? BECUADRO : G[1])}</g>`; };
  if (corregido) {
    const [i, j, k] = e.marcadas;
    if (!bien) {
      pintar(...e.marcadas);
      if (e.tipo === "salto_grande") corchete(i, j);
      if (e.tipo === "extremos") corchete(i, j);
      if (e.tipo === "segunda_aumentada") { corchete(i, j, "segunda aumentada", 21); for (const k of [i, j]) gradoDe(k, cima(i, j) - 5); falta(i); }
      if (e.tipo === "sin_alterar") { gradoDe(i, cima(i) - 5); falta(i); }
      if (e.tipo === "sin_compensar") { corchete(i, j); pintar(k); }
    } else if (e.foco === "reposo") pintar(notas.length - 1);
    else if (e.foco === "culminante") pintar(e.cima);
    else if (e.foco === "menor") elevados(sensibleYSexto(e));
    else if (e.foco === "saltos") { corchete(e.grandes[0], e.grandes[0] + 1); pintar(e.grandes[0] + 2); }
    else if (e.foco === "extremas" && e.resueltos.length) { corchete(e.resueltos[0][0], e.resueltos[0][1]); pintar(e.resueltos[0][2]); }
  }

  let s = "";
  for (let l = 0; l < 5; l++) s += linea(8, SOL - l * 10, FIN + 6, SOL - l * 10, 1);
  s += signo(14, SOL - 10, G.sol) + pasos.map((p, i) => signo(46 + i * 10, altura(p), G[suyas[p % 7]])).join("") + signo(COMPAS, SOL - 30, CUATRO) + signo(COMPAS, SOL - 10, CUATRO);
  for (const b of barras) s += linea(b, SOL - 40, b, SOL, 1.2);
  s += linea(FIN, SOL - 40, FIN, SOL, 1.2) + linea(FIN + 4.5, SOL - 40, FIN + 4.5, SOL, 3.6);
  notas.forEach((n, i) => {
    const yy = alto(n), d = dura[i];
    let t = "";
    for (let l = SOL + 10; l <= yy; l += 10) t += linea(x[i] - 4, l, x[i] + (d === 4 ? 21 : CABEZA + 4), l, 1.3);
    for (let l = SOL - 50; l >= yy; l -= 10) t += linea(x[i] - 4, l, x[i] + (d === 4 ? 21 : CABEZA + 4), l, 1.3);
    t += signo(x[i], yy, d === 4 ? REDONDA : d === 2 ? G.blanca : NEGRA);
    if (d < 4) { const xp = sube(n) ? x[i] + CABEZA - 0.6 : x[i] + 0.6; t += linea(xp, yy + (sube(n) ? -1.7 : 1.7), xp, yy + (sube(n) ? -PLICA : PLICA), 1.2); }
    if (signos[i]) t += signo(x[i] - 13, yy, signos[i]);
    s += `<g class="${clase[i] ?? ""}" data-nota="${i}">${t}</g>`;
  });
  let abajo = `<text class="tonalidad" x="8" y="${CIFRAS}">${TRIADAS.find((t) => t.id === e.tono.id).nombre}</text>`, primera = 0;
  e.cifras.forEach((c, i) => { abajo += cifrado(c, x[primera], CIFRAS); primera += compases[i].length; });
  return `<svg class="partitura melodia" viewBox="0 6 ${ANCHO} 176" role="img" aria-label="${titulo}">${s}<g class="${color}">${encima}</g>${abajo}</svg>`;
}
