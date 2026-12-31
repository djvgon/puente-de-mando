// Las reglas XN: enlaza dos acordes, busca quintas y octavas, seguidas o directas, y lo explica.
// Los códigos (XN1, XN2e…) son los de la Pauta de corrección de Diego.
import { clasificar, nota, TESITURA, VOCES } from "./acordes.js";

const LETRA = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 10: 6, 11: 6 }, NATURAL = [0, 2, 4, 5, 7, 9, 11];
const ESCALA = { M: [0, 2, 4, 5, 7, 9, 11], m: [0, 2, 3, 5, 7, 8, 10] };
// `grados`: los siete de la escala y, en menor, también la sensible. Con ellos se escribe bien cualquier nota.
export const TONALIDADES = [["DoM", 0, "M"], ["SolM", 7, "M"], ["ReM", 2, "M"], ["FaM", 5, "M"], ["SibM", 10, "M"], ["Lam", 9, "m"], ["Mim", 4, "m"], ["Rem", 2, "m"], ["Solm", 7, "m"]].map(([id, raiz, modo]) => {
  const grados = [...ESCALA[modo].map((i, g) => [i, g]), ...(modo === "m" ? [[11, 6]] : [])].map(([i, g]) => {
    const letra = (LETRA[raiz] + g) % 7, clase = (raiz + i) % 12;
    return { letra, clase, alteracion: ((clase - NATURAL[letra] + 18) % 12) - 6, grado: g };
  });
  return { id, modo, grados };
});

