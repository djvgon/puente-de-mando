// Las seis reglas Y: escribe acordes, dice qué regla rompe cada uno y lo explica.
// Las alturas van en MIDI y las octavas se nombran como en el libro: do3 es el do central (60).

export const VOCES = ["soprano", "contralto", "tenor", "bajo"];
const LA_VOZ = ["la soprano", "la contralto", "el tenor", "el bajo"];
export const TESITURA = [[60, 81], [53, 74], [48, 69], [41, 62]];
export const TEXTO_TESITURA = ["do3–la4", "fa2–re4", "do2–la3", "fa1–re3"];
// Las zonas de cada voz, en pasos (do3 = 21): de fuera adentro, extremas, practicable y registro central.
// Son de Diego: contralto, una quinta más grave que la soprano; tenor, una octava; bajo, una quinta más grave que el tenor.
// Van por nombre de nota: el tope practicable de contralto y bajo es si, natural, mientras él no diga otra cosa.
export const ZONAS = [21, 17, 14, 10].map((grave) => ({ extremas: [grave, grave + 12], practicable: [grave + 2, grave + 10], central: [grave + 4, grave + 8] }));
export const nombrePaso = (paso) => LETRAS[paso % 7] + Math.floor(paso / 7);
const REBASE = [5, 4, 4, 5];           // cuánto se sale una voz, como mucho, en los errores de tesitura

const LETRAS = ["do", "re", "mi", "fa", "sol", "la", "si"], NATURAL = [0, 2, 4, 5, 7, 9, 11];
const ESCALA = { M: [0, 2, 4, 5, 7, 9, 11], m: [0, 2, 3, 5, 7, 8, 10] };
export const TRIADAS = [
  ["DoM", "Do mayor", 0, "M"], ["SolM", "Sol mayor", 7, "M"], ["ReM", "Re mayor", 2, "M"], ["FaM", "Fa mayor", 5, "M"], ["SibM", "Si♭ mayor", 10, "M"],
  ["Lam", "La menor", 9, "m"], ["Mim", "Mi menor", 4, "m"], ["Sim", "Si menor", 11, "m"], ["Rem", "Re menor", 2, "m"], ["Solm", "Sol menor", 7, "m"],
].map(([id, nombre, raiz, modo]) => {
  const letra = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 10: 6, 11: 6 }[raiz];
  const grados = ESCALA[modo].map((i, g) => {
    const l = (letra + g) % 7, clase = (raiz + i) % 12;
    return { letra: l, clase, alteracion: ((clase - NATURAL[l] + 18) % 12) - 6 };
  });
  return { id, nombre, grados };
});

// Cuál es la nota que falta (Diego, 31-XII-2026). Siempre es la tercera: se elige entre ella, la misma con la otra alteración y las dos de al lado,
// de grave a aguda. Ninguna de las cuatro está en el acorde.
export function notasQueFaltan({ grados }) {
  const [, segunda, tercera, cuarta] = grados, menor = (tercera.clase - grados[0].clase + 12) % 12 === 3, otra = { ...tercera, alteracion: tercera.alteracion + (menor ? 1 : -1) };
  return [segunda, ...(menor ? [tercera, otra] : [otra, tercera]), cuarta].map((g) => ({ nombre: LETRAS[g.letra] + ({ "-1": "♭", 1: "♯" }[g.alteracion] ?? ""), bien: g === tercera }));
}

