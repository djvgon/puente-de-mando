// Los monstruos en que acaba cada grupo: signos de escritura musical, de los que más cuestan (Diego, 30-XII-2026). Cada uno de los 18 aciertos le quita
// alguno, hasta dejar el pentagrama vacío. Cada pieza que se puede caer es un <g class="p">; el movimiento y los colores, en estilo.css.
const G = { sol: "\ue050", fa: "\ue062", r: "\ue0a2", b: "\ue0a3", n: "\ue0a4", 1: "\ue262", "-1": "\ue260", 0: "\ue261", 2: "\ue263", 4: "\ue084", dos: "\ue082" };
const W = 11.8, L = (a, b, c, d, g = 1, e = "") => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke-width="${g}" ${e}/>`, S = (x, y, s, c = "") => `<text class="m ${c}" x="${x}" y="${y}">${s}</text>`;
const P = (t) => `<g class="p">${t}</g>`;
const SEMI = [0, 2, 4, 5, 7, 9, 11];
// Nota: [paso, alteración que suena]. Su signo se escribe solo si no lo da ya la armadura.
const midi = ([p, a]) => 12 * Math.floor(p / 7) + SEMI[p % 7] + a;
function pauta(base, x0, x1) { return [0, 1, 2, 3, 4].map((i) => L(x0, base - i * 10, x1, base - i * 10)).join(""); }
const yy = (base, fa, p) => base - (p - (fa ? 11 : 23)) * 5;
function lineas(base, x, y) { let t = ""; for (let l = base + 10; l <= y; l += 10) t += L(x - 4, l, x + W + 4, l, 1.3); for (let l = base - 50; l >= y; l -= 10) t += L(x - 4, l, x + W + 4, l, 1.3); return t; }
const svg = (w, h, titulo, s) => ({ w, h, titulo, s });
const tono = (x, y, t) => `<text class="t" x="${x}" y="${y}">${t}</text>`;
const LLAVE = (sol, fa, x = 22) => L(x - 8, sol - 44, x - 8, fa + 4, 4.5) + `<path d="M${x - 10} ${sol - 44}q8 -1 13 -7M${x - 10} ${fa + 4}q8 1 13 7" fill="none" stroke-width="2"/>`;
const llave = (sol, fa) => L(22, sol - 40, 22, fa, 1.6) + LLAVE(sol, fa);
const claves = (sol, fa) => P(S(29, sol - 10, G.sol)) + P(S(29, fa - 30, G.fa));
const una = (sol, fa, x1, t, alto, abre = llave(sol, fa)) => pauta(sol, 22, x1) + pauta(fa, 22, x1) + abre + L(x1, sol - 40, x1, fa, 1.6) + tono(22, alto, t);
// Todo mal: se desarma en plicas, cabezas, líneas y claves.
function todoMal() { const V = [[34, 0, 1], [20, 0, 0], [22, 1, 1], [11, 1, 0]]; const sol = 95, fa = 180, x = 100; let pl = "", cb = "", li = "";
  for (const [p, f, ar] of V) { const b = f ? fa : sol, y = yy(b, f, p), xp = ar ? x + W - .6 : x + .6; pl += P(L(xp, y + (ar ? -1.7 : 1.7), xp, y + (ar ? -32 : 32), 1.3)); cb += P(S(x, y, G.b)); li += lineas(b, x, y).split("<line").slice(1).map((l) => P(`<line${l}`)).join(""); }
  return svg(190, 224, "Acorde con las voces cruzadas, más de una octava entre soprano y contralto y la sensible duplicada", una(sol, fa, 178, "Do mayor", 216, "") + pl + cb + li + [[sol - 40, sol], [sol, fa - 40], [fa - 40, fa]].map(([a, b]) => P(L(x + 40, a, x + 40, b, 1.2))).join("") + claves(sol, fa) + P(LLAVE(sol, fa)) + P(L(22, sol - 40, 22, fa, 1.6))); }
// Una serie de acordes a cuatro voces: `voces[acorde][voz]`, y unas líneas que siguen a cada voz.
const enFa = (p, v) => (typeof v === "boolean" ? v : p < 21);
function serie(acordes, { sol, fa, x0 = 72, paso = 46, alto, titulo, color = false, enBajo, texto }) {
  const X = (i) => x0 + i * paso, Y = (i, v) => { const p = acordes[i][v], f = enBajo ? enBajo(i, v) : enFa(p); return yy(f ? fa : sol, f, p); };
  let li = "", no = ""; acordes.forEach((a, i) => a.forEach((p, v) => { const f = enBajo ? enBajo(i, v) : enFa(p), y = Y(i, v);
    no += P(lineas(f ? fa : sol, X(i), y) + S(X(i), y, G.r)); if (i) li += P(L(X(i - 1) + 19, Y(i - 1, v), X(i) - 6, y, 3, `class="cable ${color ? "v" + v : ""}"`)); }));
  const fin = X(acordes.length - 1) + 34; return svg(fin + 8, alto, titulo, una(sol, fa, fin, "Do mayor", alto - 6) + li + no + claves(sol, fa)); }
const trenza = () => serie([[30, 25, 18, 14], [27, 29, 11, 18], [28, 23, 19, 12], [28, 31, 10, 19]], { sol: 75, fa: 160, paso: 62, alto: 206, color: true, enBajo: (i, v) => v > 1, texto: "trenza", titulo: "Soprano y contralto, y tenor y bajo, se cruzan en cada enlace" });
// Columnas de notas negras con sus barras. `cols`: lista de columnas, cada una lista de [paso, alteración]. Los signos salen solos: dentro
// del compás, cada altura guarda el último que se escribió.
function rafaga({ base, fa, cols, xs, grupos, barras = 2, arriba = true, estado = {} }) {
  let s = "", vigas = "";
  for (const g of grupos) {
    const Ys = g.map((i) => cols[i].map(([p]) => yy(base, fa, p))), lado = arriba ? Ys.map((y) => Math.min(...y)) : Ys.map((y) => Math.max(...y));
    const xp = (i) => (arriba ? xs[i] + W - .7 : xs[i] + .7), a = xp(g[0]), z = xp(g.at(-1)), n = g.length - 1;
    // La inclinación sigue a las notas, y la viga se aparta lo que pida la más cercana.
    const m = (lado[n] - lado[0]) / (z - a) * .8, largo = 24 + barras * 4, d = arriba ? -1 : 1;
    const b0 = (arriba ? Math.min : Math.max)(...g.map((i, k) => lado[k] + d * largo - m * (xp(i) - a))), viga = (x) => b0 + m * (x - a);
    g.forEach((i, k) => { let t = "", col = 0; const puestos = [];
      [...cols[i]].sort((p, q) => q[0] - p[0]).forEach(([p, al]) => { const y = yy(base, fa, p); t += lineas(base, xs[i], y).replaceAll(`${xs[i] - 4}`, `${xs[i] - 3}`) + S(xs[i], y, G.n);
        if ((estado[p] ?? 0) !== al) { estado[p] = al; let c = 0; while (puestos.some((u) => u[0] === c && Math.abs(u[1] - y) < 27)) c++; puestos.push([c, y]); t += S(xs[i] - 11.5 - c * 10, y, G[al], "sig"); } });
      s += P(t + L(xp(i), arriba ? Math.max(...Ys[k]) - 1.7 : Math.min(...Ys[k]) + 1.7, xp(i), viga(xp(i)), 1.4)); });
    vigas += P(Array.from({ length: barras }, (_, k) => { const o = -d * k * 8 - (arriba ? 0 : 5); return `<path d="M${a - .7} ${viga(a) + o}L${z + .7} ${viga(z) + o}v5L${a - .7} ${viga(a) + o + 5}z" stroke="none"/>`; }).join(""));
  }
  return s + vigas;
}
const dosCuatro = (...bs) => bs.map((b) => P(S(62, b - 30, G.dos)) + P(S(62, b - 10, G[4]))).join("");
const en = (n, x0, d, hueco = 8, cada = 4) => Array.from({ length: n }, (_, i) => x0 + i * d + Math.floor(i / cada) * hueco);
const G4 = [[0, 1, 2, 3], [4, 5, 6, 7]];
// Quinta y octava justas sobre una fundamental: la alteración de la quinta sale de contar semitonos.
const quintaDe = ([p, a]) => [p + 4, a + 7 - (midi([p + 4, 0]) - midi([p, 0]))];
const vacio = (r) => [r, quintaDe(r), [r[0] + 7, r[1]]];
function fauces() { const sol = 112, fa = 192, xs = en(8, 92, 30), der = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => vacio([21 + i, 0])), izq = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => vacio([14 - i, 0]));
  return svg(346, 292, "Las dos manos, en quintas y octavas, se separan como unas fauces que se abren", una(sol, fa, 336, "Do mayor", 286) + dosCuatro(sol, fa) + rafaga({ base: sol, fa: 0, cols: der, xs, grupos: G4 }) + rafaga({ base: fa, fa: 1, cols: izq, xs, grupos: G4, arriba: false }) + claves(sol, fa)); }
function voz(p, x, base, fa, arriba, cab = "b") { const y = yy(base, fa, p), xp = arriba ? x + W - .6 : x + .6; return P(L(xp, y + (arriba ? -1.7 : 1.7), xp, y + (arriba ? -32 : 32), 1.3)) + P(lineas(base, x, y) + S(x, y, G[cab])); }
function melodia() { const base = 78, N = [[23, 0, 1], [29, 0, 1], [21, 0, 1], [27, 0, 1], [31, 0, 2], [32, 1, 1], [26, 0, 1], [34, 0, 2], [28, 0, 2]];
  let x = 78, t = 0, s = "", ba = "";
  for (const [p, a, d] of N) { if (a) { s += P(S(x - 1, yy(base, 0, p), G[a], "sig")); x += 13; } s += voz(p, x, base, 0, p < 27, d === 2 ? "b" : "n"); x += d === 2 ? 34 : 26; t += d; if (t % 4 === 0) { ba += L(x - 4, base - 40, x - 4, base, t === 12 ? 1.8 : 1); x += t === 12 ? 0 : 8; } }
  const fin = x - 4; return svg(fin + 10, 132, "Melodía en zigzag de séptimas y novenas, con un tritono y una segunda aumentada", pauta(base, 8, fin) + s + P(ba) + P(S(48, base - 30, G[4])) + P(S(48, base - 10, G[4])) + P(S(14, base - 10, G.sol)) + tono(8, 126, "la menor")); }

// Los elegidos por Diego. `mira`: el trozo que se enseña en la lista, donde entero no se leería.
const LOS = {
  Y: { nombre: "del acorde", mira: [28, 30, 158, 107], dibujo: todoMal() },
  XS: { nombre: "de los enlaces", mira: [60, 22, 216, 146], dibujo: trenza() },
  XN: { nombre: "de las quintas y octavas", mira: [88, 68, 250, 168], dibujo: fauces() },
  M: { nombre: "de la melodía", mira: [70, 8, 150, 82], dibujo: melodia() },
};
const VIDAS = 14;
// `estado`: "" (tranquilo), "herido", "rie" o "vencido". `entero`: donde hay sitio; si no, un trozo. `vida`: la que le queda; `antes`, la que
// tenía hasta la última respuesta, para que solo se muevan los signos que caen o que vuelven con ella.
export function monstruo(estado = "", cual = "Y", entero = false, { vida = estado === "vencido" ? 0 : VIDAS, antes = vida, total = VIDAS } = {}) {
  const { nombre, mira, dibujo: { w, h, s, titulo } } = LOS[cual], piezas = s.split('class="p"').length - 1, caidas = (v) => Math.round(((total - v) * piezas) / total), ya = caidas(vida), habia = caidas(antes);
  let i = -1;
  const vivo = s.replace(/class="p"/g, () => { i++; return `class="p${i < ya ? (i < habia ? " fuera" : " cae") : i < habia ? " vuelve" : ""}"`; });
  return `<svg class="monstruo signos ${entero ? "entero" : "trozo"} ${estado}" viewBox="${entero ? `0 0 ${w} ${h}` : mira.join(" ")}" role="img" aria-label="El monstruo ${nombre}${vida ? `: ${titulo}` : ", vencido: el pentagrama se ha quedado vacío"}">${vivo}</svg>`;
}
// El monstruo en su escenario, el teatro vacío (imagen de Diego, hecha con Gemini). El fondo se queda quieto; se mueven los signos.
export const escena = (...m) => `<div class="escena">${monstruo(...m)}</div>`;
// La franja del combate, igual en todos los cuestionarios.
export const combate = (cual, estado, { vida, antes, total = VIDAS }) => `<div class="combate">${escena(vida ? estado : "vencido", cual, true, { vida, antes, total })}<div><p>${vida ? `Le ${vida === 1 ? "queda 1 vida" : `quedan ${vida} vidas`}` : "¡Vencido!"}</p><div class="vida" aria-hidden="true"><i style="width:${(100 * vida) / total}%"></i></div></div></div>`;
