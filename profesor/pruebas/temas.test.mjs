// La pantalla «Temas», sin base de datos: no pide nada de nadie.     node --test profesor/pruebas/temas.test.mjs
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { servir } from "../../pieza/pruebas/servidor.mjs";
import { ESTADOS, INDICE, PROCEDENCIAS, juntar } from "../indice/temas.js";

const leer = (f) => JSON.parse(readFileSync(new URL(`../indice/${f}`, import.meta.url), "utf8"));
const datos = leer("datos.json"), preparados = leer("preparados.json");

test("cada fragmento tiene un tema del índice, una procedencia y un estado conocidos, y ninguno está dos veces", () => {
  const todos = juntar(datos.publicados, preparados), temas = new Set(INDICE.flatMap((c) => c.temas.map((t) => t.id)));
  assert.equal(new Set(todos.map((f) => f.id)).size, todos.length);
  for (const f of todos) assert.ok(temas.has(f.tema) && f.procedencia in PROCEDENCIAS && f.estado in ESTADOS, JSON.stringify(f));
});

test("al publicarse, un preparado cuenta una sola vez y conserva su procedencia", () => {
  const { fuente } = preparados.preparados.find((p) => p.procedencia === "app"), antes = juntar(datos.publicados, preparados);
  const despues = juntar([...datos.publicados, { id: "A-17-01", leccion: "Un nombre nuevo", obra: "", fuente }], preparados), nuevo = despues.find((f) => f.id === "A-17-01");
  assert.equal(despues.length, antes.length);
  assert.deepEqual([nuevo.estado, nuevo.procedencia, nuevo.tema], ["publicado", "app", null]);
});

let s, navegador;
before(async () => {
  s = await servir({});
  let playwright;
  try { playwright = createRequire(import.meta.url)("playwright"); }
  catch { playwright = createRequire(execFileSync("npm", ["root", "-g"]).toString().trim() + "/")("playwright"); }
  navegador = await playwright[process.env.NAVEGADOR ?? "chromium"].launch();
});
after(async () => { await navegador?.close(); s?.cerrar(); });

async function abrir(banco) {
  const p = await navegador.newPage();
  await p.route("**/profesor/principal.js", (r) => r.fulfill({ contentType: "text/javascript", body: `import { montar } from "./vista.js"; montar(document.getElementById("pagina"), { ahora: () => new Date(), pedir: async () => { throw new Error("no debe pedir nada"); } }, { nombre: "Docente" });` }));
  await p.route("**/armonizar/banco.json", (r) => (banco ? r.fulfill({ json: banco }) : r.fulfill({ status: 404 })));
  await p.goto(`${s.origen}/profesor/#temas`);
  await p.locator(".indice").waitFor();
  return p;
}

test("enseña lo que hay ahora en Armonizar y, si no se puede leer, lo último contado y lo dice", async () => {
  const a = await abrir({ fragmentos: [{ id: "A-5-01", leccionNombre: "I, V y V7", obra: "", autor: "" }, { id: "A-99-01", leccionNombre: "<b>Otro</b>", autor: "Alguien", obra: "Algo" }] });
  assert.match(await a.locator(".indice h2").first().innerText(), /^2 fragmentos publicados/);
  assert.equal(await a.locator(".tema", { hasText: "<b>Otro</b>" }).count(), 1);
  assert.equal(await a.locator("p.aviso").count(), 0);
  const b = await abrir(null);
  assert.match(await b.locator(".indice h2").first().innerText(), new RegExp(`^${datos.publicados.length} fragmentos publicados`));
  assert.match(await b.locator("p.aviso").innerText(), /No se ha podido leer Armonizar/);
});
