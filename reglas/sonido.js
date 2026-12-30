// Acordes y melodías, con un sonido sencillo hecho en el navegador.
let contexto, sonando = null, vez = 0, visto = null;
const nuevo = () => { contexto?.close?.()?.catch?.(() => {}); visto = null; contexto = new (window.AudioContext ?? window.webkitAudioContext)(); };
const enMarcha = () => contexto.state === "running";

// Corta lo que esté sonando, con una bajada muy corta para que no chasquee.
export function callar() {
  vez++;
  if (!sonando) return;
  const { salida, osciladores } = sonando, ya = contexto.currentTime;
  sonando = null;
  salida.gain.setValueAtTime(1, ya); salida.gain.linearRampToValueAtTime(0, ya + 0.03);
  for (const o of osciladores) o.stop(ya + 0.04);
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
// Suena una cosa cada vez: lo nuevo corta lo anterior, y de varios toques seguidos solo vale el último.
// `golpes`: [notas, segundos de espera, lo que dura], uno por cada acorde de un enlace o cada nota de una melodía.
export async function tocar(golpes) {
  callar();
  const mia = vez;
  await despertar();
  if (mia !== vez || !enMarcha()) return;
  const c = contexto, salida = c.createGain(), compresor = c.createDynamicsCompressor(), osciladores = [], empieza = c.currentTime + 0.05;
  visto = { hora: performance.now(), reloj: c.currentTime };
  salida.connect(compresor); compresor.connect(c.destination);
  for (const [midi, despues = 0, largo = 2.6] of golpes) for (const m of midi) {
    const hz = 440 * 2 ** ((m - 69) / 12), cuando = empieza + despues;
    [1, 0.45, 0.22, 0.1, 0.05].forEach((fuerza, i) => {
      const o = c.createOscillator(), g = c.createGain(), dura = largo / (1 + i * 0.5);
      o.frequency.value = hz * (i + 1);
      g.gain.setValueAtTime(0, cuando);
      g.gain.linearRampToValueAtTime(fuerza * 0.16, cuando + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0004, cuando + dura);
      o.connect(g).connect(salida);
      o.start(cuando); o.stop(cuando + dura);
      osciladores.push(o);
    });
  }
  sonando = { salida, osciladores };
}