export const TEXTURAS = { piano: "textura de piano", coro: "textura de coro" };
export const TIPOS_XN = {
  correcto: { respuesta: null },
  quintas_seguidas: { respuesta: "Quintas seguidas.", titulo: "Quintas seguidas", hay: "quintas seguidas" },
  octavas_seguidas: { respuesta: "Octavas seguidas.", titulo: "Octavas seguidas", hay: "octavas seguidas" },
  quinta_directa: { respuesta: "Quinta directa.", titulo: "Quinta directa", hay: "una quinta directa" },
  octava_directa: { respuesta: "Octava directa.", titulo: "Octava directa", hay: "una octava directa" },
  // Solo en escritura de coro (Diego, 31-XII-2026): en la de piano, al mover la mano, las voces se pasan unas a otras a menudo.
  cruce_melodico: { respuesta: "Cruzamiento melódico.", titulo: "Cruzamiento melódico", hay: "un cruzamiento melódico" },
  unisono_llega: { respuesta: "Unísono mal preparado.", titulo: "Unísono mal preparado", hay: "un unísono mal preparado" },
  unisono_sale: { respuesta: "Unísono mal resuelto.", titulo: "Unísono mal resuelto", hay: "un unísono mal resuelto" },
};
// `casos`: cada parte de la regla, con un ejemplo en la textura del cuestionario (Diego, 31-XII-2026); el primero va tras `regla`. Todos, en do mayor.
// En el orden en que se practican (Diego, 31-XII-2026): las directas, lo último.
export const REGLAS_XN = {
  cruce_melodico: { titulo: "Cruzamiento melódico", codigo: "Y4b", tipos: ["cruce_melodico"], texturas: ["coro"], pregunta: "¿Se cruzan dos voces al enlazar?",
    regla: "Cuando dos voces vecinas suben o bajan a la vez, ninguna debe pasar de la nota que acaba de dejar la otra.",
    salvo: '<span class="porque"><b>¿Por qué se evita?</b> El oído puede confundir las dos melodías (sobre todo si tienen el mismo timbre): toma la nota nueva por la continuación de la voz vecina.</span>' },
  // Se ve si hay un unísono en cuanto sale el enlace: por eso no se mezcla con otras reglas en sus prácticas (`aparte`), y con el monstruo sale también bien llevado.
  unisonos: { titulo: "Unísonos al enlazar", codigo: "Y5a y Y5b", tipos: ["unisono_llega", "unisono_sale"], texturas: ["coro"], aparte: true, pregunta: "¿Está bien llevado el unísono?",
    regla: "Hay una manera de llegar al unísono y dos de salir de él.",      // cada caso, con su dibujo, en `casosDelUnisono`
    aviso: "En todos hay un unísono. ¿Cómo llegan a él las dos voces, o cómo salen?" },
  seguidas: { titulo: "Quintas y octavas seguidas", codigo: "XN1", tipos: ["quintas_seguidas", "octavas_seguidas"], pregunta: "¿Hay quintas u octavas seguidas?",
    regla: "Si dos voces hacen una quinta y en el acorde siguiente vuelven a hacerla, son quintas seguidas, y no se escriben apenas en el estilo que estudiamos –el de la música clásica occidental de los siglos XVI a XIX‑XX–.",
    casos: [["", { piano: "72-69-60-53·71-67-62-55", coro: "72-64-55-48·72-64-52-45" }],
      ["Con las octavas pasa lo mismo.", { piano: "72-69-65-53·72-67-64-52", coro: "76-67-60-52·77-69-60-53" }],
      ["<b>Excepción:</b> Se admite que la segunda quinta sea disminuida, si no la hace el bajo.", { piano: "79-76-72-48·77-74-71-50", coro: "67-64-60-48·65-62-59-50" }]],
    // El pequeño vídeo: la octava, bien, mal y arreglada; y la quinta. Todos desde el mismo acorde, que tiene las dos.
    evitar: { coro: ["72-64-55-48·72-64-57-45", "72-64-55-48·69-64-60-45", "72-64-55-48·72-64-60-45", "72-64-55-48·72-64-60-45", "72-64-55-48·72-64-52-45", "72-64-55-48·72-64-60-45"],
      piano: ["72-67-64-48·71-67-62-55", "72-67-64-48·69-65-60-45", "72-67-64-48·72-65-60-45", "72-67-64-48·72-69-65-41", "72-67-64-48·72-64-60-45", "72-67-64-48·72-69-64-45"] },
    motivo: '<span class="porque"><b>¿Por qué se evitan?</b> Las dos voces suenan como si fueran una sola, y parece que se ha perdido una voz. Lo que queremos es que cada voz tenga su propio movimiento melódico, independiente.</span>' },
  directas: { titulo: "Quintas y octavas directas", codigo: "XN2 y XN3", tipos: ["quinta_directa", "octava_directa"], pregunta: "¿Hay alguna quinta u octava directa?",
    regla: "Si dos voces suben o bajan a la vez, no deben llegar a una quinta.",
    casos: [["", { piano: "72-67-64-48·72-69-60-41", coro: "77-69-62-50·74-71-62-43" }],
      ["Tampoco deben llegar a una octava.", { piano: "74-69-62-53·74-71-67-55", coro: "72-60-55-52·72-65-57-53" }],
      ["<b>Excepción 1:</b> Se admite si la voz de arriba va por grado conjunto.", { piano: "79-76-72-48·81-77-72-53", coro: "76-69-60-45·77-69-60-53" }],
      ["<b>Excepción 2:</b> Si ninguna de las dos es el bajo, se admite que vaya por grado conjunto cualquiera de ellas.", { piano: "77-72-69-53·74-71-67-55", coro: "77-69-60-53·74-67-59-55" }],
      ["<b>Excepción 3:</b> Se admite si es el mismo acorde en otra posición.", { piano: "67-64-60-52·67-64-55-48", coro: "76-72-69-60·76-72-64-57" }]],
    // Su vídeo: la octava, bien, mal, arreglada y admitida (la soprano, por grado conjunto); y la quinta, bien, mal y arreglada.
    evitar: { coro: ["76-67-60-48·77-69-60-41", "76-67-60-48·69-65-60-45", "76-67-60-48·77-65-60-45", "76-67-60-48·77-69-60-53", "72-67-60-52·74-67-59-43", "72-67-60-52·76-64-60-57", "72-67-60-52·72-64-60-57"],
      piano: ["72-67-60-52·69-65-60-57", "72-67-60-52·69-65-60-45", "72-67-60-52·72-65-60-45", "76-72-67-48·77-72-69-53", "72-67-64-48·71-67-62-55", "72-67-64-48·72-69-60-41", "72-67-64-48·72-69-65-41"] },
    motivo: '<span class="porque"><b>¿Por qué se evitan?</b> Por lo mismo que las seguidas: queremos que cada voz se oiga independiente. En la quinta y en la octava, dos voces se confunden con facilidad en una sola, y más si llegan moviéndose en el mismo sentido.</span>' },
};

