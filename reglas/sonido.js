// Acordes y melodías, con el piano de Armonizar y sus mismos ajustes de final y sala; el volumen, el doble, porque aquí quedaba bajo (Diego, 30-XII-2026).
let contexto, sonando = null, vez = 0, visto = null;
const nuevo = () => { contexto?.close?.()?.catch?.(() => {}); visto = null; contexto = new (window.AudioContext ?? window.webkitAudioContext)(); };
const enMarcha = () => contexto.state === "running";

// Corta lo que esté sonando, con una bajada muy corta para que no chasquee.
export function callar() {
  vez++;
  if (!sonando) return;
  const { salida, fuentes } = sonando, ya = contexto.currentTime;
  sonando = null;
  salida.gain.setValueAtTime(1, ya); salida.gain.linearRampToValueAtTime(0, ya + 0.03);
  for (const o of fuentes) o.stop(ya + 0.04);
}
// El iPhone para el sonido al bloquearse, al cambiar de aplicación o con una llamada, y a veces no lo reanuda, o dice que sigue y el reloj no anda.
// En esos casos se empieza de nuevo. Todo lo que se puede, sin esperar: el iPhone solo deja sonar en el momento del toque.
async function despertar() {
  const parado = visto && enMarcha() && performance.now() - visto.hora > 500 && contexto.currentTime === visto.reloj;
  if (!contexto || contexto.state === "closed" || parado) nuevo();
  for (const intento of [0, 1]) {
    if (!enMarcha()) await Promise.race([contexto.resume().catch(() => {}), new Promise((sigue) => setTimeout(sigue, 400))]);
    if (enMarcha() || intento) return;
    nuevo();
  }
}
// El piano se baja una sola vez, al entrar en el primer cuestionario, y se deja listo antes de que haga falta.
let piano = null, bajada = null, intentos = 0;
export const preparar = () => bajada ??= (async () => {
  const { default: muestras } = await import(`./piano.js${intentos++ ? `?${intentos}` : ""}`), Aparte = window.OfflineAudioContext ?? window.webkitOfflineAudioContext, c = new Aparte(1, 1, 44100);
  piano = await Promise.all(Object.entries(muestras).map(async ([midi, texto]) => {
    const bytes = Uint8Array.from(atob(texto), (x) => x.charCodeAt(0)), son = await new Promise((bien, mal) => { c.decodeAudioData(bytes.buffer, bien, mal); });
    // Todas igual de fuertes: se mide la energía entre 0,05 y 1,5 segundos.
    const d = son.getChannelData(0), a = Math.floor(0.05 * son.sampleRate), z = Math.min(d.length, Math.floor(1.5 * son.sampleRate));
    let e = 0; for (let i = a; i < z; i++) e += d[i] * d[i];
    return { midi: Number(midi), son, norma: Math.min(8, 0.12 / (Math.sqrt(e / Math.max(1, z - a)) || 0.1)) };
  }));
})().catch(() => { bajada = null; });

