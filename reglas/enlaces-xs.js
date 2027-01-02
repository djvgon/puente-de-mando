// Las reglas XS: lo que hay que hacer al enlazar dos acordes. Escribe enlaces que las cumplen, o que incumplen una sola, y lo explica.
// De las tendenciales se miran la duplicación y la resolución; la preparación (XS4a) queda para el contrapunto (Diego).
// Los códigos (XS1, XS4c…) son los de la Pauta de corrección de Diego.
import { nota } from "./acordes.js";
import { alguno, analizar, cantable, conjunto, pasos, posiciones, SIGUE, TEXTURAS, TONALIDADES } from "./enlaces.js";

// No mantener una nota común, o dar un salto que se podía evitar, no es un error: se podía hacer mejor (Diego, 31-XII-2026). Se pregunta así.
export const TIPOS_XS = {
  correcto: { respuesta: null },
  comun_perdida: { respuesta: "Alguna nota común se podría haber mantenido.", titulo: "Alguna nota común se podría haber mantenido", consejo: true, pregunta: "Sí, alguna se podría haber mantenido. ¿Qué voz la tenía?" },
  salto: { respuesta: "Una voz se mueve más de una tercera, y se podría mover menos.", titulo: "Una voz se mueve más de una tercera, y se podría mover menos", consejo: true, pregunta: "Sí, una voz se mueve más de una tercera. ¿Cuál?" },
  sin_resolver: { respuesta: "Una nota tendencial no resuelve.", titulo: "Una nota tendencial no resuelve", pregunta: "Sí, una nota tendencial no resuelve. ¿Qué voz la tiene?" },
  duplicada: { respuesta: "Una nota tendencial está duplicada.", titulo: "Una nota tendencial está duplicada", pregunta: "Sí, una nota tendencial está duplicada. ¿Qué dos voces la tienen?" },
};
// `siBien`: en su cuestionario, la otra respuesta. `sola`: ahí no se mezclan repasos, porque esa respuesta no valdría para ellos.
export const REGLAS_XS = {
  comunes: { titulo: "Mantener las notas comunes", codigo: "XS1", tipos: ["comun_perdida"], sola: true, siBien: "Se mantienen todas las notas comunes.", pregunta: "¿Se mantienen todas las notas comunes?",
    regla: "Si una nota es común a dos acordes, lo más fácil es mantenerla en la misma voz: se queda inmóvil en ese sonido, ni sube ni baja.",
    casos: [["", "XS·coro·DoM·67-64-60-48·67-62-59-55"], ["<b>Se podría haber mantenido:</b>", "XS·coro·DoM·67-64-60-48·71-67-62-43", 67]],
    motivo: '<span class="porque"><b>¿Por qué?</b> Es lo más fácil para los intérpretes, y así el enlace suena bien aunque no tengan mucha experiencia.</span>',
    aviso: "Busca las notas que están en los dos acordes, una o dos: ¿sigue cada una en su voz?" },
  cercanas: { titulo: "Movimientos pequeños en las voces", codigo: "XS2", tipos: ["salto"], sola: true, siBien: "Ninguna de las tres voces de arriba se podría mover menos.", pregunta: "¿Alguna voz de arriba se podría mover menos?", pide: "Identifica movimientos melódicos innecesarios.",
    regla: "Cada voz va a una nota cercana: se queda donde está, o se mueve por grado conjunto o, como mucho, de tercera.",
    casos: [["", "XS·coro·DoM·72-64-55-48·72-65-57-41"], ["<b>Podría haber ido más cerca:</b>", "XS·coro·DoM·72-67-64-48·72-65-57-53", 65], ["<b>Excepción:</b> El bajo sí puede saltar.", "XS·coro·DoM·67-64-60-48·67-62-59-55", null, "bajo"]],
    motivo: '<span class="porque"><b>¿Por qué?</b> Los movimientos pequeños son más fáciles de cantar y de tocar.</span>',
    aviso: "Mira la soprano, la contralto y el tenor. El bajo no cuenta: sí puede saltar." },
  tendenciales: { titulo: "Notas tendenciales", codigo: "XS4", tipos: ["sin_resolver", "duplicada"], pregunta: "¿Están bien llevadas todas las notas tendenciales?",
    regla: "La sensible y la séptima del acorde de dominante tienen movimiento melódico obligado.",
    casos: [["<b>La sensible</b> sube a la tónica.", "XS·coro·DoM·67-62-59-55·67-64-60-48"], ["<b>La séptima</b> baja una segunda.", "XS·coro·DoM·67-65-59-55·67-64-60-48"],
      ["<b>Excepción:</b> La sensible puede no subir si otra voz da la tónica en la que debía resolver.", "XS·coro·DoM·62-59-53-43·60-57-52-45"], ["<b>Lo que no hay que hacer:</b> duplicarlas.", "XS·coro·DoM·76-64-60-45·74-67-59-47"]],
    motivo: '<span class="porque"><b>¿Por qué no se duplica la sensible?</b> Su afinación es móvil: si la llevan dos, tienen que escucharse y ajustarse entre sí para que el acorde suene afinado. Si la lleva una sola voz, es más fácil.</span>',
    aviso: "¿Hay alguna duplicada? ¿Resuelven?" },
};