// Lo que parece un error y se admite, con los códigos de la pauta.
export const EXCEPCIONES = { seguidas: ["XN1e"], directas: ["XN2e", "XN3e", "XNe1"], unisonos: ["Y5a", "Y5b"] };

const semitonos = (a, b) => Math.abs(b.midi - a.midi);
export const pasos = (a, b) => Math.abs(b.paso - a.paso);
export const conjunto = (a, b) => pasos(a, b) === 1 && semitonos(a, b) <= 2;
// El intervalo entre dos voces, sin contar octavas de más: una duodécima es una quinta.
function intervalo(a, b) {
  const s = semitonos(a, b) % 12, p = pasos(a, b) % 7;
  if (p === 0 && s === 0) return "8ª";
  if (p === 4) return s === 7 ? "5ª" : "5ª dis.";
  return p === 3 ? (s === 5 ? "4ª" : "4ª aum.") : "";
}

// Todo lo que pasa entre dos acordes, por pares de voces. `errores`: lo que rompe XN; `admitidas`: lo que salva una excepción;
// `dudoso`: algo que la pauta trata aparte, y que no debe salir en una pregunta. `a` y `b`: las cuatro notas, de soprano a bajo.
export function analizar(a, b, { mismoAcorde = false, sensible = null, aparte = null } = {}) {
  const errores = [], admitidas = [];
  let dudoso = false;
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) {
    if (aparte && aparte[0] === i && aparte[1] === j) continue;         // las dos voces del unísono tienen su propia regla
    const vi = b[i].midi - a[i].midi, vj = b[j].midi - a[j].midi, uno = intervalo(a[i], a[j]), dos = intervalo(b[i], b[j]), voces = [i, j], bajo = j === 3;
    if (!vi || !vj) continue;                                  // si una voz no se mueve, no hay nada que mirar
    if (uno === dos && (dos === "5ª" || dos === "8ª")) errores.push({ tipo: dos === "5ª" ? "quintas_seguidas" : "octavas_seguidas", voces });
    else if (uno === "5ª" && dos === "5ª dis.") { if (bajo) dudoso = true; else admitidas.push({ codigo: "XN1e", voces, llega: dos }); }
    else if (uno === "5ª dis." && dos === "5ª") dudoso = true;
    else if (vi * vj > 0 && ["5ª", "8ª", "4ª", "5ª dis.", "4ª aum."].includes(dos)) {
      const seguida = dos === "5ª" || dos === "8ª";
      if (!seguida && !bajo) continue;                         // las cuartas directas solo cuentan con el bajo
      const cual = conjunto(a[i], b[i]) ? i : !bajo && conjunto(a[j], b[j]) ? j : null;
      if (cual !== null) { if (seguida) admitidas.push({ codigo: bajo ? "XN2e" : "XN3e", voces, llega: dos, conjunta: cual }); }
      else if (mismoAcorde) { if (seguida) admitidas.push({ codigo: "XNe1", voces, llega: dos }); }
      else if (!seguida || (dos === "5ª" && voces.some((v) => v !== 0 && v !== 3 && a[v].midi % 12 === sensible))) dudoso = true;   // XNe3: la quinta directa del V–I
      else errores.push({ tipo: dos === "5ª" ? "quinta_directa" : "octava_directa", voces });
    }
  }
  return { errores, admitidas, dudoso };
}

// ---------- Escribir enlaces ----------
// Los acordes que se enlazan bien entre sí, por grados. El VII, siempre en primera inversión.
export const SIGUE = { M: { 1: [2, 3, 4, 5, 6, 7], 2: [5, 7], 3: [4, 6], 4: [1, 2, 5, 7], 5: [1, 6], 6: [2, 3, 4, 5], 7: [1] }, m: { 1: [4, 5, 6, 7], 4: [1, 5, 7], 5: [1, 6], 6: [4, 5], 7: [1] } };
export const alguno = (lista, azar) => lista[Math.floor(azar() * lista.length)];

