// El camino de A3: las reglas de escritura y las cuatro fichas de cada tema, una parada detrás de otra.
// Todo sale de lo que contesta el registro: mi_progreso (marcas y fichas) y mi_camino (en qué tema empieza y por cuál va la clase).
import { GRUPOS, PRACTICAS } from "../reglas/catalogo.js";
import { MODOS as FICHAS, TEMAS as LECCIONES } from "../reglas/fichas.js";
import { paraSuperar } from "../reglas/practica.js";

const REGLAS = "../reglas/", FICHA = "https://djvgon.github.io/armonizar/f.html?c=";
const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];

// El color de cada tema, y el de su canto. Los temas de A3 son estos; los demás no salen en el camino.
const COLOR = { 5: ["#0B7FAB", "#075673"], 6: ["#3E8E34", "#285F21"], 7: ["#0B8F8C", "#076461"], 8: ["#D9590F", "#9C3D06"], 9: ["#2F6FD0", "#1D4A91"], 10: ["#C23B4B", "#862431"], 11: ["#3E8E34", "#285F21"], 12: ["#0B7FAB", "#075673"] };
const TEMAS = LECCIONES.map(([leccion, t, cod]) => ({ leccion, n: Number(leccion.slice(2)), t, cod })).filter((x) => COLOR[x.n]).map((x) => ({ ...x, c: COLOR[x.n][0], o: COLOR[x.n][1] }));
const DICHO = { "Análisis": ["Análisis", "Cifra los acordes de varios fragmentos."], "Armonización de bajo": ["Armonizar bajo", "Elige los acordes que van sobre un bajo."],
  "Armonización de soprano": ["Armonizar soprano", "Elige los acordes que van bajo una melodía."], "Audición": ["Audición", "Reconoce los acordes de oído."] };
const MODOS = Object.entries(DICHO).map(([modo, [t, dice]]) => ({ modo, t, dice, cod: FICHAS.find((f) => f[1] === modo)[2] }));
const R = { n: 4, t: "Reglas de escritura", c: "#D1308F", o: "#96195F" };

// ---------- Qué está hecho ----------
// g: sin hacer; a: hecha, bajo el mínimo; v: superada.
export function leer({ marcas, fichas }, { empieza, va }) {
  const hecha = (id) => !!marcas[id] && marcas[id].mejor >= paraSuperar(marcas[id].total);
  const grupos = Object.entries(GRUPOS).map(([id, g]) => {
    const q = g.candados.map((x) => ({ id: x, t: PRACTICAS[x].titulo, e: hecha(x) ? "verde" : marcas[x] ? "amarillo" : "gris" }));
    return { id, t: g.titulo, jefe: g.jefe, de: PRACTICAS[g.jefe].titulo.replace("El monstruo", "La esfinge"), q, n: q.filter((x) => x.e === "verde").length, v: hecha(g.jefe) };
  });
  const de = (leccion, modo) => { const f = fichas.find((x) => x.leccion === leccion && x.modo === modo); return !f ? "g" : !f.minimo || f.nota >= f.minimo ? "v" : "a"; };
  const temas = []; let libre = false;              // el tema siguiente sale cuando llega la clase o al superar las cuatro fichas del anterior
  for (const T of TEMAS.filter((x) => x.n >= empieza)) {
    if (T.n > va && !libre) break;
    const m = MODOS.map((x) => de(T.leccion, x.modo)); temas.push({ ...T, m }); libre = m.every((e) => e === "v");
  }
  // «Sigue aquí»: lo que falta del tema de la clase y, si no falta nada, lo de los demás; primero lo que está sin hacer.
  let sigue = null;
  for (const e of ["g", "a"]) for (const T of [...temas].sort((a, b) => (b.n === va) - (a.n === va) || a.n - b.n)) { const k = T.m.indexOf(e); if (!sigue && k >= 0) sigue = `${T.n}-${k}`; }
  return { grupos, temas, sigue };
}

// ---------- Dibujos ----------
const svg = (d, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const LL = 'fill="currentColor" stroke="none"', bra = (c, t, x, y) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Bravura" font-size="${t}" ${LL}>${c}</text>`;
const bol = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r * .68).toFixed(2)}" transform="rotate(-18 ${x} ${y})" ${LL}/>`, pal = (x, y, z, g = 1.3) => `<path d="M${x} ${y}V${z}" stroke-width="${g}" stroke-linecap="butt"/>`;
const ICO = [svg(`<path d="${[5, 9, 13, 17, 21].map((y) => `M-3 ${y}H27`).join('')}" stroke-width="1.1" stroke-linecap="butt"/>` + [13, 17, 21].map((y) => bol(7, y, 2.45)).join('') + pal(9.2, 20.5, 4) + [11, 17, 21].map((y) => bol(18, y, 2.45)).join('') + pal(20.2, 20.5, 2)),
  svg(bra('\uE062', 21, 12, 9.5)), svg(bra('\uE050', 17, 12, 17.5)),
  svg('<path d="M3.5 15v-3a8.5 8.500 0 0 1 17 0v3"/><rect x="2.5" y="14" width="5" height="7.500" rx="2" fill="currentColor"/><rect x="16.500" y="14" width="5" height="7.500" rx="2" fill="currentColor"/>')];