const sensibleDe = (tono) => (tono.grados[0].clase + 11) % 12;
const clase = (n) => n.midi % 12, ARRIBA = [0, 1, 2];

// Las notas tendenciales de un acorde, si es la dominante (V o V7): qué voces llevan la sensible y cuáles la séptima.
function tendencialesDe(tono, acorde) {
  const g = tono.grados, v = g[4].clase, sensible = sensibleDe(tono), septima = g[3].clase, clases = acorde.map(clase);
  if (!clases.includes(v) || !clases.includes(sensible) || !clases.every((c) => [v, sensible, g[1].clase, septima].includes(c))) return null;
  const voces = (c) => [0, 1, 2, 3].filter((i) => clases[i] === c);
  return { sensible: voces(sensible), septima: voces(septima) };
}

// Cómo se cifra un acorde, a la manera de Diego: el grado siempre en mayúscula, y nada si está en estado fundamental.
// Las cifras se llaman como en Armonizar: «7+» es el 7 con el + debajo, y «65d», el 6/5 con el 5 tachado.
export function cifrar(tono, acorde) {
  const g = tono.grados, clases = acorde.map(clase), bajo = clases[3], dominante = tendencialesDe(tono, acorde);
  const conSensible = clases.includes(sensibleDe(tono));         // en menor, el VII lleva la sensible
  const tres = (n) => [n, n + 2, n + 4].map((x) => (conSensible && x % 7 === 6 ? sensibleDe(tono) : g[x % 7].clase));
  const grado = dominante ? 4 : [0, 1, 2, 3, 4, 5, 6].find((n) => clases.every((c) => tres(n).includes(c)));
  if (!dominante) return { grado: ROMANOS[grado], cifra: ["", "6", "64"][tres(grado).indexOf(bajo)] };
  const inversion = [g[4].clase, sensibleDe(tono), g[1].clase, g[3].clase].indexOf(bajo);
  return { grado: "V", cifra: dominante.septima.length ? ["7+", "65d", "+6", "+4"][inversion] : [tono.modo === "m" ? "♯" : "", "6", "64"][inversion] };
}
const ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII"];