const hechas = new Map();
// Todas las maneras de colocar un acorde: completo, sin duplicar la sensible y sin romper ninguna regla Y. `inversion`: qué nota
// lleva el bajo (0, la fundamental; 1, la tercera…). `septima`: con la séptima, y entonces puede faltar la quinta. `duplicar`: al
// revés, solo las que duplican la sensible o la séptima.
export function posiciones(tono, grado, inversion, textura, { septima = false, duplicar = false, unisono = false } = {}) {
  const llave = [tono.id, grado, Number(inversion), textura, septima, duplicar, unisono].join();
  if (hechas.has(llave)) return hechas.get(llave);
  const conSensible = grado === 5 || grado === 7;
  const suyas = (septima ? [0, 2, 4, 6] : [0, 2, 4]).map((g) => { const s = (grado - 1 + g) % 7; return (tono.modo === "m" && s === 6 && conSensible ? tono.grados[7] : tono.grados[s]); });
  const triada = { grados: Array.from({ length: 2 * suyas.length - 1 }, (_, i) => (i % 2 ? { clase: -1 } : suyas[i / 2])) }, clases = suyas.map((x) => x.clase);
  const sensible = conSensible ? (tono.grados[0].clase + 11) % 12 : null, abajo = clases[Number(inversion)], lista = [];
  const entre = (de, a) => Array.from({ length: a - de + 1 }, (_, i) => de + i).filter((m) => clases.includes(m % 12));
  const [ds, dc, dt] = textura === "piano" ? [[64, 81], [59, 77], [55, 74]] : TESITURA;
  for (const b of entre(...(textura === "piano" ? [41, 59] : TESITURA[3]))) if (b % 12 === abajo)
    for (const t of entre(...dt)) if ((t > b || (unisono && t === b)) && t - b <= 24)
      for (const c of entre(...dc)) if ((c > t || (unisono && c === t)) && c - t <= 12)
        for (const s of entre(...ds)) if ((s > c || (unisono && s === c)) && s - (textura === "piano" ? t : c) <= 12) {
          const m = [s, c, t, b], g = m.map((x) => clases.indexOf(x % 12)), veces = (n) => g.filter((x) => x === n).length;
          if (!(septima ? [0, 1, 3] : [0, 1, 2]).every(veces) || (!inversion && !conSensible && veces(1) > 1)) continue;
          if (duplicar !== (m.filter((x) => x % 12 === sensible).length > 1 || veces(3) > 1)) continue;
          if (unisono && new Set(m).size !== 3) continue;
          if (textura === "coro" && (clasificar(triada, m).some((f) => f.tipo !== "alienigena" && !(unisono && f.tipo === "unisono")) || nota(tono, c).paso - nota(tono, t).paso < 0)) continue;
          lista.push(m.map((x) => nota(tono, x)));
        }
  hechas.set(llave, lista);
  return lista;
}

// Lo que se pide a cualquier enlace, tenga error o no, para que lo único discutible sea una quinta o una octava.
export function cantable(a, b, { mismoAcorde, sensible, tonica, cruzadas = false }) {
  for (let v = 0; v < 4; v++) {
    const s = semitonos(a[v], b[v]), p = pasos(a[v], b[v]);
    if (s > (v === 3 ? 12 : mismoAcorde ? 9 : 7) || (v === 3 && s > 9 && s < 12)) return false;
    if (p === 1 && s > 2 || p === 2 && s > 4 || p === 2 && s < 3 || p === 3 && s !== 5 || p === 4 && s !== 7 || p === 0 && s) return false;   // aumentados y disminuidos
    if (!mismoAcorde && sensible !== null && a[v].midi % 12 === sensible && tonica && b[v].midi !== a[v].midi + 1) return false;            // la sensible sube a la tónica
    if (!cruzadas && v < 3 && (b[v + 1].midi > a[v].midi || b[v].midi < a[v + 1].midi)) return false;                                                    // cruzamiento melódico (Y4b)
  }
  return a.some((x, v) => x.midi !== b[v].midi);
}

// Los cruzamientos melódicos: qué dos voces, y cuál de ellas (`pasa`) deja atrás la nota que tenía la otra. Llegar justo a esa nota no es cruzarse.
export const cruzamientos = (a, b) => [0, 1, 2].flatMap((v) => (b[v + 1].midi > a[v].midi ? [{ voces: [v, v + 1], pasa: v + 1 }] : b[v].midi < a[v + 1].midi ? [{ voces: [v, v + 1], pasa: v }] : []));

// Las voces que llegan justo a la nota de su vecina: ni son un error ni deben distraer del que hay.
const roces = (a, b) => [0, 1, 2].some((v) => b[v + 1].midi === a[v].midi || (b[v].midi === a[v + 1].midi && b[v].midi !== a[v].midi));

