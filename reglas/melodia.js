// Las reglas M: la melodía. Escribe melodías breves que las cumplen, o que incumplen una sola, y lo explica.
// De la Pauta de corrección de Diego quedan fuera la dirección (MG1b) y la variedad (MG1c), que no tienen una respuesta segura.
import { nota as notaDe } from "./acordes.js";
import { alguno, TONALIDADES } from "./enlaces.js";

export const TIPOS_M = {
  correcto: { respuesta: null },
  cima: { respuesta: "No tiene un punto culminante claro.", titulo: "No tiene un punto culminante claro" },
  sin_alterar: { respuesta: "Falta alterar la sensible.", titulo: "Falta alterar la sensible" },
  segunda_aumentada: { respuesta: "Hay una segunda aumentada.", titulo: "Hay una segunda aumentada" },
  sin_compensar: { respuesta: "Un salto no se compensa.", titulo: "Un salto no se compensa" },
  extremos: { respuesta: "Los extremos forman una disonancia melódica que no resuelve.", titulo: "Los extremos forman una disonancia melódica que no resuelve" },
};
// El final no es un error que buscar: hay tres grados, y se pregunta igual en su candado, en los repasos y en el monstruo (Diego, 26-XII-2026).
// La tónica concluye; su tercera, algo menos; en otra nota no concluye, tampoco en la quinta del acorde de tónica.
export const TIPOS_MF = {
  fin_tonica: { respuesta: "Es conclusivo.", titulo: "Conclusivo" },
  fin_tercera: { respuesta: "Es algo menos conclusivo.", titulo: "Algo menos conclusivo" },
  fin_otra: { respuesta: "No es conclusivo, no da sensación de final en ese tono.", titulo: "No es conclusivo" },
};
export const REGLAS_MF = {
  reposo: { titulo: "El final", codigo: "MG1d", tipos: Object.keys(TIPOS_MF), grupo: "M",
    regla: "En la soprano, el final más conclusivo es la tónica.",
    casos: [["", "M·DoM·1111-1111-4·67-65-67-69-71-72-74-71-72"], ["En su tercera también concluye, pero algo menos.", "M·SolM·22-1111-22-4·67-69-71-72-74-72-71-69-71"],
      ["En cualquier otra nota, incluida la quinta del acorde de tónica, no concluye: no da sensación de final en ese tono.", "M·FaM·1111-1111-4·69-67-69-70-72-74-72-70-72"]],
    // Las palabras son de Claude; que hacía falta distinguir las voces lo pidió Diego (26-XII-2026).
    motivo: "<strong>¿Y las demás voces?</strong> El bajo acaba en la tónica. La contralto y el tenor completan el acorde: pueden acabar en la tónica, en la tercera o en la quinta.",
    aviso: "Mira solo la última nota de la soprano. ¿Qué grado es?" },
};
// La melodía del bajo se reconoce por su altura: todo por debajo del re central.
export const esDelBajo = ({ notas }) => notas.every((n) => n.midi < 62);
export const queFinal = ({ notas }) => ({ 0: "fin_tonica", 2: "fin_tercera" })[notas.at(-1).g] ?? "fin_otra";
export const delFinal = (e) => ({ ...e, familia: "MF", tipo: queFinal(e), foco: "reposo", marcadas: [e.notas.length - 1] });
export const REGLAS_M = {
  culminante: { titulo: "El punto culminante", codigo: "MG1a", tipos: ["cima"], pregunta: "¿Tiene un punto culminante claro?",
    regla: "El punto culminante es la nota de la voz que más se aleja del principio y del final.",
    casos: [["Puede ser <b>la más aguda</b>.", "M·SolM·1111-1111-4·67-66-67-69-71-72-74-72-71"], ["O <b>la más grave</b>.", "M·FaM·22-1111-22-4·69-67-65-64-62-64-65-67-69"], ["<b>Lo que no hay que hacer:</b> volver a ella una y otra vez: ya no hay punto culminante y se pierde su efecto.", "M·DoM·1111-1111-4·64-72-71-72-71-69-67-71-72"]],
    motivo: '<span class="porque"><b>¿Por qué?</b> Le da dirección a la voz y la hace más interesante de escuchar.</span>',
    aviso: "Busca la nota que más se aleja del principio y del final, por arriba o por abajo: ¿cuántas veces sale?" },
  menor: { titulo: "Alteraciones en modo menor", codigo: "MP1", tipos: ["sin_alterar", "segunda_aumentada"], pregunta: "¿Están bien puestas las alteraciones?",
    regla: "La sensible se altera cuando forma parte de la dominante.",
    casos: [["", "M·Lam·211-1111-4·64-62-64-68-69-71-68-69"], ["Si la voz sube hacia ella desde el sexto grado, ese también se altera.", "M·Rem·1111-1111-4·65-67-69-77-76-69-71-73-74"],
      ["<b>Lo que no hay que hacer:</b> dejar la sensible sin alterar.", "M·Lam·1111-211-4·72-74-72-69-67-69-71-69"], ["<b>Lo que no hay que hacer:</b> alterar solo la sensible: queda una segunda aumentada.", "M·Lam·22-1111-4·64-72-71-64-65-68-69"]],
    aviso: "Mira el compás de la dominante: ¿están bien el sexto y el séptimo grado?" },
  saltos: { titulo: "Los saltos", codigo: "MP2", tipos: ["sin_compensar"], pregunta: "¿Se compensan todos los saltos?",
    regla: "Un salto mayor que una tercera se compensa: a continuación, la voz se mueve en sentido contrario, mejor por grado conjunto.",
    casos: [["", "M·SolM·22-1111-22-4·67-69-71-76-74-72-71-69-67"], ["El salto de séptima es menos frecuente, pero si se compensa es correcto.", "M·SolM·1111-211-4·67-69-67-66-64-74-72-71"], ["<b>Lo que no hay que hacer:</b> seguir en el mismo sentido después del salto.", "M·DoM·211-211-4·67-69-72-76-67-65-64"]],
    aviso: "Busca los mayores que una tercera: ¿se compensan a continuación, en sentido contrario?" },
  extremas: { titulo: "Los extremos melódicos", codigo: "MP3", tipos: ["extremos"], pregunta: "¿Queda alguna disonancia sin resolver?",
    regla: "Mira cada tramo en el que la voz sube o baja sin cambiar de dirección. Su primera y su última nota no suelen formar una disonancia: ni séptima ni tritono.",
    casos: [["<b>Lo que no hay que hacer:</b> dejar la disonancia sin resolver.", "M·DoM·22-211-1111-4·64-67-65-67-69-71-69-67-65-64"], ["<b>Excepción:</b> Se admite si la disonancia se resuelve enseguida.", "M·DoM·211-211-4·67-69-77-76-72-71-72"], ["También si se resuelve con otra nota por medio.", "M·SolM·211-1111-4·67-66-67-69-71-72-69-71"]],
    aviso: "Fíjate en dónde empieza y dónde acaba cada subida y cada bajada: ¿forman una séptima o un tritono?" },
};
// Los valores largos, en el tiempo fuerte: nunca «112» (Diego).
const RITMOS = ["1111", "1111", "211", "211", "22"];
const abs = Math.abs;