// Todo lo que incumple un enlace. `dudoso`: algo que se podría discutir, y que no debe salir en una pregunta.
export function analizarXS(tono, a, b) {
  const errores = [], comunes = [...new Set(a.map(clase))].filter((c) => b.some((n) => clase(n) === c)), quieta = (v) => a[v].midi === b[v].midi;
  const deLas = (acorde, t, i) => (t ? ["sensible", "septima"].flatMap((que) => t[que].map((v) => ({ que, acorde: i, v }))) : []);
  const uno = tendencialesDe(tono, a), dos = tendencialesDe(tono, b), tendenciales = [...deLas(a, uno, 0), ...deLas(b, dos, 1)];
  let dudoso = Boolean(uno && dos);

  // XS1. Si la nota la tiene solo el bajo, o la guarda una voz y otra la suelta, no está claro. El bajo la guarda aunque cambie de octava (Diego, 31-XII-2026).
  const mantienen = [];
  for (const c of comunes) {
    const tienen = ARRIBA.filter((v) => clase(a[v]) === c), quedan = tienen.filter(quieta);
    mantienen.push(...quedan);
    if (quedan.length === tienen.length && tienen.length) continue;
    if (tienen.length !== 1 || (clase(a[3]) === c && clase(b[3]) === c)) dudoso = true; else errores.push({ tipo: "comun_perdida", voces: tienen });
  }
  // XS2
  const saltan = ARRIBA.filter((v) => pasos(a[v], b[v]) > 2);
  if (saltan.length) errores.push({ tipo: "salto", voces: saltan });
  // El bajo que va con la soprano (XS3) no es un error: depende de la melodía (Diego, 26-XII-2026).
  // XS4
  const indirectas = [];
  if (uno) for (const { que, v } of deLas(a, uno, 0)) {
    const bien = quieta(v) || (que === "sensible" ? b[v].midi === a[v].midi + 1 : b[v].paso === a[v].paso - 1);
    // Resolución indirecta: la sensible no sube, pero otra voz da la tónica donde tendría que resolver, a la misma altura. En otra octava no vale (Diego).
    const en = !bien && (que === "sensible" ? [0, 1, 2, 3].filter((w) => w !== v && b[w].midi === a[v].midi + 1) : [0, 1, 2, 3].filter((w) => w !== v && b[w].paso === a[v].paso - 1));
    if (!bien && que === "sensible" && en.length) { indirectas.push({ v, en: en[0] }); continue; }
    if (!bien && en.length) { dudoso = true; continue; }
    // La sensible, en una voz interior, puede bajar a la quinta de la tónica; y en el V4/3–I6 la séptima a veces sube.
    if (!bien && (que === "sensible" ? [1, 2].includes(v) && clase(b[v]) === tono.grados[4].clase : clase(a[3]) === tono.grados[1].clase)) dudoso = true;
    else if (!bien) errores.push({ tipo: "sin_resolver", voces: [v], que });
  }
  for (const t of [uno, dos]) for (const que of ["sensible", "septima"]) if (t?.[que].length > 1) { if (t === uno) dudoso = true; errores.push({ tipo: "duplicada", voces: t[que], que }); }
  // La preparación no se pregunta, pero tampoco se enseña mal: a la séptima, que es disonancia, nunca se llega por salto (Diego).
  if (dos?.septima.some((v) => !quieta(v) && !conjunto(a[v], b[v]))) dudoso = true;
  return { errores, dudoso, tendenciales, indirectas, mantienen, comunes };
}

// ---------- Escribir enlaces ----------
const montar = (tono, textura, a, b, r, mas = {}) => ({
  familia: "XS", id: `XS·${textura}·${tono.id}·${a.map((x) => x.midi).join("-")}·${b.map((x) => x.midi).join("-")}`, tono, textura, acordes: [a, b],
  tipo: r.errores[0]?.tipo ?? "correcto", voces: r.errores[0]?.voces ?? [], que: r.errores[0]?.que ?? null, tendenciales: r.tendenciales, indirectas: r.indirectas, mantienen: r.mantienen, comunes: r.comunes, debia: null, ...mas });

// Mira un enlace con las dos familias de reglas: además de lo suyo, no puede haber nada de lo que miran las XN.
function mirar(tono, a, b) {
  const r = analizarXS(tono, a, b), xn = analizar(a, b, { sensible: sensibleDe(tono) });
  return r.dudoso || xn.dudoso || xn.errores.length || xn.admitidas.length || !cantable(a, b, { mismoAcorde: false, sensible: null }) ? null : r;
}