// Los símbolos de cada bloque que eligió Diego el 31 de diciembre, en un solo color
const tri = (x, r, alto) => [21, 16.9, 12.8].map((y) => bol(x, y, r)).join('') + pal(x + r * .9, 20.6, alto, 1.1);
const GI = { Y: svg([20.5, 15.2, 9.9].map((y) => bol(11, y, 3.2)).join('') + pal(13.9, 20, 2.5)), XS: svg(tri(4, 2.5, 8) + tri(18, 2.5, 8) + '<path d="M6 5C9 1.800 13.500 1.800 17 4.600M17.300 1.200l.2 3.700-3.700.4" stroke-width="1.800"/>'),
  XN: svg('<g transform="translate(4.400 2.200) scale(.68)">' + tri(4, 2.6, 6) + tri(18, 2.6, 6) + '</g><circle cx="12" cy="12" r="11"/><path d="M4.300 4.300l15.400 15.400"/>'), M: svg('<path d="M2.500 16.500C5 16.500 5.500 8.500 9 8.500S13 15.500 15.500 14.500 18.500 6 21.500 6" stroke-width="1.300" opacity=".6"/>' + bol(3, 16.5, 2.4) + bol(8.8, 8.7, 2.4) + bol(15, 14.5, 2.4) + bol(21, 6.2, 2.4)) };
const PUA = 'M39 1l9 8 12-4 2 11 12 5-5 11 5 10-12 5-2 11-12-3-9 9-9-9-12 3-2-11-12-5 5-10-5-11 12-5 2-11 12 4z';
const REP = svg('<path d="M19 12a7 7 0 1 1-2.500-5.400M17 2.500v4.500h-4.500" stroke-width="2.800"/>'), X = svg('<path d="M6 6l12 12M18 6L6 18"/>'), ESP = svg('<path d="M4 4l12 12M20 4L8 16M5 14l5 5M19 14l-5 5M7 17l-3.500 3.500M17 17l3.500 3.500" stroke-width="2.600"/>');
const aro = (n, de, g = 6) => { const L = 2 * Math.PI * 41, h = 9, s = L / de; return `<svg class="aro" viewBox="0 0 88 88" aria-hidden="true" fill="none" stroke-width="${g}" stroke-linecap="round">${Array.from({ length: de }, (_, i) => `<circle cx="44" cy="44" r="41" stroke="${i < n ? '#FFD45C' : '#5A4870'}" stroke-dasharray="${s - h} ${L}" stroke-dashoffset="${-i * s - h / 2}" transform="rotate(-90 44 44)"/>`).join('')}</svg>`; };
const est = (c, k, y = 0) => `<path d="${PUA}" fill="${c}" transform="translate(${44 - 39 * k} ${44 - 38 * k + y}) scale(${k})"/>`;
const fondo = (g) => g.v ? `<svg class="aro" viewBox="0 0 88 88" aria-hidden="true">${est('#98560A', 1, 6)}${est('#E8961E', 1)}${est(R.c, .76)}</svg>${aro(g.n, g.q.length, 3)}` : `${aro(g.n, g.q.length)}<svg class="aro" viewBox="0 0 88 88" aria-hidden="true">${est('#2F213F', .9, 5)}${est('#3D2D50', .9)}</svg>`;