// En menor, los grados sexto y séptimo pueden ir alterados.
const alterables = new Map(TONALIDADES.filter((t) => t.modo === "m").map((t) => {
  const seis = t.grados[5], siete = t.grados[6], arriba = (g) => ({ ...g, clase: (g.clase + 1) % 12, alteracion: g.alteracion + 1, alterada: true });
  return [t, { grados: [...t.grados.slice(0, 7), arriba(seis), arriba(siete)] }];
}));
const escala = (tono) => alterables.get(tono) ?? tono;
const grado = (tono, midi) => { const i = escala(tono).grados.findIndex((g) => g.clase === midi % 12); return { g: i < 7 ? i : i - 2, alterada: i > 6 }; };
const nota = (tono, midi) => ({ ...notaDe(escala(tono), midi), ...grado(tono, midi) });

const NOMBRES = ["", "segunda", "tercera", "cuarta", "quinta", "sexta", "séptima", "octava"], JUSTAS = [[0], [1, 2], [3, 4], [5], [7], [8, 9], [10, 11], [12]];
// Lo que hay entre dos notas: cuántos grados, y si forman tritono o algún otro intervalo raro.
function intervalo(a, b) {
  const p = abs(b.paso - a.paso), s = abs(b.midi - a.midi), tritono = s === 6;
  return { p, tritono, raro: p > 7 || !(JUSTAS[p].includes(s) || tritono), nombre: tritono ? (p === 3 ? "cuarta aumentada" : "quinta disminuida") : NOMBRES[p] };
}

