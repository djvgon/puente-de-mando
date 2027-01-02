// Qué acorde sale después. Lo que toca repasar sale más, y lo que se falla, hasta acertarlo tres veces seguidas.
import { banco, ERRORES } from "./acordes.js";
import { conceptoDe, CONCEPTOS, familiaDe } from "./catalogo.js";
import { generarEnlaceXS } from "./enlaces-xs.js";
import { delFinal, esDelBajo, reconstruirMelodia } from "./melodia.js";
import { EXCEPCIONES, generarEnlace, TEXTURAS } from "./enlaces.js";
import { acertada, crearMemoria } from "./repaso.js";
import { REPERTORIO } from "./repertorio.js";

const INSISTIR = 4, SIN_QUINTA = 0.25;   // de los acordes correctos, cuántos salen sin la quinta
const CON_EXCEPCION = 0.5;                 // de los enlaces correctos, cuántos llevan algo que parece un error y se admite
const alguno = (lista, azar) => lista[Math.floor(azar() * lista.length)];
let leidas = null;
const melodias = () => (leidas ??= REPERTORIO.map(([foco, id]) => ({ ...reconstruirMelodia(id), foco })));
function porPeso(lista, peso, azar) {
  let x = azar() * lista.reduce((a, e) => a + peso(e), 0);
  return lista.find((e) => (x -= peso(e)) < 0) ?? lista.at(-1);
}

// ---------- Cuándo está superada ----------
// Cuentan las últimas respuestas, no la práctica entera: así un mal comienzo nunca deja sin opciones (Diego).
export const paraSuperar = (tramo) => Math.ceil(tramo * 0.9);        // un 9: 9 de 10, o 14 de 15 (decisión de Diego)
const cuantas = (l) => l.filter(Boolean).length;
// `bien`: cada respuesta, acertada o no. Lo mejor que se ha llegado a tener en un tramo seguido; el registro hace la misma cuenta (privado.mejor_tramo).
export const mejorTramo = (bien, tramo) => Math.max(0, ...bien.map((_, i) => cuantas(bien.slice(Math.max(0, i + 1 - tramo), i + 1))));
// Cuántos aciertos seguidos faltan para lograrlo. Un acierto siempre quita uno.
export function faltan(bien, tramo, minimo = tramo) {
  for (let k = 0; ; k++) {
    const l = [...bien, ...Array(k).fill(true)];
    if (l.length >= minimo && cuantas(l.slice(-tramo)) >= paraSuperar(tramo)) return k;
  }
}
// Pasadas estas, el primer fallo termina la práctica: hora de descansar. Quien va en racha no se corta nunca.
export const DESCANSAR = 40;
export const COMO_MUCHO = DESCANSAR + 20;

