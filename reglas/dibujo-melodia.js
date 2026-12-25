// Dibuja una melodía en un pentagrama, con su armadura, la tonalidad debajo de la clave y, en modo menor, los acordes cifrados.
// Comparte medidas y signos con partitura.js.
import { TRIADAS } from "./acordes.js";
import { cifrado, flecha } from "./dibujo-enlaces.js";
import { finales, nombreEntre, resolucion, sensibleYSexto } from "./melodia.js";
import { armadura, CABEZA, conSuSigno, dibujarArmadura, G, linea, PLICA, signo, SOL } from "./partitura.js";

const ANCHO = 430, FIN = 420, CIFRAS = 176, REDONDA = "\ue0a2", NEGRA = "\ue0a4", CUATRO = "\ue084";
const alto = (n) => SOL - (n.paso - 23) * 5;

// Qué alteraciones se escriben delante de cada nota: solo si no están en la armadura ni han salido ya en ese compás.
export function accidentales({ tono, compases, notas }) {
  const { suyas } = armadura(tono);
  let i = 0;
  return compases.flatMap((c) => {
    const puestas = {};
    return [...c].map(() => { const n = notas[i++], vale = puestas[n.paso] ?? suyas[n.paso % 7] ?? 0; puestas[n.paso] = n.alteracion; return n.alteracion === vale ? null : G[n.alteracion]; });
  });
}