// Todo lo que incumple una melodía. `dudoso`: algo que se podría discutir, y que no debe salir en una pregunta.
// `compases`: las duraciones de cada compás («1111», «211»…). En menor, el penúltimo compás es la dominante.
export function analizarM(tono, compases, notas) {
  const errores = [], n = notas.length, menor = tono.modo === "m", va = notas.slice(1).map((x, i) => Math.sign(x.paso - notas[i].paso)), saltos = notas.slice(1).map((x, i) => intervalo(notas[i], x));
  const donde = compases.flatMap((c, i) => [...c].map(() => i)), dominante = (i) => menor && donde[i] === compases.length - 2;
  let dudoso = va.includes(0);

  // MG1d y MG1a
  if (![0, 2].includes(notas[n - 1].g)) errores.push({ tipo: "final", notas: [n - 1] });
  const alto = Math.max(...notas.map((x) => x.midi)), cimas = notas.flatMap((x, i) => (x.midi === alto ? [i] : []));
  // El punto culminante es la nota más aguda o la más grave: la que más se aleja del principio y del final (Diego). Destaca si sale una sola vez.
  const bajo = Math.min(...notas.map((x) => x.midi)), extremas = [cimas, notas.flatMap((x, i) => (x.midi === bajo ? [i] : []))];
  const aleja = (i) => abs(notas[i].paso - notas[0].paso) + abs(notas[i].paso - notas[n - 1].paso);
  // La más grave, solo si queda lejos de las dos puntas: una sensible justo antes de la tónica final va hacia ella, no es la cumbre de nada (duda de Diego, 26-XII-2026).
  if (extremas[1].length === 1 && extremas[1][0] > 0 && extremas[1][0] < n - 1 && [0, n - 1].some((k) => abs(notas[k].paso - notas[extremas[1][0]].paso) < 2)) { extremas.pop(); if (cimas.length !== 1) dudoso = true; }
  const cima = extremas.filter((l) => l.length === 1 && l[0] > 0 && l[0] < n - 1).map((l) => l[0]).sort((a, b) => aleja(b) - aleja(a))[0];
  if (cima === undefined) { if (cimas.length > 2) errores.push({ tipo: "cima", notas: cimas }); else dudoso = true; }
  else if (extremas.some((l) => l.length > 1 && aleja(l[0]) >= aleja(cima))) dudoso = true;

  // MP1. Fuera de la dominante, el séptimo grado sin alterar solo pasa si va bajando por grados.
  const alteradas = [];
  if (menor) notas.forEach((x, i) => {
    const sig = notas[i + 1], ant = notas[i - 1];
    if (x.alterada) alteradas.push(i);
    if (x.g === 6 && dominante(i) && !x.alterada) { if (ant.g === 5 || sig.g === 5) dudoso = true; errores.push({ tipo: "sin_alterar", notas: [i] }); }
    if (x.g === 6 && !dominante(i) && (x.alterada || !(ant?.g === 0 && va[i - 1] < 0 && sig?.g === 5 && va[i] < 0))) dudoso = true;
    if (x.g === 6 && dominante(i) && sig.g !== 0) dudoso = true;                                 // la sensible sube a la tónica
    if (x.g === 5 && x.alterada && !(sig?.g === 6 && sig.alterada && va[i] > 0)) dudoso = true;
    if (x.g === 5 && !x.alterada && sig?.g === 6 && sig.alterada) { if (va[i] > 0 && saltos[i].p === 1 && dominante(i)) errores.push({ tipo: "segunda_aumentada", notas: [i, i + 1] }); else dudoso = true; }
  });

  // MP2
  const grandes = [];
  saltos.forEach((s, i) => {
    if ((s.raro && !(s.p === 1 && errores.some((e) => e.tipo === "segunda_aumentada" && e.notas[0] === i))) || (s.tritono && s.p > 2)) dudoso = true;
    if (s.p < 3) return;
    if (i === n - 2 && esDelBajo({ notas })) return;                               // en el bajo, el salto de la dominante a la tónica final es lo normal
    grandes.push(i);
    if (i === n - 2) dudoso = true;
    else if (va[i + 1] === va[i]) errores.push({ tipo: "sin_compensar", notas: [i, i + 1, i + 2] });
    else if (saltos[i + 1].p > 1) dudoso = true;                        // vuelve, pero también de salto
  });

  // MP2c y MP3a. Los tramos en una sola dirección, de tres notas o más.
  const resueltos = [], tramos = [];
  for (let de = 0; de < n - 1;) {
    let a = de + 1;
    while (a < n - 1 && va[a] === va[de]) a++;
    if (a - de > 1) {
      const s = intervalo(notas[de], notas[a]), disonante = s.p === 6 || s.tritono;
      tramos.push([de, a]);
      if (s.raro) dudoso = true;
      else if (disonante) {
        // Resuelve si va a su nota enseguida o con otra por medio (Diego: do–fa♯–la–sol). Si llega más tarde, o vuelve por otro camino, se podría discutir.
        const r = resolucion({ tono, compases, notas, marcadas: [de, a] }), llega = [a + 1, a + 2].find((k) => notas[k]?.midi === r.midi);
        const luego = notas.slice(a + 1);
        if (a === n - 1 || (s.p === 6 && va[de] < 0)) dudoso = true;               // en una séptima que baja, la que resuelve es la primera nota
        else if (llega) resueltos.push([de, a, llega]);
        // El ejemplo de Martínez-Oña (Diego): sube por grados de la subdominante a la sensible (fa, sol, la, si), baja al la, y el do no llega.
        else if (tono.modo === "M" && a - de === 3 && notas[de].g === 3 && notas[a].g === 6 && notas[a].paso - notas[de].paso === 3 && saltos[a].p === 1 && !luego.some((x) => x.g === 0)) errores.push({ tipo: "extremos", notas: [de, a] });
        // Cualquier otro tritono es siempre parte de la dominante: puede seguir sonando en las notas que vienen y resolver al final (Diego). Lo mismo, si la primera es la sensible.
        else if (s.tritono || saltos[a].p === 1 || luego.some((x) => x.midi % 12 === r.midi % 12) || (notas[de].g === 6 && luego.some((x) => x.g === 0))) dudoso = true;
        else errores.push({ tipo: "extremos", notas: [de, a] });
      }
    }
    de = a;
  }
  return { errores, dudoso, cima, alteradas, grandes, resueltos, tramos };
}