// `hastaLograrlo`: sigue hasta que en las últimas `total` haya un 9, con al menos `minimo` preguntas. Sin él, son `total` y ya está.
// `conceptos`: las reglas de la práctica. `repasos`: reglas ya superadas que se mezclan, en ese orden, una vez cada una.
// `textura`: en los enlaces, piano o coro; sin ella, de las dos.
export function crearPractica({ conceptos = ERRORES, textura = null, total = 15, hastaLograrlo = false, minimo = total, repasos = [], memoria = crearMemoria(), azar = Math.random, ahora = Date.now }) {
  const tipos = conceptos.flatMap((c) => CONCEPTOS[c].tipos), vistos = new Set(), veces = {}, respuestas = [];
  // En el final de la melodía no hay errores que buscar: solo se reconoce cuál es.
  const conErrores = conceptos.filter((c) => CONCEPTOS[c].familia !== "MF");
  // Los que están bien en cada `total` preguntas. Con una sola regla, la mitad, uno más o menos para que no se pueda llevar la cuenta: con uno
  // de cada tres, contestar siempre lo mismo abría el candado por suerte (Diego, 26-XII-2026). Con las reglas mezcladas, uno de cada tres.
  const correctos = () => (!conErrores.length ? 0 : conceptos.length === 1 ? Math.round(total / 2) - 1 + Math.floor(azar() * 3) : Math.round(total / 3) + (azar() < 0.5 ? 0 : 1));
  let correctosPorSalir = correctos(), anterior = null, actual = null;
  // Cada repaso, en su tramo de la práctica, y nunca en los dos primeros acordes: primero, la regla nueva.
  const tramo = (total - 2) / Math.max(1, repasos.length);
  const huecos = new Map(repasos.map((t, i) => {
    const de = Math.floor(tramo * i), a = Math.floor(tramo * (i + 1));
    return [2 + de + Math.floor(azar() * (a - de)), t];
  }));

  // Con las reglas mezcladas, ninguna se queda sin salir: si a los errores que quedan les hace falta el sitio, van las que aún no han salido.
  const tiposDe = (c) => CONCEPTOS[c].tipos, sinSalir = () => conceptos.filter((c) => !tiposDe(c).some((t) => veces[t]));
  const elegirError = (errores) => porPeso(errores <= sinSalir().length ? sinSalir().flatMap(tiposDe) : tipos, (t) => (memoria.toca(conceptoDe(t), ahora()) ? INSISTIR : 1 / (1 + (veces[t] ?? 0))) * (t === anterior ? 0.4 : 1), azar);

  // Primero las voces y la tonalidad, y luego el acorde, para que no mande la variante que tiene más acordes.
  // El tope evita lo contrario: que se repitan los dos únicos acordes con el tenor y el bajo demasiado lejos.
  function acordeDe(tipo) {
    const sinQuinta = tipo === "correcto" && azar() < SIN_QUINTA;
    const suyos = banco()[tipo].filter((a) => tipo !== "correcto" || a.sinQuinta === sinQuinta), nuevos = suyos.filter((a) => !vistos.has(a.id));
    const libres = nuevos.length ? nuevos : suyos;           // en una práctica muy larga se pueden acabar
    // La mitad de los cruces son de contralto y tenor: en pentagramas distintos son los que más cuesta ver (Diego).
    const cuantos = {};
    for (const a of libres) cuantos[a.voces.join()] = (cuantos[a.voces.join()] ?? 0) + 1;
    const voces = porPeso(Object.keys(cuantos), (v) => Math.min(cuantos[v], 20) * (tipo === "cruce" && v === "1,2" ? 2 : 1), azar);
    const deVoces = libres.filter((a) => a.voces.join() === voces);
    const triada = alguno([...new Set(deVoces.map((a) => a.triada))], azar);
    return alguno(deVoces.filter((a) => a.triada === triada), azar);
  }
  // Una en escritura para coro y la siguiente en escritura de piano, empezando por cualquiera de las dos (Diego, 31-XII-2026).
  const escrituras = Object.keys(TEXTURAS), empieza = Math.floor(azar() * escrituras.length);
  let puestas = 0;
  const enlaceXSDe = (tipo) => generarEnlaceXS({ tipo, foco: tipo === "correcto" ? alguno(conceptos.filter((c) => CONCEPTOS[c].familia === "XS"), azar) : null, textura: textura ?? escrituras[(empieza + puestas++) % escrituras.length], vistos, azar });
  // Las melodías no se inventan sobre la marcha: salen del repertorio que revisa Diego. Si de un error no quedan, otro de su misma regla.
  function melodiaDe(tipo) {
    const suyas = conceptos.filter((c) => CONCEPTOS[c].familia === "M"), regla = tipo === "correcto" ? alguno(suyas, azar) : conceptoDe(tipo);
    const deRegla = melodias().filter((e) => e.foco === regla && (e.tipo === "correcto") === (tipo === "correcto")), libres = deRegla.filter((e) => !vistos.has(e.id));
    const suyos = libres.filter((e) => e.tipo === tipo);
    return alguno(suyos.length ? suyos : libres.length ? libres : deRegla, azar);
  }
  // Para el final valen todas las de la soprano que no tengan otra cosa que corregir.
  function finalDe(tipo) {
    const suyas = melodias().filter((e) => ["correcto", "final"].includes(e.tipo) && !esDelBajo(e)).map(delFinal).filter((e) => e.tipo === tipo), libres = suyas.filter((e) => !vistos.has(e.id));
    return alguno(libres.length ? libres : suyas, azar);
  }
  function enlaceDe(tipo) {
    const suyas = tipo === "correcto" ? null : CONCEPTOS[conceptoDe(tipo)].texturas;       // el cruzamiento melódico, solo en coro
    const pedido = { tipo, amplio: tipo === "correcto" && conceptos.includes("cruce_melodico") && azar() < 0.7, textura: textura ?? suyas?.[0] ?? alguno(Object.keys(TEXTURAS), azar), vistos, azar };
    const posibles = conceptos.flatMap((c) => EXCEPCIONES[c] ?? []);
    const solo = conceptos.length === 1 && conceptos[0] === "unisonos";         // ahí todos llevan un unísono: si no, se vería cuál está bien
    const excepcion = tipo === "correcto" && posibles.length && (solo || azar() < CON_EXCEPCION) ? alguno(posibles, azar) : null;
    if (excepcion?.startsWith("Y5")) pedido.textura = "coro";
    return generarEnlace({ ...pedido, excepcion }) ?? generarEnlace(pedido);       // de alguna excepción hay pocos: si se acaban, uno normal
  }

  return {
    total, respuestas, repasos,
    get numero() { return respuestas.length + 1; },
    get faltan() { return faltan(respuestas.map((r) => r.bien), total, minimo); },
    get terminada() {
      if (!hastaLograrlo) return respuestas.length >= total;
      return respuestas.length > 0 && (this.faltan === 0 || (respuestas.length >= DESCANSAR && !respuestas.at(-1).bien));
    },
    siguiente() {
      if (respuestas.length && respuestas.length % total === 0) correctosPorSalir = correctos();
      const repaso = huecos.get(respuestas.length), quedan = total - (respuestas.length % total) - [...huecos.keys()].filter((h) => h >= respuestas.length).length;
      const tipo = repaso ? alguno(CONCEPTOS[repaso].tipos, azar) : (azar() < correctosPorSalir / quedan ? "correcto" : elegirError(quedan - correctosPorSalir));
      if (tipo === "correcto") correctosPorSalir--;
      const familia = familiaDe(tipo === "correcto" ? alguno(conErrores, azar) : tipo);
      actual = { Y: acordeDe, XS: enlaceXSDe, XN: enlaceDe, M: melodiaDe, MF: finalDe }[familia](tipo);
      vistos.add(actual.id);
      anterior = actual.tipo;
      veces[anterior] = (veces[anterior] ?? 0) + 1;
      return actual;
    },
    // `senaladas`: si ha pulsado lo que había que pulsar. Donde no se pide señalar, no cuenta.
    responder(marcada, senaladas = true) {
      const r = { id: actual.id, tipo: actual.tipo, marcada, senaladas, cuando: ahora() };
      r.bien = acertada(r);
      respuestas.push(r);
      memoria.apuntar(r);
      return r;
    },
  };
}
