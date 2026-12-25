// node --test reglas/pruebas/reglas.test.mjs   (la última necesita Playwright; NAVEGADOR elige el motor)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { test } from "node:test";
import { banco, clasificar, descartar, ERRORES, explicar, nombrePaso, nota, SIN_ERROR, TEXTO_TESITURA, TIPOS, TRIADAS, ZONAS } from "../acordes.js";
import { crearPractica } from "../practica.js";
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

test("en cada práctica entra una vez cada regla ya superada, y no al principio", () => {
  for (let i = 1; i <= 300; i++) {
    const p = crearPractica({ tipos: ["cruce"], total: 15, repasos: ["distancia", "tesitura", "unisono"], azar: azarFijo(i), ahora: () => HOY });
    while (!p.terminada) p.responder(p.siguiente().tipo);
    const tipos = p.respuestas.map((r) => r.tipo), cuantas = (t) => tipos.filter((x) => x === t).length;
    for (const t of ["distancia", "tesitura", "unisono"]) assert.equal(cuantas(t), 1, tipos.join());
    assert.ok(tipos.slice(0, 2).every((t) => ["cruce", "correcto"].includes(t)));
    assert.ok(cuantas("cruce") >= 5 && cuantas("correcto") >= 3, tipos.join());
  }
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
      // Un enlace o un QR lleva directo a su cuestionario, y desde ahí se entra.
      await p.goto(`${sitio.origen}/reglas/ejemplo/#unisono`);
      assert.equal(await p.locator("#pagina h2").textContent(), "Unísono");
      await p.click("#barra form button"); await p.locator("[name=codigo]").waitFor(); await p.click("#barra form button");
      await p.getByText("Practicas como").waitFor();
      await p.click("#ver-reglas"); await p.click("[data-cerrar]"); await cabe();

      // Se contesta bien leyendo el acorde que se guarda: aquí basta con probar todas las respuestas.
      const vuelta = async (total, elegir) => {
        const ripios = [];
        for (let i = 0; i < total; i++) {
          const textos = await p.locator("[data-respuesta] > span").allTextContents();
          assert.ok(SIN_ERROR.includes(textos[0])); ripios.push(textos[0]);
          assert.deepEqual(textos.slice(1), ERRORES.map((t) => TIPOS[t].respuesta));
          assert.equal(await p.locator("#barra").isVisible(), false, "la barra no estorba mientras se practica");
          await p.locator(`[data-respuesta="${elegir(i)}"]`).click();
          assert.ok((await p.locator(".globo").textContent()).length > 25);
          const esTesitura = /no debe (subir|bajar) de/.test(await p.locator(".globo").textContent());
          assert.equal(await p.locator(".papel .central").count() > 0, esTesitura, "la escala de la voz, solo si el error es de tesitura");
          await cabe();
          await p.click("[data-seguir]");
        }
        assert.ok(ripios.every((r, i) => r !== ripios[i - 1]), "el ripio cambia en cada pregunta");
        assert.equal(new Set(ripios).size, Math.min(total, 15), "y no se repite hasta que han salido todos");
        assert.match(await p.locator("#pagina h2").textContent(), new RegExp(`aciertos de ${total}`));
      };
      await p.click('[data-empezar="unisono"]'); await vuelta(15, () => "unisono");
      await p.click("[data-inicio]");
      assert.doesNotMatch(await p.locator('a[href="#unisono"]').textContent(), /Sin hacer/);
      assert.equal(await p.locator(".bloque").count(), 4); assert.equal(await p.locator(".proximo a").count(), 0); await cabe();
      assert.match(await p.locator('a[href="#jefe"]').textContent(), /llevas 0/);
      await p.click('a[href="#jefe"]'); await p.getByText("Aún no puedes enfrentarte a él").waitFor();
      assert.equal(await p.locator("[data-empezar]").count(), 0);
      await p.click('a[href="#inicio"] >> nth=-1');

      await p.click("#mitad");
      assert.deepEqual(await p.locator(".regla .barra").evaluateAll((l) => l.map((x) => x.className.split(" ")[1])), ["verde", "verde", "rojo", "ambar", "gris", "gris"]);
      assert.match(await p.locator(".repaso").textContent(), /Acorde incompleto y nota alienígena/);
      await p.click('[data-empezar="repaso"]'); await vuelta(10, () => "incompleto"); await p.click("[data-inicio]");

      await p.click("#seis"); await p.click('a[href="#jefe"]'); await p.click('[data-empezar="jefe"]');
      assert.match(await p.locator(".combate").textContent(), /quedan 18 vidas/);
      await vuelta(20, (i) => ERRORES[i % 6]);
      assert.match(await p.locator(".final").textContent(), /Le quedaban? \d+ vidas?/);
      await p.click("#ver"); await p.getByText("Tú, en este ejemplo").waitFor(); await cabe();
      assert.equal(await p.locator("#profesor tbody tr").count(), 19);
      await p.selectOption("#profesor select", "A4"); assert.equal(await p.locator("#profesor tbody tr").count(), 8);
      await p.click("#mitad"); await p.locator(".pestanas").getByText("Sintaxis armónica").click();
      await p.locator(".fichas").waitFor(); assert.equal(await p.locator(".fichas td a").count(), 40); await cabe();
      assert.deepEqual(await p.locator('.fichas [aria-label^="Tema 6"] img').evaluateAll((l) => l.map((x) => /candado-(\w+)/.exec(x.src)[1])), ["verde", "gris", "verde", "amarillo"]);
      assert.doesNotMatch(await p.locator(".fichas tbody").allTextContents().then((x) => x.join()), /\d,\d/, "sin notas a la vista");
      assert.deepEqual(fallos, []);
    }));
  } finally { await navegador.close(); sitio.cerrar(); }
});