// `corregido`: en rojo, lo que falla y por qué; en verde, lo que había que poner o, si está bien, dónde se ve la regla.
export function dibujarMelodia(e, { corregido = false, titulo = "Una melodía" } = {}) {
  const { notas, compases } = e, ritmo = compases.map((c) => [...c].map(Number)), peso = { 1: 1, 2: 1.45, 4: 2.1 }, HUECO = 0.45, signos = accidentales(e), COMPAS = 52 + armadura(e.tono).pasos.length * 10, INICIO = COMPAS + 34;
  const unidad = (FIN - INICIO) / (ritmo.flat().reduce((a, d) => a + peso[d], 0) + HUECO * (ritmo.length - 1)), x = [], barras = [];
  let xx = INICIO;
  ritmo.forEach((c, i) => { if (i) { barras.push(xx + (HUECO * unidad) / 2 - 7); xx += HUECO * unidad; } for (const d of c) { x.push(xx); xx += peso[d] * unidad; } });
  const dura = ritmo.flat(), sube = (n) => n.paso < 27, tope = (i) => alto(notas[i]) - (sube(notas[i]) && dura[i] < 4 ? PLICA + 3 : 9);

  const bien = e.tipo === "correcto", color = bien ? "practicable" : e.tipo === "final" ? "central" : "marcada", clase = {};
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
    const hasta = l.at(-1) + 1, yy = cima(...l, hasta) - 5, a = x[l[0]] + CABEZA / 2, b = x[hasta] + CABEZA / 2, y1 = yy - 14, y2 = yy - 22;
    pintar(...l); for (const i of l) gradoDe(i, yy);
    encima += flecha(a, y1, b, y2) + rotulo(l.length > 1 ? "suben medio tono" : "sube medio tono", Math.min((a + b) / 2, ANCHO - 60), y2 - 7);
  };
  // El salto y lo que viene después, con dos flechas por encima de las notas (Diego): una larga y, si se compensa, otra corta en sentido contrario.
  // Si no se compensa, la segunda sigue en el mismo sentido, y en verde se ve hacia dónde debía ir.
  const salto = (i) => {
    const [a, b, c] = [i, i + 1, i + 2].map((k) => Math.min(x[k] + CABEZA / 2, bien ? ANCHO : ANCHO - 112)), va = Math.sign(notas[i + 1].paso - notas[i].paso), alza = Math.min(Math.abs(notas[i + 1].paso - notas[i].paso) * 4, 24);
    const sigue = bien ? -va : va, ys = [0, -va * alza, -va * alza - sigue * 8], baja = cima(...notas.map((_, k) => k).slice(i, bien ? i + 3 : i + 6)) - 6 - Math.max(...ys), [y1, y2, y3] = ys.map((v) => v + baja), arriba = Math.min(y1, y2, y3) - 7;
    pintar(i, i + 1, i + 2);
    encima += flecha(a, y1, b - 2, y2) + flecha(b + 3, y2, c, y3) + rotulo(nombreEntre(e, i, i + 1), (a + b) / 2, arriba);
    if (bien) { encima += `<text class="rotulo ${color}" x="${Math.min(Math.max((a + b) / 2 + 24, (b + c) / 2 - 26), ANCHO - 50)}" y="${arriba}">compensa</text>`; return; }
    // Cada flecha, con su texto a continuación de la punta.
    const dice = (texto, yy, clase) => `<text class="rotulo ${clase}" x="${c + 6}" y="${yy + 4}">${texto}</text>`, debia = y2 + va * 8;
    encima += `<g class="practicable">${flecha(b + 3, y2, c, debia, 'stroke-dasharray="4 3"')}</g>` + dice(va > 0 ? "sigue subiendo" : "sigue bajando", y3 - 1, color) + dice(va > 0 ? "debería descender" : "debería ascender", debia + 1, "practicable");
  };
  // Una nota que no está y debería estar, en verde.
  const buena = (n, xn, cabeza) => {
    let t = signo(xn, alto(n), cabeza) + (conSuSigno(e.tono, n) ? signo(xn - 12, alto(n), G[n.alteracion]) : "");
    const cola = cabeza === REDONDA ? 21 : CABEZA + 4;
    for (let l = SOL + 10; l <= alto(n); l += 10) t += linea(xn - 4, l, xn + cola, l, 1.3);
    for (let l = SOL - 50; l >= alto(n); l -= 10) t += linea(xn - 4, l, xn + cola, l, 1.3);
    return t;
  };
  const verde = (dentro) => { encima += `<g class="practicable">${dentro}</g>`; };
  const frase = (texto, xt, yt, ancla = "start") => `<text class="rotulo practicable" text-anchor="${ancla}" x="${xt}" y="${yt}">${texto}</text>`;
  // La disonancia sin resolver: adónde debía ir el segundo extremo, con su nota en verde y una flecha hasta ella (Diego).
  const sinResolver = (i, j) => {
    const r = resolucion(e), yy = cima(...notas.map((_, k) => k).slice(i, j + 5)) - 9, junta = Math.abs(notas[j + 1].paso - r.paso) < 2, xn = x[j + 1] - (junta ? CABEZA + 1 : 0), texto = `debería ${r.paso > notas[j].paso ? "subir" : "bajar"} a ${r.sinOctava}`;
    corchete(i, j, undefined, cima(...notas.map((_, k) => k).slice(i, j + 1)) - yy);
    const xt = Math.max(x[j] + 14, (x[i] + x[j]) / 2 + nombreEntre(e, i, j).length * 3.1 + 14), cabe = xt + texto.length * 6.2 < ANCHO;
    const hueco = [x[j] + CABEZA + 2, xn - (conSuSigno(e.tono, r) ? 14 : 2)];
    verde(buena(r, xn, NEGRA) + (hueco[1] - hueco[0] > 11 ? flecha(hueco[0], alto(notas[j]), hueco[1], alto(r)) : "") + (cabe ? frase(texto, xt, yy + 4) : frase(texto, ANCHO - 2, yy - 19, "end")));
  };
  // La alteración que falta, en verde, delante de su nota.
  const falta = (i, n = notas[i]) => { encima += `<g class="practicable">${signo(x[i] - (signos[i] ? 23 : 13), alto(n), G[n.alteracion + 1])}</g>`; };
  if (corregido) {
    const [i, j] = e.marcadas;
    if (!bien) {
      pintar(...e.marcadas);
      if (e.tipo === "salto_grande") corchete(i, j);
      if (e.tipo === "cima") e.marcadas.forEach((k, vez) => { encima += rotulo(`${vez + 1}.ª`, x[k] + CABEZA / 2, cima(...e.marcadas) - 7); });
      if (e.tipo === "extremos") sinResolver(i, j);
      if (e.tipo === "final") { const dos = finales(e); verde(dos.map((n) => buena(n, Math.min(x[i] + 36, FIN - 23), REDONDA)).join("") + frase("más conclusivo", ANCHO - 4, Math.min(tope(i), ...dos.map((n) => alto(n) - 9), SOL - 43) - 4, "end")); encima += `<text class="rotulo ${color}" text-anchor="middle" x="${x[i] + 8}" y="${Math.max(SOL + 20, alto(notas[i]) + 20, ...dos.map((n) => alto(n) + 20))}">${notas[i].g === 4 ? "quinta" : `${notas[i].g + 1}.º grado`}</text>`; }
      if (e.tipo === "segunda_aumentada") { corchete(i, j, "segunda aumentada", 21); for (const k of [i, j]) gradoDe(k, cima(i, j) - 5); falta(i); }
      if (e.tipo === "sin_alterar") { gradoDe(i, cima(i) - 5); falta(i); }
      if (e.tipo === "sin_compensar") salto(i);
    } else if (e.foco === "reposo") { const i = notas.length - 1; pintar(i); encima += `<text class="rotulo ${color}" text-anchor="end" x="${ANCHO - 4}" y="${Math.min(tope(i), SOL - 43) - 4}">${notas[i].g ? "tercera" : "tónica"}: conclusivo</text>`; }
    else if (e.foco === "culminante") {
      const i = e.cima, grave = notas.every((n) => n.midi >= notas[i].midi);
      pintar(i); encima += rotulo("punto culminante", Math.min(Math.max(x[i] + CABEZA / 2, 60), ANCHO - 60), grave ? Math.max(SOL, alto(notas[i])) + 22 : cima(...[i - 1, i, i + 1]) - 7);
    }
    else if (e.foco === "menor") elevados(sensibleYSexto(e));
    else if (e.foco === "saltos") { let libre = -99; for (const g of e.grandes) if (x[g] > libre) { salto(g); libre = x[g] + 125; } }
    else if (e.foco === "extremas" && e.resueltos.length) { const [a, b, c] = e.resueltos[0], yy = cima(...Array.from({ length: c - a + 1 }, (_, n) => a + n)) - 9, va = Math.sign(notas[c].paso - notas[b].paso);
      corchete(a, b, undefined, cima(...Array.from({ length: b - a + 1 }, (_, n) => a + n)) - yy); pintar(c);
      encima += flecha(x[b] + CABEZA / 2 + 4, yy + va * 3, x[c] + CABEZA / 2, yy - va * 5) + `<text class="rotulo ${color}" x="${Math.min(x[b] + 2, ANCHO - 68)}" y="${yy - (nombreEntre(e, a, b).length > 9 ? 21 : 9)}">se resuelve</text>`; }
  }

  let s = "";
  for (let l = 0; l < 5; l++) s += linea(8, SOL - l * 10, FIN + 6, SOL - l * 10, 1);
  s += signo(14, SOL - 10, G.sol) + dibujarArmadura(e.tono, 46) + signo(COMPAS, SOL - 30, CUATRO) + signo(COMPAS, SOL - 10, CUATRO);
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
  return `<svg class="partitura melodia" viewBox="0 -2 ${ANCHO} 184" role="img" aria-label="${titulo}">${s}<g class="${color}">${encima}</g>${abajo}</svg>`;
}
