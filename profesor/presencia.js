// Cómo está cada alumno que practica ahora. La aplicación solo cuenta segundos; aquí se decide a qué se llama «parado» y «fuera».
export const PARADO = 60;      // sin tocar nada (Diego)
export const FUERA = 5;        // sin la página delante (Diego)
const AYUDA = 180;             // las ayudas se abren en otra ventana: hasta aquí se entiende que la está mirando
const SIN_SENAL = 50;          // avisa cada 20 segundos: si faltan dos avisos, se ha quedado sin conexión o se ha cerrado de golpe

const dura = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min`);

// null: practica con una versión que todavía no avisa.
export function comoEsta({ quieto, fuera, callado, ayuda, terminada }) {
  if (quieto === null || quieto === undefined) return null;
  if (terminada) return { clave: "terminado", texto: "Ha terminado" };
  if (fuera !== null && ayuda && fuera < AYUDA) return { clave: "trabajando", texto: "Con una ayuda" };
  if (fuera !== null && fuera >= FUERA) return { clave: "fuera", texto: `Fuera · ${dura(fuera)}` };
  if (fuera === null && callado >= SIN_SENAL) return { clave: "callado", texto: `Sin señal · ${dura(callado)}` };
  if (quieto >= PARADO) return { clave: "parado", texto: `Parado · ${dura(quieto)}` };
  return { clave: "trabajando", texto: "Trabajando" };
}

export function cuentaDe(estados) {
  const cuantos = (clave) => estados.filter((e) => e?.clave === clave).length;
  return [["trabajando", "trabajando", "trabajando"], ["parado", "parado", "parados"], ["fuera", "fuera", "fuera"], ["terminado", "ha terminado", "han terminado"], ["callado", "sin señal", "sin señal"]]
    .map(([clave, uno, varios]) => [clave, cuantos(clave), uno, varios]).filter(([, n]) => n).map(([clave, n, uno, varios]) => [clave, `${n} ${n === 1 ? uno : varios}`]);
}