// ---------- El camino ----------
const ONDA = [0, -44, -64, -44, 0, 44, 64, 44], ANCHO = 360, DICE = { v: 'Superada.', a: 'Hecha, todavía por debajo del mínimo.', g: 'Sin hacer.' };
let estado = null, vista = "inicio";
const ancho = matchMedia('(min-width: 1000px)');
function pintar() {
  let y = 26, h = ''; const { grupos, temas, sigue } = estado, cortes = [];
  const sitio = (k) => `left:${ANCHO / 2 + ONDA[k % 8]}px;top:${y}px`;
  const corte = (T, primero) => { cortes.push({ T, y: y - 26 }); if (!primero) { h += `<h2 class="corte" style="top:${y}px"><span>Tema ${T.n} · ${T.t}</span></h2>`; y += 74; } else y += 30; };
  corte(R, true);
  grupos.forEach((g, k) => { h += `<button type="button" class="p grupo ${g.v ? 'v' : ''}" data-g="${g.id}" style="${sitio(k)}" aria-label="${g.t}: ${g.n} de ${g.q.length} cuestionarios${g.v ? ', esfinge vencida' : ''}">${fondo(g)}${GI[g.id]}</button>`; y += 108; });
  for (const T of temas) { y -= 14; corte(T);
    T.m.forEach((e, k) => { const s = `${T.n}-${k}` === sigue; if (s) y += 26;
      h += `<button type="button" class="p ${s ? 's' : e}" data-f="${T.n}-${k}" style="${sitio(k)};--c:${T.c};--o:${T.o}" aria-label="Tema ${T.n}, ${MODOS[k].t}: ${DICE[e]}${s ? ' Sigue aquí.' : ''}">${ICO[k]}${e === 'a' ? `<span class="nota">${REP}</span>` : ''}</button>${s ? `<span class="aqui" style="left:${ANCHO / 2 + ONDA[k]}px;top:${y - 42}px">Sigue aquí</span>` : ''}`; y += 92; }); }
  const pista = $('#pista'), dentro = $('#dentro'); dentro.innerHTML = h; dentro.style.height = `${y + 60}px`;
  const yo = $('.p.s', dentro) ?? $$('.p', dentro).at(-1);
  pista.onscroll = () => { const { T } = cortes.findLast((c) => c.y <= pista.scrollTop + 20) ?? cortes[0]; $('#tema').style.cssText = `--c:${T.c};--o:${T.o}`; $('#tema small').textContent = `Tema ${T.n}`; $('#tema strong').textContent = T.t;
    const d = parseFloat(yo.style.top) - pista.scrollTop; $('#volver').hidden = d > 0 && d < pista.clientHeight; $('#volver svg').style.transform = d < 0 ? 'rotate(180deg)' : ''; };
  ir = () => { pista.scrollTop = Math.max(0, parseFloat(yo.style.top) - 170); pista.onscroll(); }; ir();
  if (ancho.matches) abrir(yo); else $('#panel').innerHTML = '';
}
let ir = () => {};
function abrir(b) {
  $$('.p').forEach((x) => x.classList.toggle('sel', x === b));
  let peq, tit, cuerpo;
  if (b.dataset.g) { const g = estado.grupos.find((x) => x.id === b.dataset.g); peq = 'Reglas de escritura'; tit = g.t;
    cuerpo = `<ul>${g.q.map((q) => `<li><a class="fila" href="${REGLAS}#${q.id}"><img src="../reglas/dibujos/candado-${q.e}.png" alt="${q.e === 'verde' ? 'Superado' : q.e === 'amarillo' ? 'Empezado' : 'Sin hacer'}"><span>${q.t}</span></a></li>`).join('')}
      <li><a class="fila esf" href="${REGLAS}#${g.jefe}">${ESP}<span>${g.de}<small>${g.v ? 'Vencida' : 'Puedes ir cuando quieras'}</small></span></a></li></ul>`;
  } else { const [n, k] = b.dataset.f.split('-').map(Number), T = estado.temas.find((x) => x.n === n), e = T.m[k]; peq = `Tema ${n} · ${T.t}`; tit = MODOS[k].t;
    cuerpo = `<p>${MODOS[k].dice} <b>${DICE[e]}</b></p><a class="ir" href="${FICHA}${T.cod}-${MODOS[k].cod}">${e === 'g' ? 'Empezar' : 'Repetir'}</a>`; }
  const hoja = `<section class="hoja" aria-label="${tit}"><header><div><small>${peq}</small><h3>${tit}</h3></div><button type="button" class="x" aria-label="Cerrar">${X}</button></header>${cuerpo}</section>`;
  if (ancho.matches) { $('#panel').innerHTML = hoja; return; }
  const d = $('#dialogo'); d.innerHTML = hoja; d.showModal();
}
$('#dentro').addEventListener('click', (e) => { const b = e.target.closest('.p'); if (b) abrir(b); });
$('#dialogo').addEventListener('click', (e) => { if (e.target.id === 'dialogo' || e.target.closest('.x,a')) $('#dialogo').close(); });
$('#volver').addEventListener('click', () => ir());

// ---------- Logros, y lo que se usa desde fuera ----------
const logros = () => `<h1>Logros</h1><div class="vitrina">${estado.grupos.map((g) => `<figure><span class="p grupo ${g.v ? 'v' : ''}">${fondo(g)}${GI[g.id]}</span><figcaption>${g.t}<small>${g.v ? 'Conseguida' : 'Por conseguir'}</small></figcaption></figure>`).join('')}</div>`;
export function ver(cual = vista) {
  vista = cual; $$('nav button').forEach((b) => b.dataset.v === cual ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const inicio = cual === 'inicio';
  $('main').hidden = $('#panel').hidden = !inicio; $('#otra').hidden = inicio;
  if (inicio) pintar(); else $('#otra').innerHTML = logros();
}
export function poner(nuevo) { if ($('#dialogo').open) $('#dialogo').close(); estado = nuevo; ver(); }
$('nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ver(b.dataset.v); });
ancho.addEventListener('change', () => { if (estado) poner(estado); });