const recorrido = (a, b) => [0, 1, 2].reduce((t, v) => t + semitonos(a[v], b[v]), 0);
const montar = (tono, textura, a, b, mas) => ({ familia: "XN", id: `XN·${textura}·${tono.id}·${a.map((x) => x.midi).join("-")}·${b.map((x) => x.midi).join("-")}`, tono, textura, acordes: [a, b], ...mas });

// Un enlace al azar del tipo pedido. En los correctos, `excepcion` pide uno de los que parecen un error y no lo son.
// Un unísono en uno de los dos acordes: qué voces lo cantan, si se llega a él o se sale, y si está bien llevado (Y5a, Y5b).
const LLEVADO = { unisono_llega: "Y5a", unisono_sale: "Y5b" };
export function unisonoDe(a, b) {
  const en = (x) => [0, 1, 2].find((v) => x[v].midi === x[v + 1].midi), tipo = en(b) !== undefined ? "unisono_llega" : en(a) !== undefined ? "unisono_sale" : null;
  if (!tipo) return null;
  const v = en(tipo === "unisono_llega" ? b : a), va = [v, v + 1].map((x) => Math.sign(b[x].midi - a[x].midi)), sentido = va[0] * va[1];
  return { tipo, voces: [v, v + 1], sentido: sentido > 0 ? "directo" : sentido < 0 ? "contrario" : "oblicuo", bien: sentido < 0 || (tipo === "unisono_sale" && sentido === 0 && va.some(Boolean)) };
}
function generarUnisono(tipo, bien, vistos, azar) {
  const llega = tipo === "unisono_llega", par = alguno([0, 1, 2], azar);
  let reserva = null;
  for (let vez = 0; vez < 4000; vez++) {
    const tono = alguno(TONALIDADES, azar), uno = Number(alguno(Object.keys(SIGUE[tono.modo]), azar)), otro = alguno(SIGUE[tono.modo][uno], azar), sexta = (g) => g === 7 || azar() < 0.35;
    const a = alguno(posiciones(tono, uno, sexta(uno), "coro", { unisono: !llega }), azar);
    if (!a) continue;
    const contexto = { mismoAcorde: false, sensible: uno === 5 || uno === 7 ? (tono.grados[0].clase + 11) % 12 : null, tonica: otro === 1 || otro === 6, cruzadas: true }, caben = [];
    for (const b of posiciones(tono, otro, sexta(otro), "coro", { unisono: llega })) {
      const u = unisonoDe(a, b);
      // Al unísono por movimiento oblicuo no se pregunta: la pauta pide el contrario, y es discutible.
      if (u.bien !== bien || (!bien && u.sentido !== "directo") || !cantable(a, b, contexto)) continue;
      const r = analizar(a, b, { ...contexto, aparte: u.voces });
      if (r.dudoso || r.errores.length || r.admitidas.length || cruzamientos(a, b).some((x) => bien || x.voces[0] !== u.voces[0])) continue;
      caben.push([recorrido(a, b), b, u]);
    }
    if (!caben.length) continue;
    caben.sort(([x], [y]) => x - y);
    const [, b, u] = alguno(caben.slice(0, Math.ceil(caben.length / 2)), azar), hallado = conUnisono(tono, a, b, u);
    if (vistos.has(hallado.id)) continue;
    if (u.voces[0] === par) return hallado;
    if (vez > 60 && reserva) return reserva;
    reserva = hallado;
  }
  return reserva;
}
const conUnisono = (tono, a, b, u) => montar(tono, "coro", a, b, { tipo: u.bien ? "correcto" : u.tipo, voces: u.voces, unisono: u, admitida: u.bien ? { codigo: LLEVADO[u.tipo], voces: u.voces } : null });