// Que además se pueda cantar: sin dar vueltas a lo mismo, dentro de los acordes si los lleva y con un final por grado conjunto.
function musical(tono, compases, notas, tipo) {
  const n = notas.length, p = notas.map((x) => x.paso);
  if (abs(p[n - 1] - p[n - 2]) !== 1 || new Set(p).size < 5) return false;
  if (tipo !== "cima" && p.some((x, i) => i > 2 && x === p[i - 2] && p[i - 1] === p[i - 3])) return false;
  if (tono.modo === "M") return notas.every((x, i) => x.g !== 6 || i === n - 1 || notas[i + 1].g === 0 || (notas[i + 1].g === 5 && p[i + 1] < p[i]) || tipo === "extremos");
  const donde = compases.flatMap((c, i) => [...c].map(() => i));
  return notas.every((x, i) => {
    const suyas = donde[i] === compases.length - 2 ? [4, 6, 1] : [0, 2, 4];
    if (suyas.includes(x.g)) return true;
    const primera = !i || donde[i] !== donde[i - 1];                    // una nota de paso o un floreo, y nunca al empezar el compás
    return !primera && i < n - 1 && abs(p[i] - p[i - 1]) === 1 && abs(p[i + 1] - p[i]) === 1;
  });
}

const montar = (tono, compases, notas, r, foco = null) => ({ familia: "M", id: `M·${tono.id}·${compases.join("-")}·${notas.map((x) => x.midi).join("-")}`, tono, compases, notas,
  acordes: null, cifras: tono.modo === "m" ? compases.map((_, i) => (i === compases.length - 2 ? { grado: "V", cifra: "♯" } : { grado: "I", cifra: "" })) : [],
  tipo: r.errores[0]?.tipo ?? "correcto", voces: [], marcadas: r.errores[0]?.notas ?? [], cima: r.cima, alteradas: r.alteradas, grandes: r.grandes, resueltos: r.resueltos, tramos: r.tramos, foco });