// A qué nota debía ir la voz que falla. Si no hay ningún enlace bueno en el que vaya mejor, no es un error de quien escribe.
function mejor(tono, a, b, { tipo, voces: [v], que }, buenos) {
  if (tipo === "duplicada") return {};
  if (tipo === "sin_resolver") { const n = que === "sensible" ? tono.grados[0] : tono.grados[2], salto = que === "sensible" ? 1 : a[v].midi % 12 === (n.clase + 1) % 12 ? -1 : -2; return { v, nota: nota(tono, a[v].midi + salto) }; }
  const c = buenos.filter((x) => (tipo === "comun_perdida" ? x[v].midi === a[v].midi : pasos(a[v], x[v]) <= 2)).sort((x, y) => pasos(a[v], x[v]) - pasos(a[v], y[v]))[0];
  return c ? { v, nota: c[v] } : null;
}

// El segundo acorde entero, bien escrito, con esa voz en la nota a la que debía ir (Diego, 31-XII-2026): al cambiar una, suelen cambiar las demás. El mismo
// acorde, si puede ser con el mismo bajo, sin ningún error, y el que menos mueve las voces. Siempre sale el mismo, también al volver a una pregunta guardada.
function arreglo(tono, textura, a, b, v, midi) {
  const suyas = [...new Set(b.map(clase))].sort().join(), caben = [];
  for (let g = 1; g <= 7; g++) for (const septima of g === 5 ? [false, true] : [false]) for (const inversion of septima ? [0, 1, 2, 3] : [0, 1]) for (const x of posiciones(tono, g, inversion, textura, { septima })) {
    if (x[v].midi !== midi || [...new Set(x.map(clase))].sort().join() !== suyas) continue;
    const r = mirar(tono, a, x);
    if (r && !r.errores.length) caben.push([(clase(x[3]) !== clase(b[3])) * 1000 + (x[3].midi !== b[3].midi) * 12 + ARRIBA.reduce((t, w) => t + pasos(a[w], x[w]), 0), x]);
  }
  return caben.sort(([p], [q]) => p - q)[0]?.[1] ?? null;
}

// ¿Enseña algo de su regla un enlace correcto?
// En «Movimientos pequeños» se pregunta si alguna voz se podría mover menos (Diego, 31-XII-2026): si está bien, cada una va a la nota del acorde que le queda
// más cerca.
const masCerca = (a, b, v) => { const suyas = new Set(b.map((n) => n.paso % 7)); let d = 0; while (!suyas.has((a[v].paso + d) % 7) && !suyas.has((a[v].paso - d + 70) % 7)) d++; return pasos(a[v], b[v]) <= d; };
const sirve = { comunes: (r) => r.mantienen.length, cercanas: (r, a, b) => ARRIBA.every((v) => masCerca(a, b, v)), tendenciales: (r) => r.tendenciales.length };

