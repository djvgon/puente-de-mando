// node --test reglas/pruebas/reglas.test.mjs   (la última necesita Playwright; NAVEGADOR elige el motor)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { test } from "node:test";
import { banco, clasificar, descartar, ERRORES, explicar, nombrePaso, nota, notasQueFaltan, SIN_ERROR, TEXTO_TESITURA, TIPOS, TRIADAS, VOCES, ZONAS } from "../acordes.js";
import { EJEMPLOS, respuestasDe } from "../cuestionarios.js";
import { cabeEn, FAMILIAS as DE_FAMILIA, CONCEPTOS, conceptoDe, grupoDeRegla, GRUPOS, PRACTICAS, TODOS } from "../catalogo.js";
import { descartarEnlace, EXCEPCIONES, explicarEnlace, generarEnlace, reconstruirEnlace, REGLAS_XN, TEXTURAS, TIPOS_XN } from "../enlaces.js";
import { golpesDe } from "../cuestionarios.js";
import { analizarXS, cifrar, descartarEnlaceXS, enfocar, explicarEnlaceXS, generarEnlaceXS, reconstruirEnlaceXS, REGLAS_XS, TIPOS_XS } from "../enlaces-xs.js";
import { ARMONIZADAS } from "../armonizadas.js";
import { accidentales, dibujarMelodia } from "../dibujo-melodia.js";
import { delFinal, descartarMelodia, enfocarMelodia, explicarMelodia, generarMelodia, reconstruirMelodia, REGLAS_M, resolucion, TIPOS_M, TIPOS_MF } from "../melodia.js";
import { monstruo } from "../monstruo.js";
import { REPERTORIO } from "../repertorio.js";
import { dibujarEnlace } from "../dibujo-enlaces.js";
import { armadura, dibujar, dibujarConCruce, dibujarConDistancia } from "../partitura.js";
import { COMO_MUCHO, crearPractica, DESCANSAR, faltan, mejorTramo, paraSuperar } from "../practica.js";
import { crearMemoria, DESCANSO, dominio, luzDe } from "../repaso.js";
import { servir } from "../../pieza/pruebas/servidor.mjs";