const reglaDeTipo = (tipo) => (tipo === "final" ? "reposo" : null) ?? Object.keys(REGLAS_M).find((c) => REGLAS_M[c].tipos.includes(tipo));
// ¿Enseña algo de su regla una melodía correcta?
const sirve = { reposo: () => true, culminante: () => true, menor: (r) => r.alteradas.length > 0, saltos: (r) => r.grandes.length > 0, extremas: (r) => r.tramos.length > 0 };
const PASOS = [1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 4, 5], CON_SALTOS = [1, 1, 1, 1, 2, 3, 4, 5, 6, 7];

// Una melodía al azar del tipo pedido. `modo`: "M" o "m"; las alteraciones, siempre en menor.
export function generarMelodia({ tipo, foco = null, modo = null, vistos = new Set(), azar = Math.random }) {
  const regla = tipo === "correcto" ? foco ?? alguno(Object.keys(REGLAS_M), azar) : reglaDeTipo(tipo), suyo = regla === "menor" ? "m" : modo ?? "M", lista = TONALIDADES.filter((t) => t.modo === suyo);
  const resuelta = regla === "extremas" && azar() < 0.5, porMedio = resuelta && azar() < 0.3, conSexto = azar() < 0.5, haciaSensible = tipo === "segunda_aumentada" || (tipo === "correcto" && regla === "menor" && conSexto);                    // de las correctas, la mitad con una disonancia que sí se resuelve
  const tope = suyo === "m" && regla !== "menor" ? 15000 : 60000;           // en menor, de alguna hay muy pocas: no merece la pena seguir buscando
  for (let vez = 0; vez < tope; vez++) {
    const tono = alguno(lista, azar), sexta = escala(tono).grados, compases = [...Array.from({ length: suyo === "m" || azar() < 0.6 ? 2 : 3 }, () => alguno(RITMOS, azar)), "4"], n = compases.join("").length;
    if (n < (suyo === "m" ? 6 : 7) || n > 10) continue;
    const donde = compases.flatMap((c, i) => [...c].map(() => i)), base = tono.grados[0].letra, pasos = [21 + base + alguno([0, 2, 4], azar) - (base > 4 ? 7 : 0)];
    let sentido = azar() < 0.6 ? 1 : -1;
    while (pasos.length < n) {
      const i = pasos.length, previo = (pasos.at(-1) - base + 70) % 7;
      // Para que salga el paso del quinto grado a la sensible, dentro de la dominante, se le empuja un poco.
      if (haciaSensible && donde[i] === compases.length - 2 && donde[i - 1] === donde[i] && (previo === 5 || (previo === 4 && azar() < 0.8))) { sentido = 1; pasos.push(pasos.at(-1) + 1); continue; }
      if (azar() < 0.35) sentido = -sentido;
      const antes = pasos.length > 1 ? pasos.at(-1) - pasos.at(-2) : 0, cuanto = alguno(regla === "saltos" ? CON_SALTOS : PASOS, azar);
      if (abs(antes) > 2) { sentido = -Math.sign(antes); if (tipo === "sin_compensar" && azar() < 0.5) sentido = -sentido; pasos.push(pasos.at(-1) + sentido); } else pasos.push(pasos.at(-1) + sentido * cuanto);
      if (pasos.at(-1) < 22 || pasos.at(-1) > 32) break;
    }
    if (pasos.length < n || pasos.at(-1) < 22 || pasos.at(-1) > 32) continue;
    const g = pasos.map((p) => (p - base + 70) % 7), midis = pasos.map((p, i) => {
      const enV = suyo === "m" && donde[i] === compases.length - 2;
      const alto = (enV && g[i] === 6 && tipo !== "sin_alterar") || (enV && g[i] === 5 && g[i + 1] === 6 && pasos[i + 1] > p && tipo !== "segunda_aumentada");
      const x = alto ? sexta[g[i] + 2] : tono.grados[g[i]];
      return Math.floor((p + 14) / 7) * 12 + [0, 2, 4, 5, 7, 9, 11][x.letra] + x.alteracion;
    });
    const notas = midis.map((m) => nota(tono, m)), r = analizarM(tono, compases, notas);
    if (r.dudoso || r.errores.length > 1 || (r.errores[0]?.tipo ?? "correcto") !== tipo || !musical(tono, compases, notas, tipo)) continue;
    if (tipo === "correcto" && (!sirve[regla](r) || (vez < tope / 2 && regla === "extremas" && (resuelta !== r.resueltos.length > 0 || (porMedio && r.resueltos[0][2] === r.resueltos[0][1] + 1))) || (vez < tope / 2 && regla === "menor" && conSexto !== r.alteradas.length > 1))) continue;
    if (tipo === "sin_compensar" && r.errores[0].notas[2] === n - 1) continue;                    // junto a la barra final no cabe lo que dicen las flechas
    if (suyo === "m" && tipo === "final" && notas.at(-1).g !== 4) continue;
    const hallada = montar(tono, compases, notas, r, regla);
    if (!vistos.has(hallada.id)) return hallada;
  }
  return null;
}

