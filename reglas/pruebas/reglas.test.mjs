// node --test reglas/pruebas/reglas.test.mjs   (la última necesita Playwright; NAVEGADOR elige el motor)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { test } from "node:test";
import { banco, clasificar, descartar, ERRORES, explicar, nombrePaso, nota, SIN_ERROR, TEXTO_TESITURA, TIPOS, TRIADAS, VOCES, ZONAS } from "../acordes.js";
import { dibujar, dibujarConCruce, dibujarConDistancia } from "../partitura.js";
import { crearPractica } from "../practica.js";
import { servir } from "./servir.mjs";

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
test("entre tenor y bajo puede haber más de una octava, o de dos", () => {
  assert.deepEqual(clasificar(triada("DoM"), alturas("mi4 do4 sol3 do1")).map((f) => f.tipo), ["tesitura"]);
  assert.deepEqual(clasificar(triada("SolM"), alturas("re4 si3 sol3 sol1")).map((f) => f.tipo), []);
});

test("cada acorde lleva la armadura de su tónica en los dos pentagramas, y ninguna alteración más", () => {
  const signos = { DoM: "", SolM: "♯", ReM: "♯♯", FaM: "♭", SibM: "♭♭", Lam: "", Mim: "♯", Sim: "♯♯", Rem: "♭", Solm: "♭♭" };
  for (const lista of Object.values(banco())) for (const { id } of TRIADAS) {
    const a = lista.find((x) => x.triada.id === id);
    if (a) assert.equal([...dibujar(a).matchAll(/[\ue260-\ue262]/g)].map(([s]) => ({ "\ue262": "♯", "\ue260": "♭" })[s]).join(""), signos[id].repeat(2), a.id);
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
test("uno de cada tres está bien, no se repiten y lo que se falla sale más", () => {
  let sinQuinta = 0, correctos = 0, floja = 0, normal = 0;
  for (let i = 1; i <= 400; i++) {
    const p = crearPractica({ total: 20, azar: azarFijo(i), memoria: { distancia: { flojo: true, seguidas: 0 } } });
    while (!p.terminada) { const a = p.siguiente(); sinQuinta += a.tipo === "correcto" && a.sinQuinta; p.responder("no-sabe"); }
    assert.equal(new Set(p.respuestas.map((r) => r.id)).size, 20);
    correctos += p.respuestas.filter((r) => r.tipo === "correcto").length;
    const q = crearPractica({ total: 20, azar: azarFijo(i), memoria: { distancia: { flojo: true, seguidas: -99 } } });
    while (!q.terminada) q.responder(q.siguiente().tipo);
    floja += q.respuestas.filter((r) => r.tipo === "distancia").length;
    normal += q.respuestas.filter((r) => r.tipo === "cruce").length;
  }
  assert.ok(correctos / 8000 > 0.3 && correctos / 8000 < 0.4, String(correctos / 8000));
  assert.ok(sinQuinta / correctos > 0.2 && sinQuinta / correctos < 0.3, `sin quinta: ${sinQuinta} de ${correctos}`);
  assert.ok(floja > 2 * normal, `${floja} frente a ${normal}`);
});

test("una regla deja de repasarse al acertarla tres veces seguidas", () => {
  const memoria = {}, p = crearPractica({ tipos: ["cruce"], total: 60, memoria, azar: azarFijo(7) });
  while (p.siguiente().tipo !== "cruce") p.responder("correcto");
  p.responder("correcto");
  assert.equal(memoria.cruce.flojo, true);
  for (let aciertos = 0; aciertos < 3;) { const t = p.siguiente().tipo; assert.equal(memoria.cruce.flojo, true); p.responder(t); aciertos += t === "cruce"; }
  assert.equal(memoria.cruce.flojo, false);
});

test("se hace una práctica entera, en ordenador y en móvil", async () => {
  const pedir = createRequire(import.meta.url);
  let pw; try { pw = pedir("playwright"); } catch { pw = pedir(execSync("npm root -g").toString().trim() + "/playwright"); }
  const sitio = await servir(), navegador = await pw[process.env.NAVEGADOR ?? "chromium"].launch();
  try {
    for (const viewport of [{ width: 1200, height: 800 }, { width: 360, height: 700 }]) {
      const p = await navegador.newPage({ viewport }), fallos = [];
      p.on("pageerror", (e) => fallos.push(e.message));
      await p.goto(sitio.direccion);
      await p.click("#ver-reglas"); await p.click("[data-cerrar]");
      for (const [practica, total] of [["unisono", 15], ["tesitura", 15], ["todas", 20]]) {
        await p.click(`[data-practica="${practica}"]`);
        const ripios = [];
        for (let i = 0; i < total; i++) {
          const textos = await p.locator("[data-respuesta] > span").allTextContents();
          assert.ok(SIN_ERROR.includes(textos[0])); ripios.push(textos[0]);
          assert.deepEqual(textos.slice(1), ERRORES.map((t) => TIPOS[t].respuesta));
          await p.locator("[data-oir]").click();
          await p.locator("[data-respuesta]").nth(i % 7).click();
          assert.ok((await p.locator(".globo").textContent()).length > 25);
          assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale por el lado");
          await p.click("[data-seguir]");
        }
        assert.ok(ripios.every((r, i) => r !== ripios[i - 1]), "el ripio cambia en cada pregunta");
        assert.equal(new Set(ripios).size, Math.min(total, 15), "y no se repite hasta que han salido todos");
        assert.match(await p.locator("h2").first().textContent(), new RegExp(`aciertos de ${total}`));
        await p.click("[data-inicio]");
      }
      // La escala de la voz sale en el pentagrama cuando el error es de tesitura, y se supera con un 9.
      await p.click('[data-practica="tesitura"]');
      for (let i = 0; i < 15; i++) {
        await p.locator('[data-respuesta="tesitura"]').click();
        const esTesitura = /no debe (subir|bajar) de/.test(await p.locator(".globo").textContent());
        assert.equal(await p.locator(".papel .central").count() > 0, esTesitura, "la escala de la voz, solo si el error es de tesitura");
        await p.click("[data-seguir]");
      }
      await p.click("[data-inicio]");
      await p.evaluate(() => { const g = JSON.parse(localStorage["reglas-escritura-2"]); g.marcas.cruce = { mejor: 14, total: 15 }; g.marcas.todas = { mejor: 17, total: 20 }; localStorage["reglas-escritura-2"] = JSON.stringify(g); });
      await p.reload();
      assert.match(await p.locator('[data-practica="cruce"]').textContent(), /Superada: 14 de 15/);
      assert.match(await p.locator(".todas").textContent(), /Tu mejor marca: 17 de 20/);
      assert.match(await p.locator('[data-practica="unisono"]').textContent(), /(Tu mejor marca|Superada): \d+ de 15/);
      assert.deepEqual(fallos, []);
    }
  } finally { await navegador.close(); sitio.cerrar(); }
});
