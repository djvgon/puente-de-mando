// La pantalla «Temas», sin base de datos: no pide nada de nadie.     node --test profesor/pruebas/temas.test.mjs
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { servir } from "../../pieza/pruebas/servidor.mjs";
import { ESTADOS, INDICE, PROCEDENCIAS, aplicar, juntar, reunir } from "../indice/temas.js";

const leer = (f) => JSON.parse(readFileSync(new URL(`../indice/${f}`, import.meta.url), "utf8"));
const datos = leer("datos.json"), preparados = leer("preparados.json");
const SUYO = preparados.preparados.find((p) => p.estado === "preparado" && !datos.publicados.some((f) => f.fuente === p.fuente)).id;   // uno aún sin publicar

test("cada fragmento tiene un tema del índice, una procedencia y un estado conocidos, y ninguno está dos veces", () => {
  const todos = juntar(datos.publicados, preparados), temas = new Set(INDICE.flatMap((c) => c.temas.map((t) => t.id)));
  assert.equal(new Set(todos.map((f) => f.id)).size, todos.length);
  for (const f of todos) assert.ok(temas.has(f.tema) && f.procedencia in PROCEDENCIAS && f.estado in ESTADOS, JSON.stringify(f));
});

test("al publicarse, un preparado cuenta una sola vez y conserva su procedencia", () => {
  const { id, fuente } = preparados.preparados.find((p) => p.procedencia === "app"), otros = datos.publicados.filter((f) => f.fuente !== fuente), antes = juntar(otros, preparados);
  const despues = juntar([...otros, { id: "A-17-01", leccion: "Un nombre nuevo", obra: "", fuente }], preparados), nuevo = despues.find((f) => f.id === "A-17-01");
  assert.equal(despues.length, antes.length);
  assert.deepEqual([nuevo.estado, nuevo.procedencia, nuevo.tema], ["publicado", "app", null]);
  // La ficha con la que se preparó no se repite, y lo que Diego apuntó en ella sigue valiendo.
  const con = aplicar(reunir(despues, { fichas: [{ id, col: "c", estado: "preparado" }] }), [{ al: "1", de: id, texto: "Pásalo a 3/4", situacion: "pendiente" }]);
  assert.equal(con.length, antes.length);
  assert.equal(con.find((f) => f.id === "A-17-01").peticiones.length, 1);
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

// Un almacén de mentira, en la propia página: lo guardado queda en window.apuntes.
const ALMACEN = `(() => { let avisar; window.apuntes = []; window.falla = false; return { escuchar(f) { avisar = f; window.rehacer = () => f(window.apuntes); setTimeout(() => f([]), 50); }, async poner(id, x) { if (window.falla) throw new Error(); window.apuntes = [...window.apuntes.filter((a) => a.id !== id), { id, ...x }]; avisar(window.apuntes); } }; })()`;
async function abrir(banco, material, almacen, mas = {}, donde = navegador) {
  const p = await donde.newPage();
  await p.route("**/profesor/principal.js", (r) => r.fulfill({ contentType: "text/javascript", body: `import { montar } from "./vista.js"; montar(document.getElementById("pagina"), { ahora: () => new Date(), pedir: async () => { throw new Error("no debe pedir nada"); } }, { nombre: "Docente"${almacen ? `, almacen: Object.assign(${ALMACEN}, { ${Object.entries(mas).map(([k, v]) => `${k}: ${v}`)} })` : ""} });` }));
  await p.route("**/armonizar/banco.json", (r) => (banco ? r.fulfill({ json: banco }) : r.fulfill({ status: 404 })));
  await p.route("**/profesor/indice/material.json", (r) => (material ? r.fulfill({ json: material }) : r.fulfill({ status: 404 })));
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

const MATERIAL = { colecciones: [{ id: "c", titulo: "Una colección", enlace: "https://example.org/" }], publicados: {}, fichas: [
  { col: "c", id: SUYO, obra: "La misma, con más datos", procedencia: "coral", clase: "coral", uso: ["armonizar"], estado: "no", tema: "ds-v", nota: "Por esto." },
  { col: "c", id: "x1", obra: "Mozart, «Kyrie»", procedencia: "real", clase: "vocal", uso: ["cuestionario"], estado: "revisar", contenido: "segunda aumentada" },
  { col: "c", id: "x2", obra: "El original", procedencia: "real", clase: "instrumental", uso: ["ampliacion"], estado: "preparado", tema: "ds-v", aparte: "Ya cuenta la reducción." }] };

test("lo que añade el material completa la ficha que ya estaba, sin repetirla", () => {
  const antes = juntar(datos.publicados, preparados), despues = reunir(antes, MATERIAL);
  assert.equal(despues.length, antes.length + 2);
  assert.equal(despues.find((f) => f.id === SUYO).estado, "no");
  assert.equal(reunir(antes, null).length, antes.length);
});

test("se busca en todo el material, también en lo que no vale, y sin que se sume en su tema", async () => {
  const p = await abrir({ fragmentos: [] }, MATERIAL), n = preparados.preparados.filter((x) => x.estado === "preparado").length;
  assert.match(await p.locator(".indice h2").first().innerText(), new RegExp(`^0 fragmentos publicados y ${n - 1} aprobados`));
  await p.getByRole("button", { name: "Buscar en todo el material" }).click();
  await p.getByRole("searchbox").fill("SEGUNDA aumentada");
  assert.equal(await p.locator(".cuantas").innerText(), "1 fragmento");
  assert.match(await p.locator(".ficha").innerText(), /Kyrie[^]*Sin revisar[^]*Una colección/);
  await p.getByRole("button", { name: "Quitar los filtros" }).click();
  await p.getByRole("combobox", { name: "Estado" }).selectOption("no");
  assert.ok((await p.locator(".ficha").allInnerTexts()).some((t) => /La misma, con más datos[^]*Por esto\./.test(t)));
});

test("cada curso se pliega, dice cuánto tiene, y al volver sigue como se dejó", async () => {
  const p = await abrir({ fragmentos: [] }), a3 = p.locator(".curso", { hasText: "Armonía A3" });
  assert.equal(await p.locator(".curso[open]").count(), INDICE.length + 1);
  await a3.locator("summary").first().click();
  assert.equal(await a3.locator("ol").isVisible(), false);
  assert.match(await a3.locator("summary").first().innerText(), /Armonía A3[^]*0 publicados/);
  await p.waitForFunction(() => localStorage.getItem("indice-plegados") === '["A3"]');
  await p.reload(); await p.locator(".indice").waitFor();
  assert.equal(await a3.locator("ol").isVisible(), false);
  assert.equal(await p.locator(".curso", { hasText: "Armonía A4" }).locator("ol").isVisible(), true);
  await a3.locator("summary").first().click();
  assert.equal(await a3.locator("ol").isVisible(), true);
});

test("con la entrada del profesor también se recuerda, aunque la pantalla se rehaga al guardar una corrección y se vuelva otro día", async () => {
  const contexto = await navegador.newContext(), p = await abrir(null, MATERIAL, ALMACEN, {}, contexto), curso = (q, t) => q.locator(".curso", { hasText: t }), abierto = (q, t) => curso(q, t).evaluate((e) => e.open);
  await p.waitForTimeout(200);          // ya ha llegado lo guardado y la pantalla se ha rehecho una vez
  await curso(p, "Armonía A3").locator("summary").first().click(); await curso(p, "Fundamentos").locator("summary").first().click();
  await p.evaluate(() => window.rehacer());
  await p.waitForTimeout(100);
  assert.deepEqual([await abierto(p, "Armonía A3"), await abierto(p, "Armonía A4"), await abierto(p, "Fundamentos")], [false, true, false]);
  await p.close();
  const q = await abrir(null, MATERIAL, ALMACEN, {}, contexto); await q.waitForTimeout(200);
  assert.deepEqual([await abierto(q, "Armonía A3"), await abierto(q, "Armonía A4"), await abierto(q, "Fundamentos")], [false, true, false]);
  await contexto.close();
});

test("un fragmento que sirve en dos temas sale en los dos y cuenta una vez", async () => {
  const p = await abrir({ fragmentos: [] }, { ...MATERIAL, fichas: [...MATERIAL.fichas, { col: "c", id: "dos", obra: "Corelli", procedencia: "real", clase: "instrumental", uso: ["armonizar"], estado: "revisar", tema: "ds-vi-iii", otrosTemas: ["co1-4"] }] });
  const suyo = p.locator(".tema", { hasText: "Esquemas" }).last();
  await suyo.getByRole("button", { name: "Ver las partituras" }).click();
  assert.match(await p.locator(".ficha", { hasText: "Corelli" }).innerText(), /Corelli[^]*Sirve también en[^]*Co1-5\. Esquemas/);
  assert.equal(await p.locator(".ficha", { hasText: "Corelli" }).count(), 1);
});

test("una corrección cambia la ficha y su cuenta, guarda lo que ponía y no toca lo que manda Armonizar", () => {
  const origen = [{ id: "a", col: "c", estado: "revisar", tema: "ds-v", contenido: "V/V", resumen: "V/V", procedencia: "real", clase: "vocal" }, { id: "A-5-01", estado: "publicado", tema: "i-v-v7", procedencia: "sin", clase: "sin" }];
  const [a, b] = aplicar(origen, [{ de: "a", al: "2", campos: { estado: "preparado", tema: "" } }, { de: "a", al: "1", campos: { estado: "no", contenido: "V/IV" } }, { de: "A-5-01", al: "1", campos: { estado: "no", procedencia: "as" } }, { de: "a", al: "3", texto: "A 3/4", situacion: "pendiente" }]);
  assert.deepEqual([a.estado, a.tema, a.contenido, a.resumen, a.corregido, a.peticiones.length], ["preparado", undefined, "V/IV", "V/IV", { estado: "revisar", tema: "ds-v", contenido: "V/V" }, 1]);
  assert.deepEqual([b.estado, b.procedencia, b.clase, b.corregido], ["publicado", "as", "tratado", { procedencia: "sin" }]);
  assert.equal(origen[0].estado, "revisar");
  assert.equal(aplicar(origen, [{ de: "a", al: "1", campos: { estado: "no" } }, { de: "a", al: "2", campos: { estado: "revisar" } }])[0].corregido, undefined);
});

test("se corrige y se pide en la ficha; si no se puede guardar, lo escrito sigue ahí", async () => {
  const p = await abrir({ fragmentos: [] }, MATERIAL, true);
  await p.getByRole("button", { name: "Buscar en todo el material" }).click();
  await p.getByRole("searchbox").fill("kyrie");
  const ficha = p.locator(".ficha");
  await ficha.getByRole("button", { name: "Corregir los datos" }).click();
  await ficha.getByLabel("Estado").selectOption("no");
  await ficha.getByLabel("Tu nota").fill("La sensible <b>baja</b>.");
  await p.evaluate(() => { window.falla = true; });
  await ficha.getByRole("button", { name: "Guardar" }).click();
  await ficha.getByText("No se ha podido guardar").waitFor();
  assert.equal(await ficha.getByLabel("Tu nota").inputValue(), "La sensible <b>baja</b>.");
  await p.evaluate(() => { window.falla = false; });
  await ficha.getByRole("button", { name: "Guardar" }).click();
  await ficha.getByText("Corregido por ti").waitFor();
  assert.match(await ficha.innerText(), /No vale[^]*La sensible <b>baja<\/b>\.[^]*Estado\. Antes: Sin revisar/);
  await ficha.getByRole("button", { name: "Pedir un cambio" }).click();
  await ficha.getByLabel("Qué quieres cambiar").fill("Pásalo a 3/4");
  await ficha.getByRole("button", { name: "Pedirlo" }).click();
  await ficha.getByText("Pedido, pendiente").waitFor();
  await ficha.getByRole("button", { name: "Volver a lo de antes" }).click();
  await ficha.getByText("Corregido por ti").waitFor({ state: "detached" });
  assert.match(await ficha.innerText(), /Sin revisar[^]*Pásalo a 3\/4/);
  assert.equal(await p.evaluate(() => window.apuntes.length), 3);
});

test("la partitura sale para MuseScore y vuelve corregida como petición, sin cambiar la de la ficha", async () => {
  const xml = (n) => `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list/><part id="P1"><measure number="1"><note><pitch><step>${n}</step></pitch></note></measure></part></score-partwise>`;
  const material = { ...MATERIAL, fichas: MATERIAL.fichas.map((f) => (f.id === "x1" ? { ...f, partitura: ["c", "x1"] } : f)) };
  const p = await abrir({ fragmentos: [] }, material, true, { bajar: "async (x) => { window.bajado = [x.filename, [...new Uint8Array(await x.data.arrayBuffer())]]; }", dibujar: `async (t) => { window.dibujado = t; return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"/>'; }` });
  await p.route("**/indice/partituras/c.json", (r) => r.fulfill({ json: { x1: xml("C") } }));
  await p.getByRole("button", { name: "Buscar en todo el material" }).click();
  await p.getByRole("searchbox").fill("kyrie");
  const ficha = p.locator(".ficha");
  await ficha.getByRole("button", { name: "Descargar para MuseScore" }).click();
  await ficha.getByText("Ya está en tus descargas").waitFor();
  const [nombre, bytes] = await p.evaluate(() => window.bajado);
  assert.equal(nombre, "x1 Mozart Kyrie.zip");
  const dentro = await p.evaluate(async (b) => { const { sacar } = await import("/profesor/zip.js"); return new TextDecoder().decode(await sacar(Uint8Array.from(b), (n) => n.endsWith(".musicxml"))); }, bytes);
  assert.equal(dentro, xml("C"));
  await ficha.getByRole("button", { name: "Subir la corregida" }).click();
  const archivo = ficha.getByLabel("Archivo");
  await archivo.setInputFiles({ name: "foto.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") });
  await ficha.getByText("no es una partitura").waitFor();
  await ficha.getByRole("button", { name: "Subirla" }).click();
  await ficha.getByText("Elige antes el archivo").waitFor();
  assert.equal(await p.evaluate(() => window.apuntes.length), 0);
  // Un .mxl es un ZIP con la partitura dentro: vale el mismo que se descargó.
  await archivo.setInputFiles({ name: "corregida.mxl", mimeType: "application/zip", buffer: Buffer.from(bytes) });
  await ficha.getByText("Así se lee tu archivo").waitFor();
  await archivo.setInputFiles({ name: "corregida.musicxml", mimeType: "text/xml", buffer: Buffer.from(xml("D")) });
  await p.waitForFunction(() => window.dibujado?.includes("<step>D</step>"));
  await ficha.getByLabel("Qué has cambiado").fill("Era un re");
  await ficha.getByRole("button", { name: "Subirla" }).click();
  await ficha.getByText("Tu archivo: corregida.musicxml").waitFor();
  assert.match(await ficha.innerText(), /Sin revisar[^]*Pedido, pendiente[^]*Era un re/);
  const [apunte] = await p.evaluate(() => window.apuntes);
  assert.deepEqual([apunte.de, apunte.situacion, apunte.partitura.tipo, "campos" in apunte], ["x1", "pendiente", "musicxml", false]);
});

test("sin dónde guardar, no se ofrece corregir", async () => {
  const p = await abrir({ fragmentos: [] }, MATERIAL);
  await p.getByRole("button", { name: "Buscar en todo el material" }).click();
  assert.equal(await p.getByRole("button", { name: "Corregir los datos" }).count(), 0);
});

test("cada cuadrito dice su estado y su fuente al pasar el ratón", async () => {
  const p = await abrir({ fragmentos: [] }), de = (e) => p.locator(`.tema .pieza.${e}`).first(), globo = p.locator(".globo");
  await p.setViewportSize({ width: 1200, height: 4000 });          // todo a la vista: al desplazarse, la leyenda se quita
  assert.equal(await globo.isVisible(), false);
  await de("preparado").hover();
  assert.match(await globo.innerText(), /Estado\s+Revisado, vale; sin publicar\s+Fuente\s+\S+/);
  await de("revisar").hover();
  assert.match(await globo.innerText(), /Sin revisar/);
  await p.locator("h1").hover();
  assert.equal(await globo.isVisible(), false);
});

test("lo ya validado que hay que volver a mirar se avisa, se abre de una vez y se contesta en la ficha", async () => {
  const ids = preparados.preparados.filter((x) => x.estado === "preparado").slice(0, 2).map((x) => x.id), revisiones = Object.fromEntries(ids.map((id) => [id, { al: "2026-01-01T00:00:00Z", motivo: "Choca con una regla." }]));
  const p = await abrir({ fragmentos: [] }, { ...MATERIAL, fichas: MATERIAL.fichas.slice(1), revisiones }, true);
  assert.equal(await p.locator(".tema .pieza.otra-vez").count(), 2);
  await p.getByRole("button", { name: "Verlos" }).click();
  assert.equal(await p.locator(".cuantas").innerText(), "2 fragmentos");
  assert.match(await p.locator(".ficha").first().innerText(), /Vuelve a mirarlo[^]*Choca con una regla/);
  await p.locator(".ficha").first().getByRole("button", { name: "Vale", exact: true }).click();
  await p.locator(".ficha").first().getByText("Vuelve a mirarlo").waitFor({ state: "detached" });
  await p.locator(".ficha").nth(1).getByRole("button", { name: "No vale" }).click();
  await p.locator(".ficha").nth(1).getByText("Estado. Antes").waitFor();
  await p.locator(".volver-a-mirar").waitFor({ state: "detached" });
  assert.equal(await p.locator(".tema .pieza.otra-vez").count(), 0);
});