export function reconstruirMelodia(id) {
  const [, nombre, ritmo, alturas] = id.split("·"), tono = TONALIDADES.find((t) => t.id === nombre), compases = ritmo.split("-"), notas = alturas.split("-").map((m) => nota(tono, Number(m))), r = analizarM(tono, compases, notas);
  return montar(tono, compases, notas, r, reglaDeTipo(r.errores[0]?.tipo) ?? null);
}

// ---------- Lo que dice el globo ----------
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
export const nombreEntre = (e, i, j) => intervalo(e.notas[i], e.notas[j]).nombre;
// La sensible y, si se llega a ella desde el sexto grado, también ese: los que la melodía eleva al subir.
export const sensibleYSexto = (e) => { const s = e.alteradas.find((i) => e.notas[i].g === 6), par = e.alteradas.find((i) => e.notas[i].g === 5); return par === undefined ? [s] : [par, par + 1]; };
// Adónde tenía que ir el segundo extremo para resolver la disonancia: la sensible, a la tónica; la cuarta aumentada se abre, y las demás se cierran.
export function resolucion({ tono, compases, notas, marcadas: [i, j] }) {
  const va = Math.sign(notas[j].paso - notas[i].paso), sentido = notas[j].g === 6 ? 1 : intervalo(notas[i], notas[j]).p === 3 ? va : -va, paso = notas[j].paso + sentido;
  const enV = tono.modo === "m" && j + 1 >= compases.slice(0, -2).join("").length && j + 1 < notas.length - 1, x = tono.grados[(notas[j].g + sentido + 7) % 7 === 6 && enV ? 7 : (notas[j].g + sentido + 7) % 7];
  return nota(tono, Math.floor((paso + 14) / 7) * 12 + [0, 2, 4, 5, 7, 9, 11][x.letra] + x.alteracion);
}
// La tónica y su tercera más cercanas a la última nota: donde sí concluiría.
export const finales = ({ tono, notas }) => [0, 2].map((g) => {
  const ultima = notas.at(-1), caben = Array.from({ length: 24 }, (_, i) => ultima.midi - 12 + i).filter((m) => m % 12 === tono.grados[g].clase);
  return nota(tono, caben.sort((a, b) => abs(a - ultima.midi) - abs(b - ultima.midi))[0]);
});
const una = (e, i, j) => `una ${nombreEntre(e, i, j)}`;