// La salida, con el eco de una sala. Una por contexto: si el iPhone obliga a empezar de nuevo, se rehace.
const mesas = new WeakMap(), SALA = 0.25;
function mesaDe(c) {
  if (mesas.has(c)) return mesas.get(c);
  const freno = c.createDynamicsCompressor(), maestro = c.createGain(), sala = c.createConvolver(), sr = c.sampleRate, eco = c.createBuffer(2, 3 * sr, sr), antes = Math.floor(0.025 * sr);
  freno.threshold.value = -16; freno.knee.value = 10; freno.ratio.value = 2.5; freno.attack.value = 0.01; freno.release.value = 0.3;
  maestro.gain.value = 1.8; maestro.connect(freno); freno.connect(c.destination);
  for (const d of [0, 1].map((x) => eco.getChannelData(x))) for (let i = antes, y = 0; i < d.length; i++) d[i] = y += 0.32 * ((Math.random() * 2 - 1) * Math.exp(-(i - antes) / sr * 2.6) - y);
  sala.buffer = eco; sala.connect(maestro);
  mesas.set(c, { maestro, sala });
  return mesas.get(c);
}
// Suena una cosa cada vez: lo nuevo corta lo anterior, y de varios toques seguidos solo vale el último.
// `golpes`: [notas, segundos de espera, lo que dura, fuerza], uno por cada acorde de un enlace o cada nota de una melodía.
// Sin decir la fuerza, la nota de arriba suena algo más que la del bajo, y las de en medio, menos.
const APAGARSE = 0.5;       // de lo que dura, lo que tarda en irse apagando después de soltar la tecla
function abrirSalida() {
  const c = contexto, { maestro, sala } = mesaDe(c), salida = c.createGain(), seca = c.createGain(), humeda = c.createGain(), empieza = c.currentTime + 0.05;
  visto = { hora: performance.now(), reloj: c.currentTime };
  seca.gain.value = 1 - SALA / 2; humeda.gain.value = SALA;
  salida.connect(seca); seca.connect(maestro); salida.connect(humeda); humeda.connect(sala);
  return { c, salida, empieza, fuentes: [] };
}
export async function tocar(golpes) {
  callar();
  const mia = vez;
  await despertar();
  await preparar();
  if (mia !== vez || !piano || !enMarcha()) return;
  const { c, salida, empieza, fuentes } = abrirSalida();
  for (const [midi, despues = 0, largo = 2.6, fuerza] of golpes) for (const m of midi) {
    const parte = fuerza ?? (m >= Math.max(...midi) ? 1 : m <= Math.min(...midi) ? 0.8 : 0.65), t = piano.reduce((x, y) => (Math.abs(y.midi - m) < Math.abs(x.midi - m) ? y : x));
    const o = c.createBufferSource(), g = c.createGain(), cuando = empieza + despues, suelta = cuando + Math.max(largo - APAGARSE, 0.1), nivel = 0.148 * t.norma * parte;
    o.buffer = t.son; o.playbackRate.value = 2 ** ((m - t.midi) / 12);
    g.gain.setValueAtTime(0, cuando); g.gain.linearRampToValueAtTime(nivel, cuando + 0.004);
    g.gain.setValueAtTime(nivel, suelta); g.gain.setTargetAtTime(0, suelta, 0.225);
    o.connect(g); g.connect(salida);
    o.start(cuando); o.stop(suelta + 2.2);
    fuentes.push(o);
  }
  sonando = { salida, fuentes };
}

// Flauta y oboe a distancia de octava, en su orden o cruzados (Diego, 31-XII-2026): primero la flauta, luego el oboe y luego los dos. En las muestras,
// la flauta grave se oye más que el oboe, al revés que de verdad (Diego): `NIVEL` la baja 8 dB y sube el oboe 2,6. Se bajan la primera vez que se pide.
const PAREJAS = { orden: { flauta: 86, oboe: 74 }, cruce: { flauta: 60, oboe: 72 } }, FUERZA = 0.7,
  NIVEL = { flauta60: 0.4, oboe72: 1.35 };
let vientos = null;
const bajarVientos = () => vientos ??= import("./instrumentos.js").then(async ({ default: muestras }) => {
  const Aparte = window.OfflineAudioContext ?? window.webkitOfflineAudioContext, c = new Aparte(1, 1, 44100), hecho = {};
  for (const [quien, notas] of Object.entries(muestras)) for (const [midi, texto] of Object.entries(notas))
    hecho[quien + midi] = await new Promise((bien, mal) => { c.decodeAudioData(Uint8Array.from(atob(texto), (x) => x.charCodeAt(0)).buffer, bien, mal); });
  return hecho;
}).catch((e) => { vientos = null; throw e; });
export async function tocarPareja(cual) {
  callar();
  const mia = vez;
  await despertar();
  const sonidos = await bajarVientos();
  if (mia !== vez || !enMarcha()) return;
  const { c, salida, empieza, fuentes } = abrirSalida(), { flauta, oboe } = PAREJAS[cual];
  for (const [son, despues, largo] of [[`flauta${flauta}`, 0, 1.3], [`oboe${oboe}`, 1.7, 1.3], [`flauta${flauta}`, 3.4, 2.4], [`oboe${oboe}`, 3.4, 2.4]]) {
    const o = c.createBufferSource(), g = c.createGain(), cuando = empieza + despues, suelta = cuando + largo, fuerza = FUERZA * (NIVEL[son] ?? 1);
    o.buffer = sonidos[son]; g.gain.setValueAtTime(fuerza, cuando); g.gain.setValueAtTime(fuerza, suelta); g.gain.linearRampToValueAtTime(0, suelta + 0.25);
    o.connect(g); g.connect(salida); o.start(cuando); o.stop(suelta + 0.3); fuentes.push(o);
  }
  sonando = { salida, fuentes };
}