// Un enlace al azar del tipo pedido. `foco`: la regla que se practica, para que en los correctos haya algo suyo que mirar.
export function generarEnlaceXS({ tipo, foco = null, textura = null, vistos = new Set(), azar = Math.random }) {
  const regla = tipo === "correcto" ? foco ?? alguno(Object.keys(REGLAS_XS), azar) : Object.keys(REGLAS_XS).find((c) => REGLAS_XS[c].tipos.includes(tipo)), dominante = regla === "tendenciales";
  // Uno de cada ocho correctos, más o menos, lleva la resolución indirecta; y falla tanto la sensible como la séptima, y no siempre en el bajo.
  const indirecta = azar() < 0.12, falla = azar() < 0.5 ? "sensible" : "septima", enElBajo = azar() < 0.3;
  for (let vez = 0; vez < 4000; vez++) {
    const x = textura ?? alguno(Object.keys(TEXTURAS), azar), tono = alguno(TONALIDADES, azar), sigue = SIGUE[tono.modo], inversion = () => Number(azar() < 0.3);
    const primero = dominante && (tipo === "sin_resolver" || (tipo === "correcto" && (indirecta || azar() < 0.6)));       // la dominante, primero o después
    const uno = primero ? 5 : Number(alguno(Object.keys(sigue).filter((g) => (dominante ? sigue[g].includes(5) && g !== "3" : !["3", "7"].includes(g))), azar));
    const otro = primero ? alguno([1, 1, 6], azar) : dominante ? 5 : alguno(sigue[uno].filter((g) => g !== 3 && g !== 7), azar), septima = dominante && azar() < 0.7;
    const poner = (g) => { const s = septima && g === 5; return posiciones(tono, g, s ? alguno([0, 0, 0, 1, 2, 3], azar) : inversion(), x, { septima: s, duplicar: tipo === "duplicada" && g === 5 }); };
    const a = alguno(poner(uno), azar);
    if (!a) continue;
    const segundos = poner(otro).map((b) => [b, mirar(tono, a, b)]).filter(([, r]) => r), buenos = segundos.filter(([, r]) => !r.errores.length).map(([b]) => b);
    const caben = [];
    for (const [b, r] of segundos) {
      if (tipo === "correcto") { if (!r.errores.length && sirve[regla](r, a, b) && (!primero || vez > 2000 || indirecta === r.indirectas.length > 0)) caben.push([b, r, null]); continue; }
      if (r.errores.length !== 1 || r.errores[0].tipo !== tipo || r.errores[0].voces.length !== (tipo === "duplicada" ? 2 : 1)) continue;
      if (tipo === "sin_resolver" && (r.errores[0].que !== falla || (r.errores[0].voces[0] === 3) !== enElBajo) && vez < 2000) continue;
      const debia = mejor(tono, a, b, r.errores[0], buenos);
      if (debia) caben.push([b, r, debia.nota ? debia : null]);
    }
    if (!caben.length) continue;
    const [b, r, debia] = alguno(caben, azar), entero = debia && arreglo(tono, x, a, b, debia.v, debia.nota.midi), hallado = montar(tono, x, a, b, r, { debia: debia && { ...debia, acorde: entero }, foco: regla });
    if (debia && !entero) continue;
    if (!vistos.has(hallado.id)) return hallado;
  }
  return null;
}

// `cual`: a qué nota debía ir la voz que falla, si se sabe.
export function reconstruirEnlaceXS(id, cual = null) {
  const [, textura, nombre, ...dos] = id.split("·"), tono = TONALIDADES.find((t) => t.id === nombre), [a, b] = dos.map((x) => x.split("-").map((m) => nota(tono, Number(m)))), r = analizarXS(tono, a, b);
  return montar(tono, textura, a, b, r, { foco: Object.keys(REGLAS_XS).find((c) => REGLAS_XS[c].tipos.includes(r.errores[0]?.tipo)) ?? null, debia: cual && { v: r.errores[0].voces.at(-1), nota: nota(tono, cual), acorde: arreglo(tono, textura, a, b, r.errores[0].voces.at(-1), Number(cual)) } });
}

// ---------- Lo que dice el globo ----------
const LA_VOZ = ["la soprano", "la contralto", "el tenor", "el bajo"], EL = { sensible: "la sensible", septima: "la séptima" };
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1), lista = (x) => x.join(", ").replace(/, ([^,]*)$/, " y $1");
const nombre = (e, i, v) => e.acordes[i][v].sinOctava;

// El bajo también puede guardar la nota común: en el mismo sitio («quieto») o en otra octava, que vale igual (Diego, 31-XII-2026).
export const bajoComun = ({ acordes: [a, b] }) => (clase(a[3]) !== clase(b[3]) ? null : a[3].midi === b[3].midi ? "quieto" : "octava");