// `amplio`: de los correctos, los que más se mueven, para que no se distingan a simple vista de los que llevan un cruzamiento.
export function generarEnlace({ tipo, textura, excepcion = null, amplio = false, vistos = new Set(), azar = Math.random }) {
  // El par de voces se sortea antes: si no, mandarían las que más ocasiones tienen de equivocarse.
  if (tipo in LLEVADO || excepcion?.startsWith("Y5")) return textura === "coro" ? generarUnisono(tipo in LLEVADO ? tipo : excepcion === "Y5a" ? "unisono_llega" : "unisono_sale", tipo === "correcto", vistos, azar) : null;
  const cruza = tipo === "cruce_melodico";
  if (cruza && textura !== "coro") return null;
  const par = tipo === "correcto" ? null : alguno(cruza ? [[0, 1], [1, 2], [2, 3]] : [[0, 3], [0, 3], [1, 3], [2, 3], [0, 1], [0, 2], [1, 2]], azar).join();
  let reserva = null;
  for (let vez = 0; vez < 4000; vez++) {
    const tono = alguno(TONALIDADES, azar), uno = Number(alguno(Object.keys(SIGUE[tono.modo]), azar)), mismoAcorde = excepcion === "XNe1";
    if (mismoAcorde && uno === 7) continue;
    const otro = mismoAcorde ? uno : alguno(SIGUE[tono.modo][uno], azar), sexta = (g) => g === 7 || azar() < 0.35;
    const a = alguno(posiciones(tono, uno, sexta(uno), textura), azar);
    if (!a) continue;
    const contexto = { mismoAcorde, sensible: uno === 5 || uno === 7 ? (tono.grados[0].clase + 11) % 12 : null, tonica: otro === 1 || otro === 6, cruzadas: cruza };
    const caben = [];
    for (const b of posiciones(tono, otro, sexta(otro), textura)) {
      if (!cantable(a, b, contexto)) continue;
      const r = analizar(a, b, contexto);
      if (r.dudoso || r.errores.length > 1) continue;
      const cruces = cruza ? cruzamientos(a, b) : [];
      if (cruza ? r.errores.length || cruces.length !== 1 || roces(a, b) : (r.errores[0]?.tipo ?? "correcto") !== tipo) continue;
      if (tipo !== "correcto" && r.admitidas.length) continue;       // con un error, nada más que mirar: ni siquiera algo que se admita (Diego)
      if (tipo === "correcto" && (excepcion ? r.admitidas[0]?.codigo !== excepcion || r.admitidas.length > 1 : r.admitidas.length)) continue;
      caben.push([recorrido(a, b), b, r, cruces[0]]);
    }
    if (!caben.length) continue;
    caben.sort(([x], [y]) => x - y);
    const mitad = Math.ceil(caben.length / 2), [, b, r, cruce] = alguno(amplio ? caben.slice(-mitad) : caben.slice(0, mitad), azar);       // de los que caben, la mitad que menos se mueve
    const hallado = montar(tono, textura, a, b, { tipo, ...(cruce && { pasa: cruce.pasa }), voces: cruce?.voces ?? r.errores[0]?.voces ?? r.admitidas[0]?.voces ?? [], admitida: r.admitidas[0] ?? null });
    if (vistos.has(hallado.id)) continue;
    if (!par || hallado.voces.join() === par) return hallado;
    if (vez > 60 && reserva) return reserva;                  // ese par no sale con esta textura: vale el otro
    reserva = hallado;
  }
  return reserva;
}

export function reconstruirEnlace(id) {
  const [, textura, nombre, ...dos] = id.split("·"), tono = TONALIDADES.find((t) => t.id === nombre);
  const [a, b] = dos.map((x) => x.split("-").map((m) => nota(tono, Number(m)))), mismoAcorde = [a, b].map((x) => [...new Set(x.map((n) => n.midi % 12))].sort().join()).every((x, _, l) => x === l[0]);
  const u = textura === "coro" ? unisonoDe(a, b) : null;            // en el piano no se pregunta por ellos
  if (u) return conUnisono(tono, a, b, u);
  const { errores, admitidas } = analizar(a, b, { mismoAcorde }), [cruce] = textura === "coro" && !errores.length ? cruzamientos(a, b) : [];
  if (cruce) return montar(tono, textura, a, b, { tipo: "cruce_melodico", ...cruce, admitida: null });
  return montar(tono, textura, a, b, { tipo: errores[0]?.tipo ?? "correcto", voces: errores[0]?.voces ?? admitidas[0]?.voces ?? [], admitida: admitidas[0] ?? null });
}