export function explicarMelodia(e) {
  const { notas, tono } = e, di = (i) => notas[i].sinOctava, [i, j] = e.marcadas, sube = (a, b) => notas[b].paso > notas[a].paso, delGrado = (g) => notaDe(tono, 60 + tono.grados[g].clase).sinOctava;
  switch (e.tipo) {
    case "fin_tonica": return `Acaba en la tónica (${di(i)}): es el final más conclusivo.`;
    case "fin_tercera": return `Acaba en la tercera del acorde de tónica (${di(i)}): concluye, pero algo menos que en la tónica (${delGrado(0)}).`;
    case "fin_otra": case "final": return `La soprano debe acabar en la tónica (${delGrado(0)}) o en su tercera (${delGrado(2)}). Sin embargo, acaba en ${notas[i].g === 4 ? "la quinta" : `el ${notas[i].g + 1}.º grado`} (${di(i)}), que no concluye.`;
    case "cima": return `La nota más aguda (${di(i)}) sale ${{ 3: "tres", 4: "cuatro", 5: "cinco" }[e.marcadas.length]} veces, así que ninguna destaca.`;
    case "sin_alterar": return `En la dominante, el 7.º grado (${di(i)}) sube medio tono, porque es la sensible: tiene que ser ${masAlta(tono, notas[i])}.`;
    case "segunda_aumentada": return `De ${di(i)} a ${di(j)} hay una segunda aumentada. Como la voz sube, el 6.º grado también tiene que subir medio tono: ${masAlta(tono, notas[i])}.`;
    case "sin_compensar": return `Salta ${una(e, i, j)}, de ${di(i)} a ${di(j)}, y sigue ${sube(i, j) ? "subiendo" : "bajando"}. Lo correcto era ${sube(i, j) ? "bajar" : "subir"} después, mejor por grado conjunto.`;
    case "extremos": { const r = resolucion(e); return `De ${di(i)} a ${di(j)} hay ${una(e, i, j)}, y no se resuelve: el ${di(j)} ${notas[j].midi - notas[i].midi === 6 ? `baja a ${di(j + 1)} y ` : ""}debería ${r.paso > notas[j].paso ? "subir" : "bajar"} a ${r.sinOctava}.`; }
  }
  const fin = notas.at(-1);
  switch (e.foco) {
    case "reposo": return `Acaba en ${fin.sinOctava}, ${fin.g ? "la tercera del acorde de tónica: concluye, aunque algo menos que en la tónica" : "la tónica: resulta conclusiva"}.`;
    case "culminante": { const grave = notas.every((x) => x.midi >= notas[e.cima].midi); return `La nota más ${grave ? "grave" : "aguda"} (${di(e.cima)}) sale una sola vez: ese es el punto culminante.`; };
    case "menor": { const suyas = sensibleYSexto(e), sensible = suyas.at(-1), sin = (i) => nota(tono, notas[i].midi - 1).sinOctava, con = (i) => di(i) + (notas[i].alteracion ? "" : " natural");
      return suyas.length > 1 ? `La voz sube a la tónica (${delGrado(0)}). Por eso el 6.º grado (${sin(suyas[0])}) y el 7.º (${sin(sensible)}) suben medio tono: ${con(suyas[0])} y ${con(sensible)}.`
        : `El 7.º grado (${sin(sensible)}) sube medio tono, a ${con(sensible)}: es la sensible y va a la tónica.`; }
    case "saltos": { const septima = (k) => intervalo(notas[k], notas[k + 1]).p === 6, s = e.grandes.find(septima) ?? e.grandes[0]; return `Salta ${una(e, s, s + 1)} hacia ${sube(s, s + 1) ? "arriba" : "abajo"} (${di(s)}–${di(s + 1)}) y lo compensa: enseguida ${sube(s, s + 1) ? "baja" : "sube"} por grado conjunto.${septima(s) ? " Es menos frecuente, pero correcto." : ""}`; }
    case "extremas": { if (!e.resueltos.length) return "Ninguna subida ni bajada tiene los extremos disonantes."; const [a, b, c] = e.resueltos[0];
      return `De ${di(a)} a ${di(b)} hay ${una(e, a, b)}, pero se resuelve: el ${di(b)} ${c > b + 1 ? `acaba ${sube(b, c) ? "subiendo" : "bajando"} a ${di(c)}, después del ${di(b + 1)}` : `${sube(b, c) ? "sube" : "baja"} a ${di(c)}`}.`; }
  }
  return "Cumple todas las recomendaciones para la melodía de una voz.";
}
const masAlta = (tono, x) => nota(tono, x.midi + 1).sinOctava + (nota(tono, x.midi + 1).alteracion ? "" : " natural");

// En una melodía correcta, lo que hay que mirar para ver que no está el error marcado.
export const enfocarMelodia = (e, marcada) => { const c = reglaDeTipo(marcada); return e.tipo === "correcto" && c ? { ...e, foco: sirve[c](e) ? c : null } : e; };
export function descartarMelodia(e, marcada) {
  const c = reglaDeTipo(marcada);
  if (sirve[c](e)) return explicarMelodia({ ...e, foco: c });
  if (c === "menor") return e.tono.modo === "M" ? "Está en modo mayor: no hay nada que alterar." : "Aquí no aparece la sensible.";
  return c === "saltos" ? "No hay ningún salto mayor que una tercera." : "Ninguna subida ni bajada tiene los extremos disonantes.";
}
