// Los monstruos en que acaba cada grupo de reglas. Dibujo propio; el movimiento está en estilo.css.
// `estado`: "" (tranquilo), "herido", "rie" o "vencido".
const boca = (y, ancho, dientes, retraso) => `<g class="boca" style="animation-delay:${retraso}s"><ellipse cx="100" cy="${y}" rx="${ancho}" ry="8.5" fill="#3a0820" stroke="#241630" stroke-width="2.5"/>
  <path d="${Array.from({ length: dientes }, (_, i) => { const x = 100 - ancho * 0.72 + (i * ancho * 1.44) / (dientes - 1); return `M${(x - 3.6).toFixed(1)} ${y - 7}l3.6 6.5 3.6-6.5z`; }).join("")}" fill="#fff"/>
  <ellipse cx="100" cy="${y + 5}" rx="${ancho * 0.45}" ry="3" fill="#ff7a9c"/></g>`;
const ojo = (x) => `<g class="ojo"><circle cx="${x}" cy="58" r="14" fill="#fff" stroke="#241630" stroke-width="2.5"/><circle class="pupila" cx="${x}" cy="60" r="6" fill="#241630"/></g>
  <path class="aspa" d="M${x - 7} 51l14 14m0-14l-14 14" stroke="#241630" stroke-width="4" stroke-linecap="round"/>`;

// Uno por grupo, cada cual de su color: piel, sombra, brazos y lunares.
const COLORES = { Y: ["#9a3fd6", "#6d1fa3", "#8a2fc9", "#c98af2"], XS: ["#1f9e8f", "#12695f", "#188777", "#7fdccf"], XN: ["#d8503f", "#98291c", "#c03f2f", "#f7a598"], M: ["#3478d8", "#1f4f98", "#2a65bd", "#a5c8fa"] };
const NOMBRES = { Y: "del acorde", XS: "de los enlaces", XN: "de las quintas y octavas", M: "de la melodía" };

export const monstruo = (estado = "", cual = "Y") => { const [piel, sombra, brazo, lunar] = COLORES[cual]; return `<svg class="monstruo ${estado}" viewBox="0 0 200 200" role="img" aria-label="El monstruo ${NOMBRES[cual]}${estado === "vencido" ? ", vencido" : ""}">
  <ellipse cx="100" cy="190" rx="62" ry="6" fill="#241630" opacity=".18"/>
  <g class="bicho">
    <g class="brazo izq"><path d="M36 122Q8 118 12 88" fill="none" stroke="#241630" stroke-width="17" stroke-linecap="round"/><path d="M36 122Q8 118 12 88" fill="none" stroke="${brazo}" stroke-width="12" stroke-linecap="round"/><path d="M5 84l1-9M12 81V72M19 84l2-9" stroke="#241630" stroke-width="4" stroke-linecap="round"/></g>
    <g class="brazo der"><path d="M164 122Q192 118 188 88" fill="none" stroke="#241630" stroke-width="17" stroke-linecap="round"/><path d="M164 122Q192 118 188 88" fill="none" stroke="${brazo}" stroke-width="12" stroke-linecap="round"/><path d="M181 84l-2-9M188 81V72M195 84l1-9" stroke="#241630" stroke-width="4" stroke-linecap="round"/></g>
    <path d="M62 178q-6 12-18 11h30l4-9zM138 178q6 12 18 11h-30l-4-9z" fill="${sombra}" stroke="#241630" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M66 36L58 6q20 4 18 14q-4-5-13-5M134 36L142 6q-20 4-18 14q4-5 13-5" fill="#ffd45c" stroke="#241630" stroke-width="3" stroke-linejoin="round"/>
    <path d="M100 24C52 24 34 60 34 108S52 184 100 184s66-28 66-76S148 24 100 24z" fill="${piel}" stroke="#241630" stroke-width="3"/>
    <path d="M56 130q4 40 44 43 40-3 44-43 4 48-44 50-48-2-44-50z" fill="${sombra}" opacity=".45"/>
    <g fill="${lunar}"><circle cx="52" cy="92" r="4"/><circle cx="47" cy="106" r="2.6"/><circle cx="149" cy="96" r="4.4"/><circle cx="153" cy="110" r="2.4"/><circle cx="100" cy="34" r="3.4"/></g>
    ${ojo(78)}${ojo(122)}
    <path class="ceja" d="M60 42l28 7M140 42l-28 7" stroke="#241630" stroke-width="5" stroke-linecap="round"/>
    ${boca(89, 21, 4, 0)}${boca(111, 27, 5, -0.35)}${boca(133, 31, 6, -0.7)}${boca(156, 27, 5, -1.05)}
  </g>
  <g class="estrellas" fill="#ffd45c" stroke="#241630" stroke-width="1.5"><path d="M60 14l3 7 7 .6-5.4 4.8 1.8 7-6.400-3.900-6.400 3.900 1.800-7-5.400-4.800 7-.6z"/><path d="M100 2l3 7 7 .6-5.400 4.800 1.800 7-6.400-3.900-6.400 3.900 1.800-7-5.400-4.800 7-.6z"/><path d="M140 14l3 7 7 .6-5.400 4.800 1.800 7-6.400-3.900-6.400 3.900 1.800-7-5.400-4.800 7-.6z"/></g>
</svg>`; };
