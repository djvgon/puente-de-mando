// El acorde, con un sonido sencillo hecho en el navegador.
let contexto;
// `despues`: segundos de espera, para el segundo acorde de un enlace o las notas de una melodía. `largo`: lo que dura, si no es un acorde.
export async function tocar(midi, despues = 0, largo = 2.6) {
  contexto ??= new (window.AudioContext ?? window.webkitAudioContext)();
  await contexto.resume();
  const cuando = contexto.currentTime + 0.05 + despues, salida = contexto.createDynamicsCompressor();
  salida.connect(contexto.destination);
  for (const m of midi) {
    const hz = 440 * 2 ** ((m - 69) / 12);
    [1, 0.45, 0.22, 0.1, 0.05].forEach((fuerza, i) => {
      const o = contexto.createOscillator(), g = contexto.createGain(), dura = largo / (1 + i * 0.5);
      o.frequency.value = hz * (i + 1);
      g.gain.setValueAtTime(0, cuando);
      g.gain.linearRampToValueAtTime(fuerza * 0.16, cuando + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0004, cuando + dura);
      o.connect(g).connect(salida);
      o.start(cuando); o.stop(cuando + dura);
    });
  }
}