// ---------- Lo que dice el globo: una frase ----------
const LA_VOZ = ["la soprano", "la contralto", "el tenor", "el bajo"];
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const juntas = (e, acorde) => { const [i, j] = e.voces; return `${e.acordes[acorde][j].sinOctava}–${e.acordes[acorde][i].sinOctava}`; };
const pareja = ([i, j]) => `${LA_VOZ[i]} y ${LA_VOZ[j]}`;
const sentido = (e) => (e.acordes[1][e.voces[0]].midi > e.acordes[0][e.voces[0]].midi ? "suben" : "bajan");
const llega = (e, que) => `${mayuscula(pareja(e.voces))} ${sentido(e)} a la vez hasta una ${que} (${juntas(e, 1)})`;

export function explicarEnlace(e) {
  switch (e.tipo) {
    case "quintas_seguidas": return `Entre ${pareja(e.voces)} hay dos quintas: ${juntas(e, 0)} y ${juntas(e, 1)}.`;
    case "octavas_seguidas": return `Entre ${pareja(e.voces)} hay dos octavas: ${juntas(e, 0)} y ${juntas(e, 1)}.`;
    case "quinta_directa": case "octava_directa":
      return `${llega(e, e.tipo.split("_")[0])}. ${e.voces[1] === 3 ? `${mayuscula(LA_VOZ[e.voces[0]])} debía llegar por grado conjunto, no por salto.` : "Una de las dos voces debía llegar por grado conjunto."}`;
  }
  if (e.unisono) {
    const { tipo, bien, sentido: como, voces: [i, j] } = e.unisono, llega = tipo === "unisono_llega", nota = e.acordes[llega ? 1 : 0][i].nombre, van = e.acordes[1][i].midi > e.acordes[0][i].midi ? "suben" : "bajan";
    if (!bien) return `${mayuscula(LA_VOZ[i])} y ${LA_VOZ[j]} ${van} a la vez ${llega ? "hasta" : "desde"} el mismo ${nota}: se cruzan melódicamente. ${llega ? "Se llega por movimiento contrario" : "Se sale por movimiento contrario u oblicuo"}.`;
    return `${mayuscula(LA_VOZ[i])} y ${LA_VOZ[j]} ${llega ? "llegan al" : "salen del"} unísono (${nota}) por movimiento ${como}: está bien ${llega ? "preparado" : "resuelto"}.`;
  }
  if (e.tipo === "cruce_melodico") {
    const vecina = e.voces.find((v) => v !== e.pasa), sube = vecina < e.pasa;
    return `${mayuscula(LA_VOZ[e.pasa])} ${sube ? "sube" : "baja"} a ${e.acordes[1][e.pasa].nombre}, por ${sube ? "encima" : "debajo"} del ${e.acordes[0][vecina].nombre} que tenía ${LA_VOZ[vecina]}.`;
  }
  const x = e.admitida, que = x?.llega === "8ª" ? "octava" : "quinta";
  switch (x?.codigo) {
    case "XN1e": return `Hay dos quintas entre ${pareja(x.voces)}, pero la segunda (${juntas(e, 1)}) es disminuida y no está en el bajo: se admite.`;
    case "XN2e": case "XN3e": return `${llega(e, que)}, pero la voz ${x.conjunta === x.voces[0] ? "aguda" : "grave"} (${LA_VOZ[x.conjunta]}) va por grado conjunto y se admite.`;
    case "XNe1": return `${llega(e, que)}, pero es el mismo acorde en otra posición: se admite.`;
  }
  return "No hay quintas ni octavas, seguidas ni directas, y ninguna voz pasa de la nota que tenía su vecina.";
}

// Cuando el enlace está bien y se ha marcado un error: por qué ese error no está.
export function descartarEnlace(e, marcada) {
  if (marcada in LLEVADO && !e.unisono) return "En este enlace no hay ningún unísono.";
  if (marcada === "cruce_melodico") return "Ninguna voz pasa de la nota que tenía su vecina en el acorde anterior.";
  if (e.admitida) return explicarEnlace(e);
  const que = marcada.startsWith("quinta") ? "quinta" : "octava";
  return marcada.endsWith("seguidas") ? `Ninguna pareja de voces hace dos ${que}s seguidas.` : `Ninguna pareja de voces llega a una ${que} subiendo o bajando a la vez.`;
}
export const nombresDe = (e) => VOCES.map((v, i) => `${v} ${e.acordes[0][i].nombre}, ${e.acordes[1][i].nombre}`);