// Los siete tipos, en el orden de las respuestas. Las reglas, en palabras de adolescente (Diego). No se barajan nunca (decisión de Diego).
// Las palabras que se pueden pulsar dentro de una regla (Diego, 31-XII-2026).
export const PALABRAS = {
  equilibrado: "<b>Equilibrado:</b> todas las voces se oyen con una intensidad parecida; ninguna tapa a las demás.",
  empastado: "<b>Empastado:</b> los sonidos se funden y se oyen como uno solo, no como notas sueltas.",
};
export const TIPOS = {
  correcto: { respuesta: null },
  incompleto: { respuesta: "Acorde incompleto.", titulo: "Acorde incompleto", codigo: "Y1",
    regla: "El acorde necesita la fundamental y la tercera.", salvo: "La quinta puede faltar." },
  alienigena: { respuesta: "Acorde con alguna nota alienígena.", titulo: "Nota alienígena", codigo: "Y1", pregunta: "Sí, hay una nota alienígena. ¿Cuál es?",
    regla: "Un acorde tiene tres notas: la fundamental, la tercera y la quinta. Si aparece otra, se ha colado." },
  tesitura: { respuesta: "Sonido fuera de la tesitura de la voz.", titulo: "Tesitura de las voces", codigo: "Y2",
    regla: "La tesitura son las notas que puede cantar una persona o tocar un instrumento: las que tiene disponibles para hacer música.",
    salvo: "Estas son las tesituras generales de las voces. Más allá solo suelen llegar los virtuosos o las voces muy entrenadas. Mantente dentro de estos límites y cualquiera podrá cantar tu ejercicio." },
  distancia: { hay: "demasiada distancia", respuesta: "Distancia incorrecta de las voces.", titulo: "Distancia entre voces", codigo: "Y3",
    regla: 'Entre soprano y contralto, y entre contralto y tenor, no suele haber más de una octava.<span class="porque"><b>¿Por qué?</b> Con más distancia, las voces no suenan <button type="button" class="palabra" aria-expanded="false" data-palabra="equilibrado">equilibradas</button> y el acorde no empasta, es decir, sus sonidos no se funden en una única sonoridad.</span>',
    salvo: 'Entre tenor y bajo sí puede haber más de una octava de distancia.<span class="porque"><b>¿Por qué?</b> Los armónicos de la nota del bajo rellenan la distancia entre esas voces.</span>' },
  cruce: { respuesta: "Voces cruzadas.", titulo: "Voces cruzadas", codigo: "Y4a",
    regla: "Para que un acorde suene <button type='button' class='palabra' aria-expanded='false' data-palabra='equilibrado'>equilibrado</button> y <button type='button' class='palabra' aria-expanded='false' data-palabra='empastado'>empastado</button>, lo más fácil es respetar el orden de las tesituras de las voces armónicas: lo agudo, por encima de lo grave.",
    salvo: '<b>En las voces.</b> El orden del coro, de aguda a grave, es soprano, contralto, tenor y bajo. Si una voz canta más grave que la siguiente, se han cruzado.',
    // Lo que va detrás del dibujo, para que este acompañe a lo que explica (Diego).
    motivo: '<span class="porque"><b>¿Por qué se evita?</b> El oído confunde las dos melodías: ya no se distingue cuál es de cada voz.</span>',
    tambien: "Este es el cruzamiento armónico: ocurre dentro de un acorde. Hay otro, el melódico, que verás al enlazar acordes.",
    ojo: ['<b>Cuidado con el tenor.</b> El piano se lee en un gran pentagrama de once líneas: cinco arriba, cinco abajo y, entre ellas, la del do3, que solo se escribe cuando hace falta, como línea adicional.',
      'Por claridad, se escriben dos voces en cada pentagrama: soprano y contralto arriba; tenor y bajo abajo. Por eso las notas agudas del tenor llevan líneas adicionales, aunque su sitio natural sería el pentagrama de arriba.',
      'En la partitura, el tenor puede parecer más grave que la contralto y sonar más agudo. Muchos cruzamientos, al empezar a estudiar armonía, vienen de aquí.'],
    ademas: '<b>En los instrumentos.</b> Están cruzados cuando el más agudo toca por debajo del más grave.<span class="porque"><b>¿Por qué se evita?</b> Cada instrumento suena más suave o más intenso según toque en su parte grave o en la aguda, y en su orden es más fácil equilibrarlos. La flauta grave suena suave; el oboe o el clarinete, en esas mismas notas, bastante más intensos.</span>' },
  unisono: { respuesta: "Contiene un unísono.", titulo: "Unísono", codigo: "Y5",
    regla: 'Hay unísono cuando dos voces cantan exactamente la misma nota.<span class="porque"><b>¿Por qué se evita?</b> Las dos voces se funden en una y puede suceder que parezca auditivamente que se ha perdido una voz.</span><span class="porque">Además, cuesta más afinarla, sobre todo si es una nota de afinación móvil, como la sensible: quienes la tocan o la cantan tienen que escucharse y ajustarse entre sí. Sin duplicarla, el acorde suena afinado con más facilidad.</span>',
    salvo: "No está prohibido, pero hay que prepararlo y resolverlo de una manera concreta, que verás al enlazar acordes. Al principio de tus estudios de Armonía, mejor no usarlo, salvo que no quede otro remedio. Si te sale uno, que sea dándote cuenta." },
};
export const ERRORES = Object.keys(TIPOS).slice(1);