export function explicarEnlaceXS(e) {
  const [a, b] = e.acordes, [v, w] = e.voces, hasta = v === undefined ? "" : nombre(e, 1, v);
  switch (e.tipo) {
    case "comun_perdida": return `El ${nombre(e, 0, v)} está en los dos acordes. Lo tenía ${LA_VOZ[v]}, y ahí se podía haber quedado.${e.mantienen.length ? ` El ${nombre(e, 0, e.mantienen[0])} sí se mantiene.` : ""}`;
    case "salto": return `${mayuscula(LA_VOZ[v])} salta de ${nombre(e, 0, v)} a ${hasta}${e.debia ? `, y tenía más cerca el ${e.debia.nota.sinOctava}` : ""}.`;
    case "sin_resolver": return `${mayuscula(EL[e.que])} (${nombre(e, 0, v)}) debe ${e.que === "sensible" ? "subir" : "bajar"} a ${nombreGrado(e.tono, e.que === "sensible" ? 0 : 2)}, y ${LA_VOZ[v]} va a ${hasta}.`;
    case "duplicada": return `${mayuscula(EL[e.que])} (${hasta}) la tienen ${LA_VOZ[v]} y ${LA_VOZ[w]}. Solo puede llevarla una voz.`;
  }
  if (e.foco === "tendenciales" && e.tendenciales.length) {
    const ellas = e.tendenciales.map(({ que, acorde, v: t }) => `${EL[que]} (${nombre(e, acorde, t)})`);
    if (e.tendenciales[0].acorde === 1) return `${mayuscula(lista(ellas))} ${ellas.length > 1 ? "están" : "está"} una sola vez.`;
    const indirecta = e.indirectas[0];
    if (indirecta) return `La sensible (${nombre(e, 0, indirecta.v)}) no sube en su voz, pero resuelve indirectamente: el ${nombre(e, 1, indirecta.en)} lo da ${LA_VOZ[indirecta.en]}.`;
    return `${mayuscula(lista(e.tendenciales.map(({ v: t }, i) => (a[t].midi === b[t].midi ? `${ellas[i]} se mantiene` : `${ellas[i]} ${b[t].midi > a[t].midi ? "sube" : "baja"} a ${nombre(e, 1, t)}`))))}.`;
  }
  const comunes = [...new Set(e.mantienen.map((t) => nombre(e, 0, t)))];
  if (e.foco === "comunes") return `${comunes.length > 1 ? `Las notas comunes (${lista(comunes)}) se quedan en su voz` : `La nota común (${comunes[0]}) se queda en su voz`}.${bajoComun(e) === "octava" ? ` El bajo cambia de octava, pero sigue haciendo ${nombre(e, 1, 3)}: también se mantiene.` : ""}`;
  return "Cada una de las voces de arriba va a la nota del acorde que le queda más cerca.";
}
const nombreGrado = (tono, g) => { const midi = 60 + tono.grados[g].clase; return nota(tono, midi).sinOctava; };

// En un enlace correcto, lo que hay que mirar para ver que no está el error marcado.
export function enfocar(e, marcada) {
  const c = Object.keys(REGLAS_XS).find((x) => REGLAS_XS[x].tipos.includes(marcada));
  return e.tipo === "correcto" && c ? { ...e, foco: sirve[c](e, ...e.acordes) ? c : null } : e;
}
// Cuando el enlace está bien y se ha marcado un error: por qué ese error no está.
export function descartarEnlaceXS(e, marcada) {
  const comunes = [...new Set(e.mantienen.map((t) => nombre(e, 0, t)))], [a, b] = e.acordes;
  switch (marcada) {
    case "comun_perdida": return comunes.length ? explicarEnlaceXS({ ...e, foco: "comunes" }) : "Estos dos acordes no tienen ninguna nota común.";
    case "salto": return e.foco === "cercanas" ? "Cada una de las voces de arriba va a la nota del acorde que le queda más cerca. El bajo sí puede saltar." : "Ninguna de las tres voces de arriba se mueve más de una tercera. El bajo sí puede saltar.";
  }
  if (!e.tendenciales.length) return "Ninguno de los dos acordes es la dominante: no hay notas tendenciales.";
  if (marcada === "duplicada") return `${mayuscula(lista(e.tendenciales.map(({ que, acorde, v }) => `${EL[que]} (${nombre(e, acorde, v)}) solo la tiene ${LA_VOZ[v]}`)))}.`;
  if (e.tendenciales[0].acorde === 1) return "La dominante es el segundo acorde: sus notas tendenciales resolverán en el siguiente.";
  return explicarEnlaceXS({ ...e, foco: "tendenciales" });
}