const alturas = (nombres) => nombres.split(" ").map((n) => { const [, l, a, o] = n.match(/^(do|re|mi|fa|sol|la|si)(#|b)?(\d)$/); return { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 }[l] + (a === "#" ? 1 : a === "b" ? -1 : 0) + (Number(o) + 2) * 12; });
const triada = (id) => TRIADAS.find((t) => t.id === id);

// Acordes que Diego escribió a mano, con el error de la carpeta en que los guarda.
const DE_DIEGO = `correcto DoM do4 sol3 mi3 do2|correcto FaM fa3 la2 do2 fa1|correcto FaM fa4 la3 do3 fa2|correcto Lam mi4 do4 la3 la1|correcto Mim mi4 si3 sol3 mi2|correcto Rem re4 la3 fa3 re2|correcto SibM sib3 fa3 re3 sib1
distancia FaM fa4 do4 la2 fa2|distancia FaM do4 la3 fa2 fa1|distancia Lam la3 mi3 do2 la1|distancia SibM fa4 re4 sib2 sib1|distancia SolM si3 sol3 re2 sol1
incompleto DoM do4 sol3 do3 do2|incompleto FaM fa4 do4 fa3 fa2|incompleto FaM fa3 do3 fa2 fa1|incompleto Rem re4 la3 re3 re2|incompleto Sim fa#4 si3 si2 si1|incompleto SolM re4 sol3 re3 sol1
alienigena DoM do4 mi3 si2 do2|alienigena SolM re4 la3 si2 sol2|alienigena SolM la3 si2 sol2 sol1
tesitura DoM mi4 sol3 do3 do1|tesitura DoM sol4 mi4 mi3 do2|tesitura Mim si3 mi3 sol2 mi1|tesitura Rem fa4 fa3 la2 re1|tesitura SolM si4 re4 sol3 sol1
unisono Sim re3 si2 si2 si1|cruce DoM do4 mi3 sol3 do2|cruce Rem re4 fa3 la3 re2|cruce SolM sol3 si2 re3 sol1`.split(/[|\n]/);

test("los acordes de Diego dan el error de su carpeta", () => {
  for (const linea of DE_DIEGO) {
    const [tipo, id, ...notas] = linea.split(" ");
    const hallado = clasificar(triada(id), alturas(notas.join(" "))).map((f) => f.tipo);
    assert.deepEqual(hallado, tipo === "correcto" ? [] : [tipo], linea);
  }
});

test("cada acorde rompe una regla como mucho, y es la que dice", () => {
  const b = banco();
  for (const tipo of Object.keys(TIPOS)) {
    assert.ok(b[tipo].length > 90, `${tipo}: ${b[tipo].length}`);
    for (const a of b[tipo]) {
      assert.deepEqual(clasificar(a.triada, a.midi).map((f) => f.tipo), tipo === "correcto" ? [] : [tipo], a.id);
      assert.equal(a.midi[3] % 12, a.triada.grados[0].clase, `${a.id}: el bajo lleva la fundamental`);
      const clases = new Set(a.midi.map((m) => m % 12)), quinta = a.triada.grados[4].clase;
      if (!["alienigena", "correcto"].includes(tipo)) assert.ok(clases.has(quinta), `${a.id}: en un error no falta además la quinta`);
      assert.equal(a.sinQuinta, !clases.has(quinta));
      assert.ok(!/undefined|NaN/.test(explicar(a)), explicar(a));
      assert.ok(explicar(a).length <= 90, `demasiado largo para el globo: ${explicar(a)}`);
      if (tipo === "correcto") for (const otra of ERRORES) assert.ok(!/undefined|NaN/.test(descartar(a, otra)) && descartar(a, otra).length <= 90);
    }
  }
});

test("en la solución se ven en color las voces culpables, y solo esas", () => {
  for (const tipo of ["distancia", "unisono", "cruce"]) {
    const a = banco()[tipo][7], dibujo = tipo === "distancia" ? dibujarConDistancia(a) : tipo === "cruce" ? dibujarConCruce(a) : dibujar(a, { marcar: a.voces });
    const conColor = [...dibujo.matchAll(/<g class="(marcada|fuera)" data-voz="(\w+)"/g)].map((m) => VOCES.indexOf(m[2]));
    assert.deepEqual(conColor.sort(), a.voces, tipo);
  }
});
test("en la solución de «distancia», las cuatro voces con su nota y los tres intervalos: en rojo, solo el que se pasa, y sin pisarse", () => {
  for (const a of banco().distancia) {
    const s = dibujarConDistancia(a), [mal] = a.voces, alturas = [...s.matchAll(/<text class="rotulo[^>]* y="([\d.]+)"/g)].map((m) => Number(m[1]));
    const verdes = [...s.matchAll(/class="practicable">.*?<text[^>]*>([^<]*)</g)].map((m) => m[1]), entre = [0, 1, 2].map((v) => a.notas[v].paso - a.notas[v + 1].paso + 1), dice = (n) => (n > 8 ? `8ª+${n - 7}ª` : `${n}ª`);
    assert.equal((s.match(/Más de una octava/g) ?? []).length, 1); assert.ok(s.includes(`(${dice(entre[mal])}) 💥`)); assert.ok(entre[mal] > 8);
    assert.deepEqual(verdes, entre.filter((_, v) => v !== mal).map(dice), a.id);
    for (const [v, n] of a.notas.entries()) assert.ok(s.includes(`${VOCES[v]} <tspan class="su-nota">${n.nombre}<`));
    alturas.slice(1).forEach((yy, v) => assert.ok(yy - alturas[v] > (v === mal ? 51 : 39), a.id)); assert.ok(alturas[0] > 12 && alturas[3] < 300, a.id);
    assert.ok(explicar(a).endsWith(`hay más de una octava (${dice(entre[mal])}).`));
  }
});
test("entre tenor y bajo puede haber más de una octava, o de dos", () => {
  assert.deepEqual(clasificar(triada("DoM"), alturas("mi4 do4 sol3 do1")).map((f) => f.tipo), ["tesitura"]);
  assert.deepEqual(clasificar(triada("SolM"), alturas("re4 si3 sol3 sol1")).map((f) => f.tipo), []);
});

test("en el acorde incompleto se pregunta qué nota falta: cuatro, distintas, ninguna está en el acorde, y la buena es la de la explicación", () => {
  for (const a of banco().incompleto) {
    const l = notasQueFaltan(a.triada), buenas = l.filter((n) => n.bien);
    assert.equal(new Set(l.map((n) => n.nombre)).size, 4, a.id); assert.equal(buenas.length, 1, a.id);
    assert.ok(explicar(a).endsWith(`la tercera: ${buenas[0].nombre}.`), a.id);
    assert.ok(l.every((n) => !a.notas.some((x) => x.sinOctava === n.nombre)), a.id);
  }
  const de = (id) => notasQueFaltan(TRIADAS.find((t) => t.id === id)).map((n) => n.nombre);
  assert.deepEqual([de("ReM"), de("Lam"), de("Solm")], [["mi", "fa", "fa♯", "sol"], ["si", "do", "do♯", "re"], ["la", "si♭", "si", "do"]]);
});
test("al acertar «Acorde incompleto» se elige la nota, con un toque; si no es esa, no cuenta como acierto", async () => {
  const pedir = createRequire(import.meta.url);
  let pw; try { pw = pedir("playwright"); } catch { pw = pedir(execSync("npm root -g").toString().trim() + "/playwright"); }
  const sitio = await servir({}), navegador = await pw[process.env.NAVEGADOR ?? "chromium"].launch();
  try {
    const p = await navegador.newPage({ viewport: { width: 360, height: 700 } }), fallos = []; p.setDefaultTimeout(8000); p.on("pageerror", (e) => fallos.push(e.message));
    await p.goto(`${sitio.origen}/reglas/ejemplo/#incompleto`); await p.click("[data-empezar]");
    for (let i = 0, vistas = 0; vistas < 3 && i < 30; i++) {
      await p.click('[data-respuesta="incompleto"]');
      if (await p.locator("[data-falta]").count()) {
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        // Los dos primeros, mal (la segunda y la cuarta nunca son); el tercero, por el nombre de la explicación: la buena es una de las dos de en medio.
        await p.locator("[data-falta]").nth([0, 3, 1][vistas]).click(); vistas++;
        const titular = await p.locator(".globo h3").textContent();
        if (vistas < 3) { assert.equal(titular, "Falta una, pero no es esa."); assert.equal(await p.locator(".globo.mal").count(), 1); }
        else assert.equal(titular, await p.locator(".globo.bien").count() ? "Eso es: acorde incompleto." : "Falta una, pero no es esa.");
        assert.match(await p.locator(".globo p").first().textContent(), /le falta la tercera/);
      }
      await p.click("[data-seguir]");
    }
    assert.deepEqual(fallos, []);
  } finally { await navegador.close(); sitio.cerrar(); }
});
test("el ejemplo de cada regla del acorde tiene ese error y ningún otro", () => {
  for (const t of ERRORES) {
    const [nombre, alturas] = EJEMPLOS[t].split("·");
    assert.deepEqual(clasificar(TRIADAS.find((x) => x.id === nombre), alturas.split("-").map(Number)).map((f) => f.tipo), [t]);
  }
});
test("una nota alienígena no forma otro acorde conocido", () => {
  const conocidos = [];
  for (let r = 0; r < 12; r++) for (const f of [[0, 4, 7], [0, 3, 7], [0, 3, 6], [0, 4, 7, 10], [0, 4, 7, 11], [0, 3, 7, 10], [0, 3, 6, 10], [0, 3, 6, 9]]) conocidos.push(f.map((i) => (r + i) % 12).sort((a, b) => a - b).join());
  for (const a of banco().alienigena) assert.ok(!conocidos.includes([...new Set(a.midi.map((m) => m % 12))].sort((x, y) => x - y).join()), a.id);
});

test("las zonas de cada voz caben en su tesitura", () => {
  assert.deepEqual(ZONAS.map((z) => z.extremas.map(nombrePaso).join("–")), TEXTO_TESITURA);
  const soprano = Object.values(ZONAS[0]).map((z) => z.map(nombrePaso).join("–"));
  assert.deepEqual(soprano, ["do3–la4", "mi3–fa4", "sol3–re4"]);          // las que dio Diego
});

test("las notas se nombran como en el libro", () => {
  assert.equal(nota(triada("DoM"), 60).nombre, "do3");
  assert.equal(nota(triada("ReM"), 66).nombre, "fa♯3");
  assert.equal(nota(triada("Solm"), 58).nombre, "si♭2");
});

const azarFijo = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);
const DIA = 86400000, HOY = Date.UTC(2027, 0, 8);
const contestar = (tipo, marcada, cuando, veces = 1) => Array.from({ length: veces }, (_, i) => ({ tipo, marcada, cuando: cuando + i * 1000 }));
test("uno de cada tres está bien, no se repiten y lo que se falla sale más", () => {
  let sinQuinta = 0, correctos = 0, floja = 0, normal = 0;
  const conFallo = () => crearMemoria(contestar("distancia", "cruce", HOY - DIA));
  for (let i = 1; i <= 400; i++) {
    const p = crearPractica({ total: 20, azar: azarFijo(i), memoria: conFallo(), ahora: () => HOY });
    while (!p.terminada) { const a = p.siguiente(); sinQuinta += a.tipo === "correcto" && a.sinQuinta; p.responder("no-sabe"); }
    assert.equal(new Set(p.respuestas.map((r) => r.id)).size, 20);
    correctos += p.respuestas.filter((r) => r.tipo === "correcto").length;
    const memoria = conFallo(), q = crearPractica({ total: 20, azar: azarFijo(i), memoria, ahora: () => HOY });
    memoria.apuntar = () => {};                      // que siga tocando toda la práctica
    while (!q.terminada) q.responder(q.siguiente().tipo);
    floja += q.respuestas.filter((r) => r.tipo === "distancia").length;
    normal += q.respuestas.filter((r) => r.tipo === "cruce").length;
  }
  assert.ok(correctos / 8000 > 0.3 && correctos / 8000 < 0.4, String(correctos / 8000));
  assert.ok(sinQuinta / correctos > 0.2 && sinQuinta / correctos < 0.3, `sin quinta: ${sinQuinta} de ${correctos}`);
  assert.ok(floja > 2 * normal, `${floja} frente a ${normal}`);
});

test("con una sola regla, la mitad está bien, y contestar siempre lo mismo no abre el candado", () => {
  let bien = 0, todas = 0, abiertos = 0;
  for (let i = 1; i <= 200; i++) {
    const p = crearPractica({ ...PRACTICAS.cruce, hastaLograrlo: true, azar: azarFijo(i), ahora: () => HOY });
    while (!p.terminada) { bien += p.siguiente().tipo === "correcto"; todas++; p.responder("cruce"); }
    abiertos += p.faltan === 0;
  }
  assert.ok(bien / todas > 0.45 && bien / todas < 0.55, String(bien / todas)); assert.ok(abiertos <= 6, `abiertos por suerte: ${abiertos} de 200`);
});

test("en cada práctica entra una vez cada regla ya superada, y no al principio", () => {
  for (let i = 1; i <= 300; i++) {
    const p = crearPractica({ conceptos: ["cruce"], total: 15, repasos: ["distancia", "tesitura", "unisono"], azar: azarFijo(i), ahora: () => HOY });
    while (!p.terminada) p.responder(p.siguiente().tipo);
    const tipos = p.respuestas.map((r) => r.tipo), cuantas = (t) => tipos.filter((x) => x === t).length;
    for (const t of ["distancia", "tesitura", "unisono"]) assert.equal(cuantas(t), 1, tipos.join());
    assert.ok(tipos.slice(0, 2).every((t) => ["cruce", "correcto"].includes(t)));
    assert.ok(cuantas("cruce") >= 5 && cuantas("correcto") >= 3, tipos.join());
  }
});

test("cuentan las últimas respuestas: un mal comienzo no deja sin opciones, y nadie se eterniza", () => {
  const no = [false, false], si = (n) => Array(n).fill(true);
  assert.deepEqual([paraSuperar(15), paraSuperar(20)], [14, 18]);
  assert.deepEqual([faltan([], 15), faltan(no, 15), faltan([...no, ...si(13)], 15), faltan([...no, ...si(14)], 15)], [15, 14, 1, 0]);
  assert.deepEqual([faltan(si(14), 15), faltan([...si(7), false, ...si(7)], 15)], [1, 0], "al menos quince, con un fallo como mucho");
  assert.deepEqual([faltan([], 20, 0), faltan(no, 20, 0), faltan(si(18), 20, 0)], [18, 18, 0], "el monstruo cae en cuanto se queda sin vidas");
  assert.deepEqual([mejorTramo([...no, ...si(14), ...no], 15), mejorTramo([], 15), mejorTramo(si(9), 15)], [14, 0, 9]);
  const azar = azarFijo(3);
  for (const [id, p] of Object.entries(PRACTICAS)) for (const tino of [0.5, 0.8, 0.95]) {
    const m = crearPractica({ ...p, hastaLograrlo: true, minimo: id.startsWith("jefe") ? 0 : p.total, azar, ahora: () => HOY });
    while (!m.terminada) {
      const a = m.siguiente(), antes = m.faltan, bien = azar() < tino;
      m.responder(bien ? a.tipo : "no-sabe");
      if (bien) assert.equal(m.faltan, antes - 1, "cada acierto acerca un paso");
    }
    const r = m.respuestas.map((x) => x.bien), logrado = mejorTramo(r, p.total) >= paraSuperar(p.total);
    assert.equal(logrado, m.faltan === 0);
    assert.ok(r.length <= COMO_MUCHO && (logrado || (r.length >= DESCANSAR && !r.at(-1))), `${id}: ${r.length}`);
    const bien = m.respuestas.filter((x) => x.tipo === "correcto").length / r.length;
    if (id === "reposo") assert.equal(bien, 0, "en el final no hay errores que buscar");
    else assert.ok(bien > 0.2 && bien < (p.conceptos.length > 1 ? 0.55 : 0.75), `${id}: ${bien} sin error`);
  }
});

// Enlaces que Diego escribió a mano, con el error de la carpeta en que los guarda.
const ENLACES_DE_DIEGO = `octavas_seguidas XN·coro·DoM·74-67-59-43·76-72-60-48|octavas_seguidas XN·coro·SolM·78-71-62-47·79-76-64-52|octavas_seguidas XN·piano·DoM·74-69-65-50·79-71-67-55
quintas_seguidas XN·coro·FaM·74-65-58-50·69-64-57-48|quintas_seguidas XN·coro·DoM·81-72-65-57·79-74-67-59|quintas_seguidas XN·piano·DoM·76-69-64-48·74-67-67-47
octava_directa XN·coro·SibM·72-63-55-48·70-67-63-51|octava_directa XN·coro·DoM·69-60-52-45·67-64-60-48|octava_directa XN·piano·DoM·72-69-65-48·69-65-57-50
quinta_directa XN·piano·DoM·74-69-65-50·67-64-60-52|quinta_directa XN·piano·DoM·69-64-60-45·62-59-55-47
correcto XN·coro·DoM·77-69-62-50·79-71-62-47|correcto XN·coro·Mim·75-66-59-47·76-67-59-43|correcto XN·piano·SolM·76-71-67-52·74-71-66-47|correcto XN·piano·DoM·72-67-64-48·71-67-62-43`.split(/[|\n]/);
test("los enlaces de Diego dan el error de su carpeta", () => {
  for (const linea of ENLACES_DE_DIEGO) { const [tipo, id] = linea.split(" "); assert.equal(reconstruirEnlace(id).tipo, tipo, linea); }
});

// Una segunda cuenta, hecha de otra manera, para no fiarse solo del generador: en semitonos y por parejas.
function contar({ acordes: [a, b] }) {
  const f = [];
  for (const [i, j] of [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]) {
    const de = (a[i].midi - a[j].midi) % 12, a_ = (b[i].midi - b[j].midi) % 12, di = b[i].midi - a[i].midi, dj = b[j].midi - a[j].midi, que = { 0: "octava", 7: "quinta" }[a_];
    if (!di || !dj || !que) continue;
    const salta = (x) => Math.abs(x) > 2;
    if (de === a_) f.push(`${que}s_seguidas`);
    else if (di * dj > 0 && salta(di) && (j === 3 || salta(dj))) f.push(`${que}_directa`);
  }
  return f;
}
// Parejas que van de una quinta (justa o disminuida) o una octava a otra, o que llegan a ella subiendo o bajando a la vez.
function sospechas({ acordes: [a, b] }) {
  let n = 0;
  for (const [i, j] of [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]) {
    const clase = (x) => { const s = (x[i].midi - x[j].midi) % 12, p = (x[i].paso - x[j].paso) % 7; return p === 4 ? "quinta" : s === 0 ? "octava" : null; };
    const di = b[i].midi - a[i].midi, dj = b[j].midi - a[j].midi, de = clase(a), hasta = clase(b);
    if (di && dj && hasta && (de === hasta || (di * dj > 0 && (b[i].midi - b[j].midi) % 12 !== 6))) n++;
  }
  return n;
}
test("cada enlace rompe una regla como mucho, y es la que dice; las excepciones lo son", () => {
  const azar = azarFijo(11), mismo = ({ acordes }) => new Set(acordes.map((a) => [...new Set(a.map((n) => n.midi % 12))].sort().join())).size === 1;
  const casos = [...Object.keys(TIPOS_XN).map((tipo) => ({ tipo })), ...Object.values(EXCEPCIONES).flat().map((excepcion) => ({ tipo: "correcto", excepcion }))];
  for (const textura of Object.keys(TEXTURAS)) for (const caso of casos.filter((c) => !/^(cruce_melodico|unisono)/.test(c.tipo) && !/^Y5/.test(c.excepcion))) {
    let hay = 0;
    for (let i = 0; i < 60; i++) {
      const e = generarEnlace({ ...caso, textura, azar });
      if (!e) continue;
      hay++;
      assert.deepEqual(contar(e), caso.tipo !== "correcto" ? [caso.tipo] : caso.excepcion === "XNe1" ? contar(e) : [], e.id);
      if (caso.tipo !== "correcto") assert.deepEqual([sospechas(e), reconstruirEnlace(e.id).admitida], [1, null], `${e.id}: con un error, nada más que se le parezca`);
      assert.equal(reconstruirEnlace(e.id).tipo, caso.tipo, e.id);
      assert.equal(e.admitida?.codigo ?? null, caso.tipo === "correcto" ? caso.excepcion ?? null : e.admitida?.codigo ?? null);
      if (caso.excepcion === "XNe1") assert.ok(mismo(e), e.id);
      for (const dice of [explicarEnlace(e), descartarEnlace({ ...e, admitida: null }, "quinta_directa")]) assert.ok(!/undefined|NaN|null/.test(dice) && dice.length <= 140, dice);
    }
    assert.ok(hay >= 5, `${textura} ${JSON.stringify(caso)}: ${hay}`);
  }
});

test("el cruzamiento melódico: una voz, y solo una, deja atrás la nota que tenía su vecina; en los demás enlaces no lo hay nunca", () => {
  const azar = azarFijo(5), pasan = ({ acordes: [a, b] }) => [[0, 1], [1, 2], [2, 3]].flatMap(([s, i]) => [...(b[i].midi > a[s].midi ? [[s, i, i]] : []), ...(b[s].midi < a[i].midi ? [[s, i, s]] : [])]);
  const pares = new Set();
  assert.equal(generarEnlace({ tipo: "cruce_melodico", textura: "piano", azar }), null);
  for (let i = 0; i < 300; i++) {
    const e = generarEnlace({ tipo: "cruce_melodico", textura: "coro", azar }), [a, b] = e.acordes;
    assert.deepEqual([contar(e), pasan(e)], [[], [[...e.voces, e.pasa]]], e.id); pares.add(`${e.voces}>${e.pasa}`);
    for (const x of [a, b]) for (let v = 0; v < 3; v++) assert.ok(x[v].midi > x[v + 1].midi, `${e.id}: en cada acorde, cada voz en su sitio`);
    const r = reconstruirEnlace(e.id); assert.deepEqual([r.tipo, r.voces, r.pasa], [e.tipo, e.voces, e.pasa]);
    assert.match(explicarEnlace(e), /^(La soprano|La contralto|El tenor|El bajo) (sube a \S+, por encima|baja a \S+, por debajo) del \S+ que tenía (la soprano|la contralto|el tenor|el bajo)\.$/);
    for (const textura of Object.keys(TEXTURAS)) if (i % 8 < 5) assert.deepEqual(pasan(generarEnlace({ tipo: Object.keys(TIPOS_XN)[i % 8], textura, amplio: i % 2 > 0, azar })), []);
  }
  assert.equal(pares.size, 6);
  for (let i = 1; i <= 15; i++) {
    const p = crearPractica({ conceptos: ["seguidas", "directas", "cruce_melodico"], total: 15, azar: azarFijo(i), ahora: () => HOY });
    while (!p.terminada) { const e = p.siguiente(); if (e.tipo === "cruce_melodico") assert.equal(e.textura, "coro"); p.responder(e.tipo); }
    assert.ok(p.respuestas.some((r) => r.tipo === "cruce_melodico"), "con el monstruo sale siempre alguno");
  }
});

test("los ejemplos de cada caso de las quintas y octavas son lo que dicen, en las dos texturas", () => {
  const debe = { seguidas: ["quintas_seguidas", "octavas_seguidas", "XN1e"], directas: ["quinta_directa", "octava_directa", "XN2e", "XN3e", "XNe1"] };
  for (const [c, son] of Object.entries(debe)) for (const textura of ["piano", "coro"])
    assert.deepEqual(REGLAS_XN[c].casos.map(([, en]) => { const e = reconstruirEnlace(`XN·${textura}·DoM·${en[textura]}`); return e.admitida?.codigo ?? e.tipo; }), son, `${c} ${textura}`);
  // Los pequeños vídeos: cada enlace es lo que se dice de él, y cada grupo (la octava o la quinta) sale del mismo acorde. «Bien» es sin nada que admitir.
  const guion = { seguidas: ["bien", "octavas_seguidas", "bien", "bien", "quintas_seguidas", "bien"], directas: ["bien", "octava_directa", "bien", "XN2e", "bien", "quinta_directa", "bien"] };
  for (const [c, son] of Object.entries(guion)) for (const textura of ["piano", "coro"]) {
    const v = REGLAS_XN[c].evitar[textura].map((x) => reconstruirEnlace(`XN·${textura}·DoM·${x}`)), k = v.length - 3;
    assert.deepEqual(v.map((e) => e.admitida?.codigo ?? (e.tipo === "correcto" ? "bien" : e.tipo)), son, `${c} ${textura}`);
    for (const [uno, ...otros] of [v.slice(0, 3), v.slice(k)]) for (const e of otros) assert.deepEqual(e.acordes[0], uno.acordes[0]);
    // Las dos voces que se siguen llegan (en las directas) o salen (en las seguidas) de su octava o su quinta, y al arreglarlo ya no hay movimiento directo a ella.
    for (const [bien, mal, , justo] of [[v[0], v[1], v[2], 0], [v[k], v[k + 1], v[k + 2], 7]]) { const [i, j] = mal.voces, x = bien.acordes[c === "directas" ? 1 : 0]; assert.equal((x[i].midi - x[j].midi) % 12, justo, `${c} ${textura}`); }
  }
});

test("todos los acordes de los enlaces van cifrados: el grado y su inversión, también el VII con la sensible en menor", () => {
  const azar = azarFijo(9), vistos = new Set();
  for (let i = 0; i < 400; i++) {
    const e = generarEnlace({ tipo: Object.keys(TIPOS_XN)[i % 8], textura: i % 8 < 5 && i % 3 ? "piano" : "coro", azar });
    for (const x of e.acordes) {
      const { grado, cifra } = cifrar(e.tono, x), n = ["I", "II", "III", "IV", "V", "VI", "VII"].indexOf(grado), suyas = [0, 2, 4].map((k) => (n + k) % 7).map((k) => (k === 6 && ["V", "VII"].includes(grado) ? (e.tono.grados[0].clase + 11) % 12 : e.tono.grados[k].clase));
      assert.deepEqual([...new Set(x.map((y) => y.midi % 12))].sort(), [...suyas].sort(), e.id); assert.equal(x[3].midi % 12, suyas[["", "♯"].includes(cifra) ? 0 : { 6: 1, 64: 2 }[cifra]], e.id); vistos.add(e.tono.modo + grado);
    }
  }
  assert.ok(vistos.has("mVII") && vistos.has("MVII") && vistos.has("mV"));
});

test("el unísono al enlazar: se llega por movimiento contrario y se sale por contrario u oblicuo; si no, hay cruzamiento, y nada más", () => {
  const azar = azarFijo(8), iguales = (x) => [0, 1, 2].filter((v) => x[v].midi === x[v + 1].midi);
  for (const [tipo, excepcion] of [["unisono_llega"], ["unisono_sale"], ["correcto", "Y5a"], ["correcto", "Y5b"]]) {
    const pares = new Set(), sentidos = new Set(), llega = tipo === "unisono_llega" || excepcion === "Y5a";
    assert.equal(generarEnlace({ tipo, excepcion, textura: "piano", azar }), null);
    for (let i = 0; i < 150; i++) {
      const e = generarEnlace({ tipo, excepcion, textura: "coro", azar }), [a, b] = e.acordes, [v, w] = e.voces, di = b[v].midi - a[v].midi, dj = b[w].midi - a[w].midi;
      assert.deepEqual([iguales(a), iguales(b)], llega ? [[], [v]] : [[v], []], e.id); pares.add(v); sentidos.add(Math.sign(di * dj));
      if (tipo === "correcto") assert.ok(di * dj < 0 || (!llega && di * dj === 0 && di !== dj), e.id); else assert.ok(di * dj > 0, e.id);
      const cruzan = [0, 1, 2].filter((x) => b[x + 1].midi > a[x].midi || b[x].midi < a[x + 1].midi); assert.deepEqual(cruzan, tipo === "correcto" ? [] : [v], e.id);
      const sin = (x) => x.filter((_, k) => k !== w); for (const [x, y] of [[sin(a), sin(b)]]) assert.deepEqual(contar({ acordes: [[...x, x[2]], [...y, y[2]]] }).filter((f) => f !== "octava_seguidas" && f !== "octavas_seguidas"), [], e.id);
      const r = reconstruirEnlace(e.id), dice = explicarEnlace(e); assert.deepEqual([r.tipo, r.voces], [e.tipo, e.voces]); assert.ok(!/undefined|null/.test(dice) && dice.length <= 145, dice);
    }
    assert.equal(pares.size, 3); assert.deepEqual([...sentidos].map((x) => x + 0).sort(), excepcion === "Y5b" ? [-1, 0] : excepcion ? [-1] : [1]);
  }
  // En su práctica, todos llevan un unísono; con el monstruo, algunos de los correctos también, para que verlo no delate la respuesta.
  let conUno = 0;
  for (let i = 1; i <= 12; i++) for (const id of ["unisonos-coro", "jefe-xn"]) {
    const p = crearPractica({ ...PRACTICAS[id], azar: azarFijo(i), ahora: () => HOY });
    while (!p.terminada) { const e = p.siguiente(); if (id === "unisonos-coro") assert.ok(e.unisono, e.id); else conUno += e.tipo === "correcto" && !!e.unisono; p.responder(e.tipo); }
  }
  assert.ok(conUno >= 5, String(conUno));
});

test("en las prácticas de enlaces, la mitad está bien con una regla y un tercio con dos, y ninguno se repite", () => {
  let correctos = 0, conExcepcion = 0, total = 0;
  for (const textura of Object.keys(TEXTURAS)) for (const conceptos of [["seguidas"], ["directas"], ["seguidas", "directas"]]) for (let i = 1; i <= 15; i++) {
    const p = crearPractica({ conceptos, textura, total: 20, repasos: conceptos[0] === "directas" ? ["seguidas"] : [], azar: azarFijo(i * 7), ahora: () => HOY });
    while (!p.terminada) {
      const e = p.siguiente();
      assert.equal(e.textura, textura); correctos += e.tipo === "correcto"; conExcepcion += e.tipo === "correcto" && !!e.admitida; total++;
      p.responder(e.tipo);
    }
    assert.equal(new Set(p.respuestas.map((r) => r.id)).size, 20);
    const vistos = p.respuestas.map((r) => conceptoDe(r.tipo));
    assert.equal(vistos.filter((c) => c !== "correcto" && !conceptos.includes(c)).length, conceptos[0] === "directas" ? 1 : 0);
  }
  assert.ok(correctos / total > 0.38 && correctos / total < 0.5, String(correctos / total));
  assert.ok(conExcepcion / correctos > 0.35 && conExcepcion / correctos < 0.6, String(conExcepcion / correctos));
});

// Las XS, contadas de otra manera: en semitonos y sobre la escala, sin mirar lo que dice el generador.
function contarXS({ tono, acordes: [a, b] }) {
  const f = [], pc = (n) => n.midi % 12, mueve = (v) => b[v].midi - a[v].midi, raiz = tono.grados[0].clase, sensible = (raiz + 11) % 12, septima = (raiz + 5) % 12, quinta = (raiz + 7) % 12;
  const dominante = (x) => { const c = x.map(pc); return c.includes(sensible) && c.includes(quinta) && c.every((y) => [sensible, quinta, septima, (raiz + 2) % 12].includes(y)); };
  if ([0, 1, 2].some((v) => mueve(v) && b.some((n) => pc(n) === pc(a[v])))) f.push("comun_perdida");
  if ([0, 1, 2].some((v) => Math.abs(b[v].paso - a[v].paso) >= 3)) f.push("salto");
  if (dominante(a)) for (let v = 0; v < 4; v++) if (mueve(v) && (pc(a[v]) === sensible ? mueve(v) !== 1 && !b.some((n) => n.midi === a[v].midi + 1) : pc(a[v]) === septima && ![-1, -2].includes(mueve(v)))) f.push("sin_resolver");
  if (dominante(b)) for (const t of [sensible, septima]) if (b.filter((n) => pc(n) === t).length > 1) f.push("duplicada");
  return f;
}
test("cada enlace de las XS incumple una regla como mucho, y es la que dice; y no hay quintas ni octavas que mirar", () => {
  const azar = azarFijo(5), casos = [...Object.keys(TIPOS_XS).slice(1).map((tipo) => ({ tipo })), ...Object.keys(REGLAS_XS).map((foco) => ({ tipo: "correcto", foco }))];
  for (const textura of Object.keys(TEXTURAS)) for (const caso of casos) {
    const distintos = new Set();
    for (let i = 0; i < 80; i++) {
      const e = generarEnlaceXS({ ...caso, textura, azar }), otra = reconstruirEnlaceXS(e.id);
      distintos.add(e.id);
      assert.deepEqual(contarXS(e), caso.tipo === "correcto" ? [] : [caso.tipo], e.id);
      assert.deepEqual([otra.tipo, otra.voces], [e.tipo, e.voces], e.id);
      assert.equal(sospechas(e), 0, `${e.id}: nada de lo que miran las XN`);
      for (const { que, acorde, v } of e.tendenciales) if (que === "septima" && acorde === 1) assert.ok(Math.abs(e.acordes[1][v].midi - e.acordes[0][v].midi) <= 2, `${e.id}: a la disonancia no se llega por salto`);
      if (e.debia && e.tipo !== "sin_resolver") {                 // lo que se propone en su lugar mejora de verdad
        const { v, nota: n } = e.debia, de = e.acordes[0][v], va = e.acordes[1][v];
        assert.ok(Math.abs(n.midi - de.midi) < Math.abs(va.midi - de.midi), e.id);
      }
      const dichos = [explicarEnlaceXS(e), ...(e.tipo === "correcto" ? Object.keys(TIPOS_XS).slice(1).map((t) => descartarEnlaceXS(enfocar(e, t), t)) : [])];
      for (const dice of dichos) assert.ok(!/undefined|NaN|null/.test(dice) && dice.length <= 130, dice);
    }
    assert.ok(distintos.size >= 14, `${textura} ${JSON.stringify(caso)}: ${distintos.size}`);
  }
});
test("la sensible que no sube está bien si otra voz da la tónica en su sitio, y en otra octava no", () => {
  const e = reconstruirEnlaceXS("XS·coro·DoM·74-71-67-55·72-69-64-57"); assert.equal(e.tipo, "correcto");
  assert.equal(explicarEnlaceXS({ ...e, foco: "tendenciales" }), "La sensible (si) no sube en su voz, pero resuelve indirectamente: el do lo da la soprano.");
  const azar = azarFijo(9); let indirectas = 0, otraOctava = 0;
  for (let i = 0; i < 300; i++) {
    indirectas += generarEnlaceXS({ tipo: "correcto", foco: "tendenciales", azar }).indirectas.length;
    const { tono, acordes: [a, b], que, voces: [v] } = generarEnlaceXS({ tipo: "sin_resolver", azar });
    if (que !== "sensible") continue;
    assert.ok(b.every((n) => n.midi !== a[v].midi + 1), "con la tónica en su sitio no se da por error"); otraOctava += b.some((n) => n.midi % 12 === tono.grados[0].clase);
  }
  assert.ok(indirectas >= 10 && otraOctava >= 5, `${indirectas} ${otraOctava}`);
});
test("las preguntas de las notas comunes y de los movimientos solo tienen una respuesta posible", () => {
  const clase = (n) => n.midi % 12, ARRIBA = [0, 1, 2], azar = azarFijo(77);
  for (let i = 0; i < 150; i++) for (const [tipo, foco] of [["correcto", "comunes"], ["comun_perdida", null], ["correcto", "cercanas"], ["salto", null]]) {
    const e = generarEnlaceXS({ tipo, foco, azar }), [a, b] = e.acordes, comunes = [...new Set(a.map(clase))].filter((c) => b.some((n) => clase(n) === c));
    const todas = comunes.every((c) => ARRIBA.some((v) => clase(a[v]) === c && a[v].midi === b[v].midi)), lejos = ARRIBA.filter((v) => Math.abs(a[v].paso - b[v].paso) > 2);
    if (foco === "comunes") assert.ok(comunes.length && todas, e.id);
    if (tipo === "comun_perdida") { assert.ok(!todas, e.id); assert.ok(clase(a[e.voces[0]]) !== clase(a[3]) || clase(b[3]) !== clase(a[3]), `${e.id}: si el bajo la guarda, aunque sea en otra octava, no está perdida`); }
    // Lo que se propone es el acorde entero, bien escrito, y es el mismo al volver a la pregunta.
    if (e.debia) { const c = e.debia.acorde, x = analizarXS(e.tono, a, c), midis = (n) => n.map((m) => m.midi); assert.deepEqual([x.errores, x.dudoso, c[e.debia.v].midi], [[], false, e.debia.nota.midi], e.id);
      assert.deepEqual([...new Set(c.map(clase))].sort(), [...new Set(b.map(clase))].sort()); assert.deepEqual(midis(reconstruirEnlaceXS(e.id, e.debia.nota.midi).debia.acorde), midis(c)); }
    assert.equal(lejos.length, tipo === "salto" ? 1 : 0, e.id);
    // ¿Alguna voz se podría mover menos? Si está bien, ninguna: todas van ya a la nota del acorde que les queda más cerca. Si no, al menos la que salta.
    if (foco === "cercanas" || tipo === "salto") for (const v of foco ? ARRIBA : e.voces) { const cerca = Math.min(...[-3, -2, -1, 0, 1, 2, 3].filter((d) => b.some((n) => (n.paso - a[v].paso - d + 70) % 7 === 0)).map(Math.abs)); assert.equal(Math.abs(b[v].paso - a[v].paso) > cerca, tipo === "salto", `${e.id} ${v}`); }
  }
});
test("en las prácticas de las XS se alternan la escritura para coro y la de piano", () => {
  for (const c of ["comunes", "cercanas", "tendenciales"]) for (let i = 1; i <= 8; i++) {
    const p = crearPractica({ conceptos: [c], total: 10, azar: azarFijo(i), ahora: () => HOY }), son = [];
    while (!p.terminada) { son.push(p.siguiente().textura); p.responder("correcto"); }
    assert.ok(son.every((t, k) => !k || t !== son[k - 1]), `${c}: ${son}`);
  }
});
test("los acordes de las XS van cifrados como en clase", () => {
  const de = (id) => reconstruirEnlaceXS(id), cifras = (id) => { const e = de(id); return e.acordes.map((a) => Object.values(cifrar(e.tono, a)).join("|")).join(" "); };
  assert.equal(cifras("XS·coro·SibM·75-65-53-45·74-65-53-46"), "V|65d I|"); assert.equal(cifras("XS·piano·SibM·77-75-69-48·77-74-70-50"), "V|+6 I|6");
  assert.equal(cifras("XS·piano·Solm·74-69-66-48·74-70-67-43"), "V|+4 I|"); assert.equal(cifras("XS·piano·Lam·77-74-69-50·76-71-68-52"), "IV| V|♯");
  assert.equal(cifras("XS·coro·Rem·70-65-62-50·69-64-61-57"), "VI|6 V|♯"); assert.equal(cifras("XS·piano·ReM·78-74-71-50·76-73-67-57"), "VI|6 V|7+");
  const azar = azarFijo(3);
  for (let i = 0; i < 400; i++) {          // la fundamental que dice el cifrado, contada desde el bajo
    const e = generarEnlaceXS({ tipo: "correcto", azar });
    for (const a of e.acordes) {
      const { grado, cifra } = cifrar(e.tono, a), n = ["I", "II", "III", "IV", "V", "VI", "VII"].indexOf(grado), sobre = { "": 0, "♯": 0, "7+": 0, 6: 2, "65d": 2, "+6": 4, 64: 4, "+4": 6 }[cifra];
      assert.equal((a[3].paso - e.tono.grados[n].letra) % 7, sobre, `${e.id} ${grado}|${cifra}`);
    }
  }
});
test("cada grupo acaba en un monstruo que mezcla todas sus reglas", () => {
  assert.deepEqual(Object.values(GRUPOS).map((g) => [g.jefe, g.candados.length]), [["jefe", 6], ["jefe-m", 5], ["jefe-xs", 3], ["jefe-xn", 6]]);
  for (const [f, { jefe }] of Object.entries(GRUPOS)) { assert.deepEqual([...PRACTICAS[jefe].conceptos].sort(), TODOS.filter((c) => grupoDeRegla(c) === f).sort()); assert.equal(PRACTICAS[jefe].total, 15); }
  const p = crearPractica({ ...PRACTICAS["jefe-xn"], azar: azarFijo(4), ahora: () => HOY });
  while (!p.terminada) p.responder(p.siguiente().tipo);
  assert.equal(new Set(p.respuestas.map((r) => r.id.split("·")[1])).size, 2, "de piano y de coro");
});
// Las M, contadas de otra manera: solo con semitonos y la distancia a la tónica.
function contarM({ tono, compases, notas }) {
  const f = [], raiz = tono.grados[0].clase, m = notas.map((n) => n.midi), g = m.map((x) => (x - raiz + 120) % 12), d = m.slice(1).map((x, i) => x - m[i]), n = m.length, menor = tono.modo === "m";
  if (![0, menor ? 3 : 4].includes(g[n - 1])) f.push("final");
  const grave = Math.min(...m), honda = m.filter((x) => x === grave).length === 1 && m[0] - grave > 2 && m[n - 1] - grave > 2;       // por abajo también hay punto culminante
  if (m.filter((x) => x === Math.max(...m)).length > 1 && !honda) f.push("cima");
  const deV = compases.slice(0, -2).join("").length, hasta = n - 1;
  if (menor && g.slice(deV, hasta).includes(10)) f.push("sin_alterar");
  if (menor && g.some((x, i) => x === 8 && d[i] === 3)) f.push("segunda_aumentada");
  if (d.some((x) => Math.abs(x) > 12)) f.push("más de una octava");
  const enElBajo = notas.every((n) => n.midi < 62);          // en el bajo, el último salto es el de la dominante a la tónica
  if (d.some((x, i) => Math.abs(x) > 4 && !(enElBajo && i === d.length - 1) && !(d[i + 1] * x < 0 && Math.abs(d[i + 1]) <= 2))) f.push("sin_compensar");
  // Con una nota por medio, resuelve: el tritono y la sensible, por semitono; las demás séptimas, volviendo un grado.
  const luego = (m, i, j) => { const h = m[j + 2] - m[j], fue = m[j] - m[i]; return g[j] === 11 ? h === 1 : Math.abs(fue) === 6 ? Math.abs(h) === 1 : h * fue < 0 && Math.abs(h) <= 2; };
  const deLibro = (i, j) => !menor && [5, 7, 9, 11].every((x, k) => g[i + k] === x) && j - i === 3 && d[j] === -2 && !g.slice(j).includes(0);      // fa, sol, la, si, la, y sin do
  for (let i = 0; i < n - 1;) { let j = i + 1; while (j < n - 1 && d[j] * d[i] > 0) j++; if (j - i > 1 && [6, 10, 11].includes(Math.abs(m[j] - m[i])) && (deLibro(i, j) || !(Math.abs(d[j]) <= 2 || luego(m, i, j)))) f.push("extremos"); i = j; }
  return f;
}
for (const modo of ["M", "m"]) test(`cada melodía incumple una regla como mucho, y es la que dice (modo ${modo})`, () => {
  const azar = azarFijo(11), casos = [{ tipo: "final" }, { tipo: "correcto", foco: "reposo" }, ...Object.keys(TIPOS_M).slice(1).map((tipo) => ({ tipo })), ...Object.keys(REGLAS_M).map((foco) => ({ tipo: "correcto", foco }))];
  for (const caso of casos) {
    const distintas = new Set(), veces = modo === "m" ? 15 : 60;
    for (let i = 0; i < veces; i++) {
      const e = generarMelodia({ ...caso, modo, azar });
      if (!e) { assert.ok(modo === "m" && !["sin_alterar", "segunda_aumentada"].includes(caso.tipo) && caso.foco !== "menor", JSON.stringify(caso)); continue; }       // de alguna hay muy pocas en menor: sale una en mayor
      distintas.add(e.id);
      assert.deepEqual(contarM(e), caso.tipo === "correcto" ? [] : [caso.tipo], e.id);
      assert.match(e.id, /^M·[A-Za-z]{3,5}·[124]{1,4}(-[124]{1,4}){1,3}·[0-9]{2}(-[0-9]{2}){5,11}$/);
      const otra = reconstruirMelodia(e.id); assert.deepEqual([otra.tipo, otra.marcadas], [e.tipo, e.marcadas]);
      assert.ok(e.compases.every((c) => [...c].reduce((a, x) => a + Number(x), 0) === 4)); assert.equal(e.compases.join("").length, e.notas.length);
      const dichos = [explicarMelodia(e), ...(e.tipo === "correcto" ? Object.keys(TIPOS_M).slice(1).map((t) => descartarMelodia(enfocarMelodia(e, t), t)) : [])];
      for (const dice of dichos) assert.ok(!/undefined|NaN|null/.test(dice) && dice.length <= 135, dice);
    }
    if (modo === "M") assert.ok(distintas.size >= (caso.tipo === "segunda_aumentada" ? 20 : 40), `${JSON.stringify(caso)}: ${distintas.size}`);
  }
});
test("los acordes y los enlaces llevan la armadura en los dos pentagramas, y cada nota se lee como suena", () => {
  const VALE = { "\ue262": 1, "\ue260": -1, "\ue261": 0 }, azar = azarFijo(8);
  const leer = (dibujo, tono, acordes) => {
    const signos = [...dibujo.matchAll(/class="musica" x="([\d.]+)" y="([\d.]+)">([\ue260-\ue262])/g)].map((m) => ({ x: +m[1], y: +m[2], vale: VALE[m[3]] }));
    const { suyas, pasos } = armadura(tono), clave = signos.splice(0, pasos.length * 2);
    assert.deepEqual(clave.map((s) => [s.y, s.vale]), [23, 25].flatMap((abajo, i) => pasos.map((p) => [[105, 245][i] - (p - abajo) * 5, suyas[p % 7]])));
    const sueltas = acordes.flatMap(({ notas, dos }) => [...new Set(notas.map((n, v) => (v < dos ? 105 - (n.paso - 23) * 5 : 245 - (n.paso - 11) * 5) + "/" + n.alteracion + "/" + (suyas[n.paso % 7] ?? 0)))]).filter((t) => t.split("/")[1] !== t.split("/")[2]).map((t) => t.split("/").slice(0, 2).join());
    assert.deepEqual(signos.map((s) => `${s.y},${s.vale}`).sort(), sueltas.sort());
    return sueltas.length;
  };
  for (const lista of Object.values(banco())) for (let i = 0; i < lista.length; i += Math.ceil(lista.length / 60)) assert.equal(leer(dibujar(lista[i]), lista[i].triada, [{ notas: lista[i].notas, dos: 2 }]), 0, "todo está en la armadura");
  let sueltas = 0;
  for (let i = 0; i < 120; i++) {
    const textura = i % 2 ? "coro" : "piano", e = generarEnlace({ tipo: Object.keys(TIPOS_XN)[i % 5], textura, azar });
    sueltas += leer(dibujarEnlace(e), e.tono, e.acordes.map((notas) => ({ notas, dos: textura === "coro" ? 2 : 3 })));
  }
  assert.ok(sueltas > 0);
});
test("la disonancia también se resuelve con otra nota por medio", () => {
  const e = reconstruirMelodia("M·SolM·22-1111-4·67-72-71-69-66-69-67");          // la captura de Diego: do, si, la, fa♯, la, sol
  assert.equal(e.tipo, "correcto");
  assert.deepEqual(e.resueltos, [[1, 4, 6]]);
  assert.equal(explicarMelodia({ ...e, foco: "extremas" }), "De do a fa♯ hay una quinta disminuida, pero se resuelve: el fa♯ acaba subiendo a sol, después del la.");
});
test("un tritono no resuelto de inmediato no se da por error: puede ser la dominante, que resuelve después", () => {
  assert.equal(reconstruirMelodia("M·SolM·1111-1111-4·71-72-71-69-66-69-74-72-71").tipo, "correcto");      // otra captura de Diego: do–fa♯, y luego la, re, do, si
  const azar = azarFijo(12);
  for (let i = 0; i < 60; i++) { const { notas, marcadas: [a, b] } = generarMelodia({ tipo: "extremos", azar }); if (notas[b].midi - notas[a].midi === 6) assert.deepEqual(notas.slice(a, b + 2).map((x) => x.g), [3, 4, 5, 6, 5]); else assert.ok([10, 11].includes(notas[b].midi - notas[a].midi)); }
  const libro = reconstruirMelodia("M·DoM·1111-22-4·65-67-69-71-69-65-64");          // el de Martínez-Oña: fa, sol, la, si, la
  assert.equal(libro.tipo, "extremos"); assert.equal(explicarMelodia(libro), "De fa a si hay una cuarta aumentada, y no se resuelve: el si baja a la y debería subir a do.");
  assert.equal(reconstruirMelodia("M·DoM·1111-1111-4·65-67-69-71-72-71-69-65-64").tipo, "correcto", "si sube al do, resuelve");
});
test("la solución dice adónde debía ir la disonancia, y yendo allí ya no hay error", () => {
  const azar = azarFijo(9);
  for (let i = 0; i < 40; i++) {
    const e = (!(i % 4) && generarMelodia({ tipo: "extremos", modo: "m", azar })) || generarMelodia({ tipo: "extremos", azar }), r = resolucion(e), j = e.marcadas[1], d = [r.midi - e.notas[j].midi, e.notas[j].midi - e.notas[e.marcadas[0]].midi];
    assert.ok(Math.abs(r.paso - e.notas[j].paso) === 1 && [1, 2].includes(Math.abs(d[0])), e.id);
    const cierra = Math.abs(d[0] + d[1]) % 12;                      // la distancia al primer extremo, ya resuelta: nunca séptima ni tritono
    assert.ok(![6, 10, 11].includes(cierra), `${e.id}: ${cierra}`);
    if (e.notas[j].g === 6) assert.equal(r.g, 0, "la sensible sube a la tónica");
    assert.ok(explicarMelodia(e).endsWith(`a ${r.sinOctava}.`));
  }
});
test("cada melodía lleva su armadura, y delante de las notas solo lo que no está en ella", () => {
  const cuantas = { DoM: 0, SolM: 1, ReM: 2, FaM: 1, SibM: 2, Lam: 0, Mim: 1, Rem: 1, Solm: 2 }, azar = azarFijo(6);
  for (let i = 0; i < 200; i++) {
    const e = generarMelodia({ tipo: i % 2 ? "correcto" : "segunda_aumentada", foco: "menor", modo: "m", azar }), { suyas, pasos } = armadura(e.tono), escritos = accidentales(e);
    assert.equal(pasos.length, cuantas[e.tono.id]);
    assert.ok(e.compases.every((c) => [...c].every((d, k) => !k || d <= c[k - 1])), `${e.id}: lo largo, en el tiempo fuerte`);
    let k = 0;                                     // se lee como lo leería cualquiera, y tienen que salir las mismas notas
    for (const c of e.compases) { const van = { }; for (const _ of c) { const n = e.notas[k], s = escritos[k++]; if (s) van[n.paso] = { "\ue262": 1, "\ue260": -1, "\ue261": 0 }[s]; assert.equal(van[n.paso] ?? suyas[n.paso % 7] ?? 0, n.alteracion, e.id); } }
  }
  for (const id of ["M·SolM·22-1111-4·67-69-71-72-67-66-67", "M·ReM·1111-1111-4·66-71-69-74-76-78-76-73-74"]) assert.ok(accidentales(reconstruirMelodia(id)).every((s) => s === null), "en mayor no hace falta ninguna");
});
test("en las prácticas de la melodía no se repite ninguna, y en la mezclada salen las cinco reglas", () => {
  for (const conceptos of [...GRUPOS.M.candados.map((c) => [c]), GRUPOS.M.candados]) for (let i = 1; i <= 3; i++) {
    const p = crearPractica({ conceptos, total: conceptos.length > 1 ? 20 : 15, azar: azarFijo(i * 17), ahora: () => HOY });
    while (!p.terminada) p.responder(p.siguiente().tipo);
    assert.equal(new Set(p.respuestas.map((r) => r.id)).size, p.total);
    assert.deepEqual([...new Set(p.respuestas.map((r) => conceptoDe(r.tipo)))].filter((c) => c !== "correcto").sort(), [...conceptos].sort());
  }
});
test("el final se pregunta igual en todas partes: en su candado, en los repasos y en el monstruo", () => {
  assert.ok(!Object.values(TIPOS_M).some((x) => /conclu/.test(x.respuesta ?? "")), "en las demás preguntas no se habla de él");
  for (const mas of [{ conceptos: ["reposo"], total: 15 }, { conceptos: ["saltos"], total: 15, repasos: ["reposo"] }, PRACTICAS["jefe-m"]]) for (let i = 1; i <= 10; i++) {
    const p = crearPractica({ ...mas, azar: azarFijo(i * 19), ahora: () => HOY }); let suyas = 0;
    while (!p.terminada) { const a = p.siguiente(); if (a.familia === "MF") { suyas++; assert.ok(a.tipo in TIPOS_MF); } else { assert.ok(a.tipo in TIPOS_M, a.tipo); assert.ok([0, 2].includes(a.notas.at(-1).g), a.id); } p.responder(a.tipo); }
    assert.ok(suyas > 0);
  }
});
test("el final: la tónica concluye, su tercera algo menos y las demás notas no; en su práctica salen los tres, y no se repiten", () => {
  for (const [, id] of REPERTORIO) {
    const e = delFinal(reconstruirMelodia(id)), g = (e.notas.at(-1).midi - e.tono.grados[0].clase + 120) % 12;
    assert.equal(e.tipo, g === 0 ? "fin_tonica" : g === (e.tono.modo === "m" ? 3 : 4) ? "fin_tercera" : "fin_otra", id);
    const dice = explicarMelodia(e); assert.ok(!/undefined|NaN|null/.test(dice) && dice.length <= 135, dice); assert.equal(/no concluye/.test(dice), e.tipo === "fin_otra");
  }
  for (let i = 1; i <= 20; i++) {
    const p = crearPractica({ conceptos: ["reposo"], total: 15, azar: azarFijo(i * 7), ahora: () => HOY }), veces = {};
    while (!p.terminada) { const a = p.siguiente(); veces[a.tipo] = (veces[a.tipo] ?? 0) + 1; assert.equal(a.familia, "MF"); assert.ok(p.responder(a.tipo).bien); }
    assert.deepEqual(Object.keys(veces).sort(), Object.keys(TIPOS_MF).sort()); assert.ok(Object.values(veces).every((n) => n > 1 && n < 10), JSON.stringify(veces));
    assert.equal(new Set(p.respuestas.map((r) => r.id)).size, 15);
  }
});
test("la nota más grave no es el punto culminante si está pegada al principio o al final", () => {
  const e = reconstruirMelodia("M·SolM·22-211-211-4·74-72-74-72-71-72-74-66-67");          // el fa♯ va al sol final
  assert.equal(e.cima, undefined); assert.ok(!REPERTORIO.some(([, id]) => id === e.id));
  assert.equal(reconstruirMelodia("M·Mim·211-211-4·71-69-67-66-64-66-67").cima, 4);
});
test("el repertorio: cien melodías distintas, veinte por regla, cada una con el error de la suya y los valores largos en el tiempo fuerte", () => {
  assert.equal(new Set(REPERTORIO.map(([, id]) => id)).size, 100);
  for (const [regla, id] of REPERTORIO) {
    const e = reconstruirMelodia(id); assert.equal(e.id, id);
    assert.ok(e.tipo === "correcto" || (e.tipo === "final" ? "reposo" : conceptoDe(e.tipo)) === regla, id); assert.deepEqual(contarM(e), e.tipo === "correcto" ? [] : [e.tipo], id);
    assert.ok(e.compases.every((c) => ["1111", "211", "22", "4"].includes(c)), id);
  }
  for (const regla of GRUPOS.M.candados) assert.equal(REPERTORIO.filter(([r]) => r === regla).length, 20);
  const suyas = new Set(REPERTORIO.map(([, id]) => id)), p = crearPractica({ conceptos: GRUPOS.M.candados, total: 20, azar: azarFijo(4) });
  while (!p.terminada) p.responder(p.siguiente().tipo);
  assert.ok(p.respuestas.every((r) => suyas.has(r.id)), "los cuestionarios no usan otras");
});
test("al escuchar una melodía suenan las cuatro voces, las mismas que se ven, y todas acaban a la vez", () => {
  for (const [, id] of REPERTORIO) {
    const e = reconstruirMelodia(id), { voz, acordes, figuras } = ARMONIZADAS[id], n = e.notas.length;
    for (const a of [e, delFinal(e)]) {
      const golpes = golpesDe(a), melodia = golpes.slice(0, n), otras = golpes.slice(n), final = (l) => l.at(-1)[1] + (l.at(-1)[2] - 0.5) / 0.9;
      assert.deepEqual(melodia.map(([m]) => m), e.notas.map((x) => [x.midi]), id);
      assert.deepEqual(otras.map(([m]) => m), acordes.map((x) => x.filter((_, v) => v !== voz)), id); assert.ok(otras.every(([m]) => m.length === 3), id);
      assert.equal(otras.length, figuras.replaceAll("-", "").length, id); assert.ok(Math.abs(final(melodia) - final(otras)) < 1e-9, id);
      for (const [, cuando] of otras) assert.ok(melodia.some(([, c]) => c === cuando), `${id}: cada acorde entra con una nota de la melodía`);
    }
  }
});
test("en las prácticas de las XS no se repite ningún enlace, y en la mezclada salen las tres reglas", () => {
  for (const conceptos of [...Object.keys(REGLAS_XS).map((c) => [c]), Object.keys(REGLAS_XS)]) for (let i = 1; i <= 10; i++) {
    const p = crearPractica({ conceptos, total: conceptos.length > 1 ? 20 : 15, azar: azarFijo(i * 13), ahora: () => HOY });
    while (!p.terminada) p.responder(p.siguiente().tipo);
    assert.equal(new Set(p.respuestas.map((r) => r.id)).size, p.total);
    assert.deepEqual([...new Set(p.respuestas.map((r) => conceptoDe(r.tipo)))].filter((c) => c !== "correcto").sort(), [...conceptos].sort());
  }
  const mal = { tipo: "correcto", marcada: "correcto", senaladas: false, cuando: HOY };          // estaba bien, pero no encontró las tendenciales
  assert.equal(crearMemoria([mal]).toca("tendenciales", HOY), true); assert.equal(dominio(Array(5).fill(mal), "tendenciales").nota, 0);
});

test("señalar mal las voces es un fallo de esa regla, y no de otra", () => {
  const mal = { tipo: "quinta_directa", marcada: "quinta_directa", senaladas: false, cuando: HOY }, m = crearMemoria([mal]);
  assert.equal(m.toca("directas", HOY), true); assert.equal(m.toca("seguidas", HOY), false);
  assert.equal(dominio(Array(5).fill(mal), "directas").nota, 0);
  assert.deepEqual(TODOS.filter((c) => CONCEPTOS[c].familia === "XN"), ["cruce_melodico", "unisonos", "seguidas", "directas"]);
});

test("lo que se domina vuelve cada vez más tarde, y lo que se falla vuelve ya", () => {
  const m = crearMemoria();
  assert.equal(m.toca("cruce", HOY), false, "lo que no se ha empezado no toca");
  let cuando = HOY;
  for (let nivel = 1; nivel < DESCANSO.length; nivel++) {
    for (const r of contestar("cruce", "cruce", cuando, nivel === 1 ? 3 : 2)) m.apuntar(r);
    const fin = cuando + (nivel === 1 ? 2000 : 1000), vuelve = fin + DESCANSO[nivel] * DIA;
    assert.equal(m.toca("cruce", vuelve - 1), false); assert.equal(m.toca("cruce", vuelve), true);
    for (const r of contestar("cruce", "cruce", fin + 1000, 9)) m.apuntar(r);       // acertar antes de tiempo no adelanta nada
    assert.equal(m.reglas.cruce.vence, vuelve);
    cuando = vuelve;
  }
  m.apuntar({ tipo: "correcto", marcada: "cruce", cuando });                          // ver un cruce donde no lo hay
  assert.equal(m.toca("cruce", cuando), true);
  assert.deepEqual(m.reglas.distancia, crearMemoria().reglas.distancia);
});

test("en el semáforo pesa más lo reciente", () => {
  const nota = (...veces) => dominio(veces.flatMap(([bien, n]) => contestar("cruce", bien ? "cruce" : "correcto", 0, n)), "cruce").nota;
  assert.equal(nota([1, 4]), null, "con cuatro respuestas no se dice nada");
  assert.deepEqual([nota([1, 5]), nota([0, 5]), nota([0, 10], [1, 10]), nota([1, 10], [0, 10])], [10, 0, 7.4, 2.6]);
  assert.equal(nota([1, 40], [0, 1]), 9, "un despiste no quita el verde a quien lo domina");
  assert.deepEqual([null, 10, 9, 8.9, 6, 5.9, 0].map(luzDe), ["gris", "verde", "verde", "ambar", "ambar", "rojo", "rojo"]);
  assert.equal(dominio([...contestar("correcto", "cruce", 0), ...contestar("correcto", "correcto", 0, 5)], "cruce").respuestas, 1, "ver un cruce donde no lo hay cuenta; acertar que está bien, no");
});

// En el ejemplo, que usa las mismas pantallas con un registro de mentira.
test("cada uno de los 14 aciertos le quita algún signo al monstruo, hasta dejar el pentagrama vacío; un fallo se los devuelve", () => {
  const caen = (svg, que) => (svg.match(new RegExp(`class="p ${que}"`, "g")) ?? []).length;
  for (const f of Object.keys(GRUPOS)) {
    for (let vida = 13; vida >= 0; vida--) assert.ok(caen(monstruo("herido", f, true, { vida, antes: vida + 1 }), "cae") > 0, `${f}, ${vida}`);
    assert.ok(caen(monstruo("rie", f, true, { vida: 10, antes: 9 }), "vuelve") > 0, f);
    assert.equal(caen(monstruo("", f, true), "(?:fuera|cae)"), 0); assert.equal((monstruo("vencido", f, true).match(/class="p"/g) ?? []).length, 0, f);
  }
});
test("en cada práctica solo salen las respuestas que pueden ser la buena: la suya y lo que se repasa; en el monstruo, todas", () => {
  assert.deepEqual(respuestasDe("M", ["saltos"]), ["correcto", "sin_compensar"]);
  assert.deepEqual(respuestasDe("M", ["saltos", "culminante", "reposo"]), ["correcto", "cima", "sin_compensar"]);
  assert.deepEqual(respuestasDe("Y", ["cruce", "unisono"]), ["correcto", "cruce", "unisono"]);
  for (const [id, p] of Object.entries(PRACTICAS)) {
    const repasos = p.conceptos.length > 1 || CONCEPTOS[p.conceptos[0]].aparte ? [] : TODOS.filter((c) => c !== p.conceptos[0] && CONCEPTOS[c].familia === CONCEPTOS[p.conceptos[0]].familia && cabeEn(c, p.textura)).slice(0, 2);
    const motor = crearPractica({ ...p, repasos }), familias = new Set();
    for (let i = 0; i < p.total; i++) {
      const a = motor.siguiente(), l = respuestasDe(a.familia ?? "Y", [...p.conceptos, ...repasos]); familias.add(a.familia ?? "Y");
      assert.ok(l.includes(a.tipo), `${id}: ${a.tipo}`); assert.ok(l.length >= 2 && l.length <= (p.conceptos.length > 1 ? 8 : 6), `${id}: ${l}`);
      if (p.conceptos.length > 1) assert.deepEqual(l, Object.keys(DE_FAMILIA[a.familia ?? "Y"]), id);
      motor.responder(a.tipo);
    }
  }
});
test("la pista: las reglas que pueden salir en el cuestionario, las mismas en cada pregunta; con el monstruo, solo tras fallar", async () => {
  const pedir = createRequire(import.meta.url);
  let pw; try { pw = pedir("playwright"); } catch { pw = pedir(execSync("npm root -g").toString().trim() + "/playwright"); }
  const sitio = await servir({}), navegador = await pw[process.env.NAVEGADOR ?? "chromium"].launch();
  try {
    const p = await navegador.newPage({ viewport: { width: 390, height: 800 } }), fallos = [], U = `${sitio.origen}/reglas/ejemplo/`;
    p.setDefaultTimeout(15000); p.on("pageerror", (e) => fallos.push(e.message));
    const titulos = () => p.locator(".pista summary").allTextContents(), abiertas = () => p.locator(".pista details[open] summary").allTextContents(), una = async (r) => { await p.click(`[data-respuesta="${r}"]`); if (await p.locator("[data-falta]").count()) await p.locator("[data-falta]").first().click(); else if (await p.locator(".senalar").count()) { for (const v of [0, 3]) await p.click(`.voces [data-tocar="${v}"]`); await p.click("[data-comprobar]"); } };
    await p.goto(U); assert.equal(await p.locator("#ver-reglas").count(), 1); assert.equal(await p.locator("#ver-pista").count(), 0);
    await p.click("#mitad"); await p.goto(`${U}#unisono`); await p.click('[data-empezar="unisono"]'); assert.equal(await p.locator("#ver-reglas").count(), 0);
    for (let i = 0; i < 5; i++) {
      assert.equal(await p.locator(".pista").count(), 0, "en cada pregunta empieza cerrada");
      await p.click("#ver-pista"); assert.deepEqual(await titulos(), ["Unísono", "Acorde incompleto", "Nota alienígena"]); assert.deepEqual(await abiertas(), ["Unísono"]); assert.equal(await p.locator(".pista h4").textContent(), "En episodios anteriores…");
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (i % 2) { await p.click("#ver-pista"); assert.equal(await p.locator(".pista").count(), 0); }
      await una("unisono"); assert.equal(await p.locator(".globo .pista").count(), i % 2 ? 0 : 1); await p.click("[data-seguir]");
    }
    // Las palabras que se pulsan: una explicación cada vez, y el mismo toque la quita.
    await p.goto(`${U}#cruce`); await p.click("[data-empezar]"); await p.click("#ver-pista");
    const dice = () => p.locator(".pista .significa").allTextContents(), pulsar = (cual) => p.click(`.pista [data-palabra="${cual}"]`);
    await pulsar("equilibrado"); assert.match((await dice()).join("|"), /^Equilibrado:[^|]+$/); await pulsar("empastado"); assert.match((await dice()).join("|"), /^Empastado:[^|]+$/);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await pulsar("empastado"); assert.deepEqual(await dice(), []);
    await p.goto(U); await p.click("#seis"); await p.goto(`${U}#jefe`); await p.click('[data-empezar="jefe"]');
    for (let i = 0, malas = 0; malas < 2 && i < 30; i++) {
      assert.equal(await p.locator("#ver-pista").isVisible(), false); await una("unisono");
      const mal = await p.locator(".globo.mal").count() > 0; assert.equal(await p.locator("#ver-pista").isVisible(), mal);
      if (mal) { malas++; await p.click("#ver-pista"); assert.equal((await titulos()).length, 6); assert.equal(await p.locator(".pista h4").count(), 0); assert.equal((await abiertas()).length, 1); }
      await p.click("[data-seguir]");
    }
    assert.deepEqual(fallos, []);
  } finally { await navegador.close(); sitio.cerrar(); }
});
test("el recorrido entero, en ordenador y en móvil: entrar, practicar, repasar y vencer al monstruo", async () => {
  const pedir = createRequire(import.meta.url);
  let pw; try { pw = pedir("playwright"); } catch { pw = pedir(execSync("npm root -g").toString().trim() + "/playwright"); }
  const sitio = await servir({}), navegador = await pw[process.env.NAVEGADOR ?? "chromium"].launch();
  try {
    await Promise.all([{ width: 1200, height: 800 }, { width: 360, height: 700 }].map(async (viewport) => {
      const p = await navegador.newPage({ viewport }), fallos = [];
      p.setDefaultTimeout(15000);
      p.on("pageerror", (e) => fallos.push(e.message));
      const cabe = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale por el lado");
      await p.route("**/reglas/practica.js", async (r) => { const d = await r.fetch(); await r.fulfill({ response: d, body: (await d.text()).replace("return actual;", "return (globalThis.chuleta = actual);") }); });
      // Un enlace o un QR lleva directo a su cuestionario, y desde ahí se entra.
      await p.goto(`${sitio.origen}/reglas/ejemplo/#unisono`);
      assert.equal(await p.locator("#pagina h2").textContent(), "Cazafantasmas · Unísonos");
      assert.deepEqual([await p.locator(".contestado b").textContent(), await p.locator(".camino i").count(), await p.locator(".camino .fallo").count(), await p.locator(".camino .meta small").textContent()], ["Contiene un unísono", 10, 1, "9 de 10"]);
      assert.equal(await p.locator(".regla-va p").first().isVisible(), false); await cabe();
      await p.click("#barra form button"); await p.locator("[name=codigo]").waitFor(); await p.click("#barra form button");
      await p.getByText("Practicas como").waitFor();
      await p.click("#ver-reglas"); await p.click("[data-cerrar]"); await cabe();

      // Se contesta bien leyendo el acorde que se guarda: aquí basta con probar todas las respuestas.
      // `total`: cuántas preguntas son, si se sabe; si no, hasta que la página diga basta.
      // `suyas`: las respuestas que tienen que salir en todas sus preguntas, y ninguna más.
      const vuelta = async (total, elegir, suyas) => {
        const ripios = [];
        let senaladas = 0;
        for (let i = 0; !(await p.locator(".final").count()); i++) {
          suyas ??= (await p.locator("[data-respuesta]").evaluateAll((l) => l.map((b) => b.dataset.respuesta))).slice(1);       // en el repaso, las de hoy
          const enlace = suyas.includes("quinta_directa");
          const textos = await p.locator("[data-respuesta] > span").allTextContents();
          assert.ok(SIN_ERROR.includes(enlace ? textos[0].replaceAll("enlace", "acorde") : textos[0]), `${enlace}: ${textos}`); ripios.push(textos[0]);
          assert.deepEqual(textos.slice(1), suyas.map((t) => (TIPOS[t] ?? TIPOS_XN[t]).respuesta), "solo las que pueden salir, y las mismas en cada pregunta");
          assert.equal(await p.locator("#barra").isVisible(), false, "la barra no estorba mientras se practica");
          await p.locator(`[data-respuesta="${elegir(i, await p.evaluate(() => chuleta.tipo))}"]`).click();
          if (await p.locator("[data-falta]").count()) { await cabe(); await p.locator("[data-falta]").first().click(); assert.equal(await p.locator(".globo h3").textContent(), "Falta una, pero no es esa."); await p.click("[data-seguir]"); continue; }
          if (await p.locator(".senalar").count()) {             // ha acertado qué falla: ahora, dónde
            assert.equal(await p.locator("[data-comprobar]").isDisabled(), true);
            if (/alienígena/.test(await p.locator(".senalar h3").textContent())) {       // solo es una
              for (const v of [0, 3]) await p.click(`.voces [data-tocar="${v}"]`);
              assert.deepEqual(await p.locator('.voces [aria-pressed="true"]').allTextContents(), ["Bajo"]); await cabe();
              await p.click("[data-comprobar]"); assert.match(await p.locator(".globo h3").textContent(), /^(Eso es: nota alienígena|Hay una, pero no es esa)\.$/); await p.click("[data-seguir]"); continue;
            }
            for (const v of [0, 3]) await p.locator(`.toque[data-tocar="${v}"]`).first().focus().then(() => p.keyboard.press("Enter"));
            assert.equal(await p.locator('.toque[aria-pressed="true"]').count(), enlace ? 4 : 2); await cabe();
            for (const v of [0, 3, 1, 2]) await p.click(`.voces [data-tocar="${v}"]`);       // y con los botones: se quitan dos y entran otras dos
            assert.deepEqual(await p.locator('.voces [aria-pressed="true"]').allTextContents(), ["Contralto", "Tenor"]);
            await p.click("[data-comprobar]"); senaladas++;
          }
          assert.ok((await p.locator(".globo").textContent()).length > 25);
          const esTesitura = /no debe (subir|bajar) de/.test(await p.locator(".globo").textContent());
          assert.equal(await p.locator(".papel .central").count() > 0, esTesitura, "la escala de la voz, solo si el error es de tesitura");
          await cabe();
          await p.click("[data-seguir]");
        }
        assert.ok(ripios.every((r, i) => r !== ripios[i - 1]), "el ripio cambia en cada pregunta");
        assert.equal(new Set(ripios).size, Math.min(ripios.length, 15), "y no se repite hasta que han salido todos");
        if (total) { assert.equal(ripios.length, total); assert.match(await p.locator("#pagina h2").textContent(), new RegExp(`aciertos de ${total}`)); }
        else { assert.ok(ripios.length >= DESCANSAR); assert.equal(await p.locator("#pagina h2").textContent(), "Descansa y vuelve luego"); }
        return senaladas;
      };
      await p.click('[data-empezar="unisono"]'); await vuelta(null, (i, es) => (i % 2 && es === "unisono" ? "correcto" : "unisono"), ["unisono"]);      // una de cada dos, mal a propósito: que no lo abra por suerte
      await p.click("[data-inicio]");
      assert.doesNotMatch(await p.locator('a[href="#unisono"]').textContent(), /Sin hacer/);
      // Solo se despliega el grupo por el que se va. La melodía está abierta desde el principio, y los dos de enlazar dicen qué les falta.
      assert.equal(await p.locator("details.grupo[open]").count(), 1); assert.equal(await p.locator("details.grupo[open] a.regla").count(), 7);
      assert.deepEqual(await p.locator(".grupo .senal b").allTextContents(), ["Y", "M", "XS", "XN"]);
      assert.deepEqual(await p.locator(".grupo.cerrado small").allTextContents(), ["Se abre al vencer al monstruo del acorde o al de la melodía", "Se abre al vencer a los dos: al monstruo del acorde y al de la melodía"]);
      assert.equal(await p.locator(".parada.por-abrir").count(), 2); await cabe();
      assert.match(await p.locator('a[href="#jefe"]').textContent(), /Puedes ir ya, sin abrir los candados/);
      await p.click('a[href="#jefe"]'); await p.getByText("Si lo vences, se abren los 6 candados que te faltan de su grupo.").waitFor(); await cabe();
      assert.equal(await p.locator('[data-empezar="jefe"]').count(), 1);
      await p.click('a[href="#inicio"] >> nth=-1');

      await p.locator("details.grupo").first().waitFor(); await p.waitForTimeout(100);
      await p.evaluate(() => { location.hash = "directas-coro"; }); await p.locator('[data-empezar="directas-coro"]').waitFor(); await cabe();     // como quien llega por un QR
      await p.click('[data-empezar="directas-coro"]');
      assert.ok(await vuelta(null, (i) => (i % 2 ? "quinta_directa" : "octava_directa"), ["quinta_directa", "octava_directa"]) > 0); await p.click("[data-inicio]");

      await p.click("#mitad");
      assert.deepEqual(await p.locator("details.grupo[open] .barra").evaluateAll((l) => l.map((x) => x.className.split(" ")[1])), ["verde", "verde", "rojo", "ambar", "gris", "gris"]);
      assert.match(await p.locator(".repaso").textContent(), /Acorde incompleto y nota alienígena/);
      await p.click('[data-empezar="repaso"]'); await vuelta(10, () => "correcto"); await p.click("[data-inicio]");

      await p.click("#seis"); await p.click('a[href="#jefe"]'); await p.click('[data-empezar="jefe"]');
      assert.match(await p.locator(".combate").textContent(), /quedan 14 vidas/);
      await vuelta(null, (i) => ERRORES[i % 6], ERRORES);
      assert.match(await p.locator(".final").textContent(), /Le quedaban? \d+ vidas?/);
      await p.click("#vencido"); assert.equal(await p.locator("details.grupo").count(), 3);
      assert.equal(await p.locator("details.grupo[open] summary b").textContent(), "XS"); assert.equal(await p.locator('a[href="#jefe-xs"]').isVisible(), true); await p.getByText("Ya solo te falta vencer al monstruo de la melodía").waitFor(); assert.equal(await p.locator(".parada.hecha").count(), 1);
      assert.equal(await p.locator('a[href="#cruce"]').isVisible(), false); await p.locator("summary").first().click(); assert.equal(await p.locator('a[href="#cruce"]').isVisible(), true); await cabe();
      // Las tendenciales: primero se pulsan en el acorde y luego se dice qué pasa. Un toque de más las da por no encontradas.
      await p.click('a[href="#tendenciales"]'); await p.click('[data-empezar="tendenciales"]');
      for (let i = 0; !(await p.locator(".final").count()); i++) {
        if (await p.locator("[data-respuesta]").count()) { await p.click('[data-respuesta="correcto"]'); await p.click("[data-seguir]"); continue; }       // un repaso sin dominante
        assert.equal(await p.locator(".toque").count(), 8); await cabe();
        if (i % 2) {              // las busca como lo haría un estudiante: por la altura de las notas y el nombre de la tonalidad
          const notas = await p.locator(".toque").evaluateAll((l) => l.map((c) => { const y = Number(c.getAttribute("cy")); return Math.round(y < 150 ? 23 + (105 - y) / 5 : 11 + (245 - y) / 5) % 7; }));
          const tonica = { Do: 0, Re: 1, Mi: 2, Fa: 3, Sol: 4, La: 5, Si: 6 }[(await p.locator(".papel .tonalidad").textContent()).match(/^[a-z]+/i)[0].replace(/^./, (x) => x.toUpperCase())], grado = (n) => (n - tonica + 7) % 7 + 1;
          const cual = [0, 4].find((de) => { const g = notas.slice(de, de + 4).map(grado); return g.includes(5) && g.includes(7) && g.every((x) => [5, 7, 2, 4].includes(x)); });
          const suyas = [0, 1, 2, 3].map((v) => cual + v).filter((n) => [7, 4].includes(grado(notas[n])));
          for (const n of suyas) await p.locator(`.toque[data-tocar="${n}"]`).focus().then(() => p.keyboard.press("Enter"));
          await p.click("[data-comprobar]");
          assert.equal(await p.locator(".papel .fuera[data-voz]").count(), suyas.length, "se quedan señaladas mientras se contesta");
          await p.click('[data-respuesta="sin_resolver"]'); assert.equal(await p.locator(".senalar").count(), 0, "ya las ha señalado"); await cabe();
          await p.click("[data-seguir]"); continue;
        }
        for (const n of [0, 4]) await p.locator(`.toque[data-tocar="${n}"]`).focus().then(() => p.keyboard.press("Enter"));     // nunca son las dos sopranos
        await p.click("[data-comprobar]");
        assert.equal(await p.locator(".globo h3").textContent(), "Las notas tendenciales eran otras."); await cabe();
        await p.click("[data-seguir]");
      }
      await p.getByText("Descansa y vuelve luego").waitFor(); await p.click("[data-inicio]");
      // El de los enlaces, igual que el primero: con sus candados abiertos, a por él; y al vencerlo, el grupo siguiente con el suyo.
      await p.click('a[href="#jefe-xs"]'); await p.getByText("Si lo vences").waitFor(); await p.click("#seis"); await p.click('a[href="#jefe-xs"]'); await p.click('[data-empezar="jefe-xs"]');
      assert.match(await p.locator(".combate").textContent(), /quedan 14 vidas/); await cabe(); await p.click("[data-salir]");
      await p.click("#vencido"); assert.equal(await p.locator("details.grupo[open] summary b").textContent(), "M"); assert.equal(await p.locator("details.grupo[open] a.regla").count(), 6); await cabe();
      await p.click("#seis"); await p.click('a[href="#jefe-m"]'); await p.click('[data-empezar="jefe-m"]');
      for (let i = 0; !(await p.locator(".final").count()); i++) {
        assert.equal(await p.locator(".papel .melodia .otras-voces").count(), 1, "dentro de sus cuatro voces");
        const suyas = await p.locator("[data-respuesta]").evaluateAll((l) => l.map((b) => b.dataset.respuesta)), delFin = suyas[0] === "fin_tonica"; await cabe();
        assert.deepEqual(suyas, Object.keys(delFin ? TIPOS_MF : TIPOS_M)); assert.equal(await p.getByText("¿Cómo de conclusivo es el final de esta soprano?").count(), Number(delFin));
        if (!delFin) assert.match(await p.locator("[data-respuesta] > span").first().textContent(), /fragmento|cada nota/);
        await p.click(`[data-respuesta="${suyas[i % suyas.length]}"]`); assert.ok((await p.locator(".globo p").textContent()).length > 15); await cabe(); await p.click("[data-seguir]");
      }
      assert.match(await p.locator(".final").textContent(), /Le quedaban? \d+ vidas?/); await p.click("[data-inicio]");
      await p.click("#vencido"); assert.equal(await p.locator("details.grupo[open] summary b").textContent(), "XN"); await cabe();
      assert.deepEqual(await p.locator("details.grupo[open] .doble strong").allTextContents(), ["Cruzamiento melódico", "Unísonos al enlazar", "Quintas y octavas seguidas", "Quintas y octavas directas"]);
      assert.equal(await p.locator('a[href^="#directas"]').count(), 0); await p.getByText("Se abren al terminar las demás: te faltan 4 candados").waitFor();
      await p.click("#seis"); await p.click('a[href="#jefe-xn"]'); await p.click('[data-empezar="jefe-xn"]'); await vuelta(null, () => "octava_directa", Object.keys(TIPOS_XN).slice(1));
      assert.match(await p.locator(".final").textContent(), /Le quedaban? \d+ vidas?.*cabeza fresca/); await p.click("[data-inicio]");
      await p.click("#ver"); await p.getByText("Tú, en este ejemplo").waitFor(); await cabe();
      assert.equal(await p.locator("#profesor tbody tr").count(), 19);
      await p.selectOption("#profesor select", "A4"); assert.equal(await p.locator("#profesor tbody tr").count(), 8);
      await p.click("#mitad"); await p.locator(".pestanas").getByText("Sintaxis armónica").click();
      await p.locator(".fichas").waitFor(); assert.equal(await p.locator(".fichas td a").count(), 20); await cabe(); await p.click("[data-temas]"); assert.equal(await p.locator(".fichas td a").count(), 44); await cabe();
      assert.deepEqual(await p.locator('.fichas [aria-label^="Tema 6"] img').evaluateAll((l) => l.map((x) => /candado-(\w+)/.exec(x.src)[1])), ["verde", "gris", "verde", "amarillo"]);
      assert.doesNotMatch(await p.locator(".fichas tbody").allTextContents().then((x) => x.join()), /\d,\d/, "sin notas a la vista");
      assert.deepEqual(fallos, []);
    }));
  } finally { await navegador.close(); sitio.cerrar(); }
});

test("al salir una pregunta nueva, la respuesta que cae donde se ha pulsado «Siguiente» no se ve distinta", async () => {
  const pedir = createRequire(import.meta.url);
  let pw; try { pw = pedir("playwright"); } catch { pw = pedir(execSync("npm root -g").toString().trim() + "/playwright"); }
  const sitio = await servir({}), navegador = await pw[process.env.NAVEGADOR ?? "chromium"].launch();
  try {
    await Promise.all([["cruce", "[data-empezar]", "[data-respuesta]"], ["comunes", "[data-empezar]", "[data-respuesta]"]].flatMap((x) => [375, 1100].map(async (width) => {
      const [id, empezar, respuestas] = x, p = await navegador.newPage({ viewport: { width, height: 1500 } });
      p.setDefaultTimeout(8000);
      const aspectos = () => p.locator(respuestas).evaluateAll((l) => new Set(l.map((b) => { const { borderColor, outlineStyle, backgroundColor, boxShadow } = getComputedStyle(b); return [borderColor, outlineStyle, backgroundColor, boxShadow].join(); })).size);
      await p.goto(`${sitio.origen}/reglas/ejemplo/#${id}`); await p.click(empezar);
      // «Siguiente» ocupa toda la ventana, para pulsarlo donde estaba la última respuesta. Si la pregunta nueva no tiene ahí ninguna, otra vez.
      let encima = 0;
      for (let vez = 0; vez < 8 && !encima; vez++) {
        const { x: izquierda, y: arriba } = await p.locator(respuestas).last().boundingBox();
        for (let i = 0; i < 40 && !(await p.locator("[data-seguir]").count()); i++) await p.locator(`:is(${respuestas}, .voces [data-tocar], [data-falta], [data-comprobar]):not(:disabled)`).nth(i % 4).click({ timeout: 500 }).catch(() => {});
        await p.locator("[data-seguir]").evaluate((b) => { b.style.cssText = "position: fixed; inset: 0; z-index: 99"; });
        await p.mouse.click(izquierda + 30, arriba + 15); await p.locator(respuestas).first().waitFor();
        await p.waitForTimeout(200);                       // lo que tarda el navegador en ver qué hay ahora bajo la flecha
        encima = await p.locator(`:is(${respuestas}):hover`).count();
      }
      assert.equal(encima, 1, `${id} ${width}: hay una bajo la flecha`);
      assert.equal(await aspectos(), 1, `${id} ${width}: todas iguales`);
      const { x: a, y: b } = await p.locator(respuestas).nth(1).boundingBox();
      await p.mouse.move(a + 30, b + 15); await p.mouse.move(a + 40, b + 20);
      for (let i = 0; i < 20 && await aspectos() !== 2; i++) await p.waitForTimeout(50);          // Safari tarda un poco en repintarlo
      assert.equal(await aspectos(), 2, `${id} ${width}: al mover el ratón, se marca la de debajo (${await p.evaluate((r) => `html «${document.documentElement.className}», debajo: ${document.querySelectorAll(`:is(${r}):hover`).length}, desactivadas: ${document.querySelectorAll(`:is(${r}):disabled`).length}`, respuestas)})`);
    })));
  } finally { await navegador.close(); sitio.cerrar(); }
});

test("cada melodía del repertorio lleva sus otras tres voces, sin cruces, dentro de su tesitura y sin quintas ni octavas seguidas", () => {
  const clase = (a, b) => (a - b) % 12;
  for (const [, id] of REPERTORIO) {
    const c = ARMONIZADAS[id], e = reconstruirMelodia(id); assert.ok(c, id);
    for (const corregido of [false, true]) assert.doesNotMatch(dibujarMelodia(e, { conjunto: c, corregido }), /NaN|undefined/, id);
    const entra = []; let t = 0; for (const d of e.compases.join("")) { entra.push(t); t += Number(d); }
    const dura = c.figuras.replaceAll("-", "").split("").map(Number); assert.equal(dura.length, c.acordes.length); assert.equal(c.cifras.length, c.acordes.length);
    assert.equal(dura.reduce((a, b) => a + b), t); assert.doesNotMatch(c.figuras, /112/, "los valores largos, en el tiempo fuerte");
    // Sin síncopa armónica: un acorde que entra en parte débil no sigue sonando al otro lado de la barra (Diego, 26-XII-2026).
    const entradas = c.figuras.split("-").flatMap((b, i) => [...b].map((_, j) => [i, [...b].slice(0, j).reduce((x, y) => x + Number(y), 0)]));
    let ultimo = "", desde = 0;
    c.cifras.forEach(([g], k) => {
      if (g && g !== ultimo) { ultimo = g; desde = k; }
      else assert.ok(entradas[k][1] > 0 || entradas[desde][1] === 0, `${id}: síncopa armónica en el acorde ${k + 1}`);
    });
    // Ningún acorde entra sin su tercera, salvo que sea justo la nota que se pregunta (Diego, 26-XII-2026).
    c.acordes.forEach((a, k) => {
      const [g] = c.cifras[k]; if (!g) return;
      const x = (["I", "II", "III", "IV", "V", "VI", "VII"].indexOf(g) + 2) % 7, clase = x === 6 && ["V", "VII"].includes(g) ? (e.tono.grados[0].clase + 11) % 12 : e.tono.grados[x].clase;
      assert.ok(a.some((m) => m % 12 === clase), `${id}: el acorde ${k + 1} entra sin tercera`);
    });
    t = 0;
    const suena = dura.map((d) => { const l = entra.flatMap((x, i) => (x >= t && x < t + d ? [e.notas[i].midi] : [])); assert.ok(entra.includes(t), id); t += d; return l; });
    c.acordes.forEach(([s, a, te, b], k) => {
      assert.ok(s > a && a >= te && te > b && s <= 79 && a >= 55 && te >= 48 && te <= 69 && b >= 40 && b <= 60, `${id}, acorde ${k + 1}`);
      const sig = c.acordes[k + 1]; if (!sig) return;
      const sale = [s, a, te, b]; sale[c.voz] = suena[k].at(-1);
      for (let v = 0; v < 4; v++) for (let w = v + 1; w < 4; w++) if ([0, 7].includes(clase(sale[v], sale[w])) && clase(sale[v], sale[w]) === clase(sig[v], sig[w])) assert.ok(sale[v] === sig[v] || Math.sign(sig[v] - sale[v]) !== Math.sign(sig[w] - sale[w]), `${id}: seguidas entre ${v} y ${w}, acorde ${k + 1}`);
    });
  }
  assert.equal(REPERTORIO.filter(([, id]) => ARMONIZADAS[id].voz === 3).length, 8);
});