// Las maneras de decir que no hay error son ripios. Los cinco primeros y los de Begoña y Valentín son de Diego: no reescribirlos sin él.
export const SIN_ERROR = [
  "Lo he observado, él me ha observado a mí, y hemos llegado a la conclusión de que como acorde está perfecto. Lo digo con afecto.",
  "No me vaciles, alcanciles, este acorde no tiene error.",
  "¿Estás teniente, Vicente? Que en este acorde no hay error es clarividente.",
  "¿Qué te crees, Andrés? Este acorde no tiene error ni al derecho ni al revés.",
  "A mí no me la das, Tomás: en este acorde ningún error encontrarás.",
  "¿Un error, Leonor? Este acorde no puede estar mejor.",
  "Ni hablar, Pilar: en este acorde no hay nada que arreglar.",
  "Te has colado, Conrado: este acorde está muy bien armado.",
  "No cuela, Manuela: este acorde es perfecto, de los de escuela.",
  "Echa el freno, Moreno: este acorde está requetebueno.",
  "Ni un pero, Baldomero: a este acorde le doy un diez entero.",
  "Troña que troña, Begoña: este acorde no tiene ni pizca de ponzoña.",
  "Tranquila, Priscila: aquí no hay error, cada voz está en su fila.",
  "De eso nada, Inmaculada: este acorde no esconde ninguna trastada.",
  "Qué pillín, Valentín: este acorde está bien de principio a fin.",
];
// Un ripio distinto en cada pregunta: salen todos, barajados, antes de repetir ninguno. `cosa`: de qué hablan (acorde, enlace o fragmento).
export function crearRipios() {
  let quedan = [], ultimo;
  return (cosa = "acorde") => {
    if (!quedan.length) {
      quedan = SIN_ERROR.map((r) => [Math.random(), r]).sort(([a], [b]) => a - b).map(([, r]) => r);
      if (quedan.at(-1) === ultimo) quedan.unshift(quedan.pop());
    }
    ultimo = quedan.pop();
    return ultimo.replaceAll("acorde", cosa).replace("cada voz", cosa === "fragmento" ? "cada nota" : "cada voz");
  };
}

const grado = (triada, midi) => triada.grados.findIndex((g) => g.clase === midi % 12);
export function nota(triada, midi) {
  const g = triada.grados[grado(triada, midi)], octava = Math.floor((midi - g.alteracion) / 12) - 2;
  const signo = { "-1": "♭", 0: "", 1: "♯" }[g.alteracion];
  return { midi, alteracion: g.alteracion, paso: octava * 7 + g.letra, nombre: LETRAS[g.letra] + signo + octava, sinOctava: LETRAS[g.letra] + signo };
}

// Todo lo que incumple un acorde: [{ tipo, voces }]. Vacío, si es correcto.
export function clasificar(triada, m) {
  const f = [], g = m.map((x) => grado(triada, x));
  const ajenas = [0, 1, 2, 3].filter((v) => ![0, 2, 4].includes(g[v]));
  if (ajenas.length) f.push({ tipo: "alienigena", voces: ajenas });
  if (!g.includes(0) || !g.includes(2)) f.push({ tipo: "incompleto", voces: [] });
  const fuera = [0, 1, 2, 3].filter((v) => m[v] < TESITURA[v][0] || m[v] > TESITURA[v][1]);
  if (fuera.length) f.push({ tipo: "tesitura", voces: fuera });
  const pares = [0, 1, 2], lejos = [0, 1].filter((v) => m[v] - m[v + 1] > 12);      // entre tenor y bajo, los armónicos del bajo llenan el hueco (Diego)
  if (lejos.length) f.push({ tipo: "distancia", voces: [lejos[0], lejos[0] + 1], cuantos: lejos.length });
  const cruzan = pares.filter((v) => m[v] < m[v + 1]);
  if (cruzan.length) f.push({ tipo: "cruce", voces: [cruzan[0], cruzan[0] + 1], cuantos: cruzan.length });
  const iguales = pares.filter((v) => m[v] === m[v + 1]);
  if (iguales.length) f.push({ tipo: "unisono", voces: [iguales[0], iguales[0] + 1], cuantos: iguales.length });
  return f;
}

// Lo que se exige además de romper una regla como mucho, para que solo haya una respuesta defendible.
function sirve(triada, m, fallo) {
  const g = m.map((x) => grado(triada, x)), veces = (n) => g.filter((x) => x === n).length;
  if (fallo && (fallo.cuantos > 1 || (fallo.tipo !== "incompleto" && fallo.voces.length > 2))) return false;
  if (fallo?.tipo === "tesitura" && fallo.voces.length > 1) return false;
  if (fallo?.tipo === "alienigena") {
    if (fallo.voces.length > 1) return false;
    const ajena = g[fallo.voces[0]];
    if (ajena === 5) return false;                       // con la sexta sale la inversión de otro acorde
    if (veces(4)) return ajena !== 6 && veces(0) === 1 && veces(2) === 1;   // con la séptima sale un acorde de séptima completo
    return veces(0) === 2;
  }
  // La quinta puede omitirse: sin ella el acorde es correcto, con la fundamental tres veces. En los errores no falta nunca,
  // para que no haya dos cosas que mirar.
  if (!veces(4)) return !fallo && veces(0) === 3;
  // Los correctos doblan la fundamental. Con otro duplicado no habría unísonos entre las voces de arriba ni contraltos fuera de tesitura.
  return Boolean(fallo) || veces(0) === 2;
}

// Contralto y tenor han de caber entre los dos pentagramas sin que se toquen sus plicas.
const seDibuja = (triada, m) => nota(triada, m[1]).paso - nota(triada, m[2]).paso >= -3;

let todos;
// Todos los acordes que rompen cero reglas o exactamente una, por tipo.
export function banco() {
  if (todos) return todos;
  todos = Object.fromEntries(Object.keys(TIPOS).map((t) => [t, []]));
  for (const triada of TRIADAS) {
    const alturas = TESITURA.map(([lo, hi], v) => {
      const r = [];
      for (let n = lo - REBASE[v]; n <= hi + REBASE[v]; n++) if (grado(triada, n) >= 0) r.push(n);
      return r;
    });
    for (const b of alturas[3]) if (grado(triada, b) === 0)
      for (const t of alturas[2]) if (t - b >= -12 && t - b <= 28)
        for (const a of alturas[1]) if (a - t >= -12 && a - t <= 17)
          for (const s of alturas[0]) if (s - a >= -12 && s - a <= 17) {
            const m = [s, a, t, b], fallos = clasificar(triada, m);
            if (fallos.length > 1 || !sirve(triada, m, fallos[0]) || !seDibuja(triada, m)) continue;
            const tipo = fallos[0]?.tipo ?? "correcto";
            todos[tipo].push({ id: `Y·${triada.id}·${m.join("-")}`, triada, midi: m, notas: m.map((x) => nota(triada, x)), tipo, voces: fallos[0]?.voces ?? [], sinQuinta: !m.some((x) => grado(triada, x) === 4) });
          }
  }
  return todos;
}

const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const intervalo = (ac, v) => `${Math.abs(ac.notas[v].paso - ac.notas[v + 1].paso) + 1}ª`;
// Lo que hay entre una voz y la siguiente; si pasa de la octava, como suma: 8ª+3ª, y no 10ª (Diego).
export const enOctavas = (ac, v) => { const n = Math.abs(ac.notas[v].paso - ac.notas[v + 1].paso) + 1; return n > 8 ? `8ª+${n - 7}ª` : `${n}ª`; };
const tresNotas = (ac) => [0, 2, 4].map((g) => { const x = ac.triada.grados[g]; return LETRAS[x.letra] + { "-1": "♭", 0: "", 1: "♯" }[x.alteracion]; });

// Lo que dice el globo: una frase y al grano, con la voz y la nota por su nombre (Diego: si es largo, no se lee).
export function explicar(ac) {
  const [v, w] = ac.voces, n = ac.notas, tres = tresNotas(ac), nombre = ac.triada.nombre;
  switch (ac.tipo) {
    case "correcto": return ac.sinQuinta ? `Es ${nombre} sin la quinta (${tres[2]}), que puede omitirse.` : `Es ${nombre}: ${tres.join("–")}.`;
    case "incompleto": return `A ${nombre} le falta la tercera: ${tres[1]}.`;
    case "alienigena": return `${mayuscula(LA_VOZ[v])} tiene ${n[v].sinOctava}, y ${nombre} es ${tres.join("–")}.`;
    case "tesitura": return `${mayuscula(LA_VOZ[v])} está en ${n[v].nombre} y ${ac.midi[v] > TESITURA[v][1] ? "no debe subir de" : "no debe bajar de"} ${TEXTO_TESITURA[v].split("–")[ac.midi[v] > TESITURA[v][1] ? 1 : 0]}.`;
    case "distancia": return `Entre ${LA_VOZ[v]} y ${LA_VOZ[w]} hay más de una octava (${enOctavas(ac, v)}).`;
    case "cruce": return `${mayuscula(LA_VOZ[v])} (${n[v].nombre}) está por debajo ${w < 2 ? "de la" : "del"} ${VOCES[w]} (${n[w].nombre}).`;
    case "unisono": return `${mayuscula(LA_VOZ[v])} y ${LA_VOZ[w]} están en la misma nota: ${n[v].nombre}.`;
  }
}

// Cuando el acorde está bien y se ha marcado un error: por qué ese error no está.
export function descartar(ac, marcada) {
  const tres = tresNotas(ac);
  switch (marcada) {
    case "incompleto": return ac.sinQuinta ? `Solo falta la quinta (${tres[2]}), y puede omitirse.` : `No falta ninguna nota: están ${tres[0]}, ${tres[1]} y ${tres[2]}.`;
    case "alienigena": return `Todas las notas son de ${ac.triada.nombre}: ${tres.join("–")}.`;
    case "tesitura": return "Las cuatro voces están dentro de su tesitura.";
    case "distancia": return `Entre las tres voces de arriba no hay más de una octava: ${intervalo(ac, 0)} y ${intervalo(ac, 1)}.`;
    case "cruce": return "Ninguna voz está por debajo de la siguiente.";
    case "unisono": return "No hay dos voces en la misma nota.";
  }
}
