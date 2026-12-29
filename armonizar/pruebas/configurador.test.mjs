// El botón «Enviar para publicar» del Configurador de Armonizar, de la página a la base de datos y de ahí a un banco.json para publicar.
// ARMONIZAR es una copia del repositorio de Armonizar que lleve ya el botón: la de partida de preparar.sh no lo tiene, y por eso no se pasa sola en cada propuesta.
//   ARMONIZAR=CARPETA base-de-datos/pruebas/levantar.sh armonizar/pruebas/configurador.test.mjs
import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { servir } from "../../pieza/pruebas/servidor.mjs";

const { ENTRADA, DATOS, CLAVE, LLAVE = "", ARMONIZAR, NAVEGADOR = "chromium", FOTOS, PG } = process.env;
let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { playwright = createRequire(execFileSync("npm", ["root", "-g"]).toString().trim() + "/")("playwright"); }

const RAIZ = new URL("../../", import.meta.url).pathname;
const ORIGINAL = readFileSync(`${ARMONIZAR}/banco.json`, "utf8");
let s, navegador, publicado;      // publicado: lo que contesta la web como banco.json
const abiertos = [];
before(async () => {
  s = await servir({ ENTRADA, DATOS, LLAVE, carpetas: { "/armonizar/": ARMONIZAR, "/puente-de-mando/": RAIZ } });
  navegador = await playwright[NAVEGADOR].launch();
});
after(async () => { await navegador?.close(); s?.cerrar(); });
afterEach(async () => {
  s.averia = () => null;
  await Promise.all(abiertos.splice(0).map((c) => c.close()));
  execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-q"], { input: "truncate privado.banco_enviado" });
});

async function aparato(alias) {
  publicado = JSON.parse(ORIGINAL);
  const c = await navegador.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 });
  c.setDefaultTimeout(15000);
  abiertos.push(c);
  const configuracion = { direccion: s.origen, llavePublica: "inventada", metodo: "clave" };
  await c.route("**/pieza/configuracion.js", (r) => r.fulfill({ contentType: "text/javascript", body: `export default ${JSON.stringify(configuracion)}` }));
  await c.route("**/armonizar/banco.json*", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(publicado) }));
  await c.addInitScript((x) => { globalThis.CONFIGURACION_DE_PRUEBAS = x; }, configuracion);
  if (alias) await entrar(await c.newPage(), alias);
  return c;
}
async function entrar(p, alias) {      // en la vista de profesor, que es donde entra Diego
  await p.goto(`${s.origen}/puente-de-mando/profesor/`);
  await p.locator("[name=correo]").fill(`${alias}@example.com`);
  await p.locator("[name=clave]").fill(CLAVE);
  await p.locator("form button").click();
  await p.waitForFunction(() => globalThis.puente?.estado.dentro);
}
async function configurador(c) {
  const p = await c.newPage();
  p.fallos = []; p.preguntas = []; p.contestar = () => true;
  p.on("pageerror", (e) => p.fallos.push(e.message));
  p.on("dialog", (d) => { if (d.type() === "beforeunload") return d.accept(); p.preguntas.push(d.message()); return p.contestar(d.message()) ? d.accept() : d.dismiss(); });
  await p.goto(`${s.origen}/armonizar/configurar.html`);
  await p.locator("#banco-semaforo[data-estado=verde], #banco-semaforo[data-estado=ambar], #banco-semaforo[data-estado=rojo]").waitFor();
  return p;
}
const semaforo = (p) => p.locator("#banco-semaforo-texto");
const dice = (p, texto) => semaforo(p).getByText(texto).waitFor();
const boton = (p) => p.locator("#btn-semaforo-enviar");
const traer = (p) => p.locator("#btn-semaforo-igualar");
const aviso = (p, texto) => p.locator("#aviso").getByText(texto).waitFor();
const nivel = (p, id, n) => p.evaluate(([id, n]) => {      // como lo hace él, con el selector de la tabla
  const sel = [...document.querySelectorAll("td.celda-id")].find((x) => x.textContent === id).closest("tr").querySelector(".sel-nivel");
  sel.value = n; sel.dispatchEvent(new Event("change"));
}, [id, n]);
const distinto = (p, id) => p.evaluate((id) => {
  const sel = [...document.querySelectorAll("td.celda-id")].find((x) => x.textContent === id).closest("tr").querySelector(".sel-nivel");
  return sel.value === "3" ? "4" : "3";
}, id);
const cambiar = async (p, id) => nivel(p, id, await distinto(p, id));
const enPublicado = (id) => publicado.fragmentos.find((e) => e.id === id);
const enviado = async () => (await fetch(`${DATOS}/rpc/banco_enviado`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).json();
const callar = (p) => p.evaluate(() => { document.querySelector("#aviso").textContent = ""; });
const enviar = async (p) => { await callar(p); await boton(p).click(); await aviso(p, "Enviado:"); };
const captura = (p, n) => FOTOS && p.locator("#banco-semaforo").screenshot({ path: `${FOTOS}/${n}.png` });

// Una copia con su historia, como la que se usa para publicar.
function clon() {
  const d = mkdtempSync(`${tmpdir()}/clon-`);
  cpSync(`${ARMONIZAR}/js`, `${d}/js`, { recursive: true });
  const git = (...a) => execFileSync("git", ["-C", d, "-c", "user.name=x", "-c", "user.email=x@example.com", ...a]);
  git("init", "-q");
  const publica = (texto) => { writeFileSync(`${d}/banco.json`, texto); git("add", "-A"); git("commit", "-qm", "x"); };
  publica(ORIGINAL);
  return { d, publica, leer: () => readFileSync(`${d}/banco.json`, "utf8"),
    recoger: (...a) => execFileSync("node", [`${RAIZ}armonizar/recoger-banco.mjs`, d, ...a], { env: { ...process.env, DATOS } }).toString() };
}

test("un navegador nuevo sale al día, y lo que se cambia se envía sin descargar nada", async () => {
  const c = await aparato("profesora"), p = await configurador(c);
  await dice(p, "Al día");
  await captura(p, "1-al-dia");
  assert.equal(await boton(p).isHidden(), true);
  await cambiar(p, "A-7-02");
  await dice(p, "Sin enviar, con cambios tuyos: 1 fragmento (A-7-02).");
  await captura(p, "2-sin-enviar");
  await enviar(p);
  await dice(p, "Enviado, pendiente de publicar: 1 fragmento (A-7-02).");
  await captura(p, "3-enviado");
  assert.equal(await boton(p).isHidden(), true);
  const [e, ...mas] = await enviado();
  assert.equal(mas.length, 0, "solo va lo cambiado");
  assert.equal(e.id, "A-7-02"); assert.equal(e.a_ciegas, false);
  // Se recuerda al recargar, y al publicarse se pone verde solo
  await p.reload(); await dice(p, "Enviado, pendiente de publicar");
  // Se recoge en un clon: solo cambia ese fragmento
  const k = clon();
  assert.match(k.recoger(), /Por publicar: 1\n  A-7-02  cambia nivelManual  [^\n]*\n$/, "el sello del fragmento cerrado sigue cuadrando");
  assert.equal(k.leer(), ORIGINAL, "sin --aplicar no escribe");
  k.recoger("--aplicar");
  assert.equal(k.leer().split("\n").filter((l, i) => l !== ORIGINAL.split("\n")[i]).filter((l) => !/"(nivelManual|tocado|creado)"/.test(l)).length, 0, "el archivo solo cambia en esas líneas");
  const nuevo = JSON.parse(k.leer()).fragmentos, viejo = JSON.parse(ORIGINAL).fragmentos;
  assert.deepEqual(nuevo.map((x) => x.id), viejo.map((x) => x.id));
  assert.deepEqual(nuevo.filter((x, i) => { try { assert.deepEqual(x, viejo[i]); return false; } catch { return true; } }).map((x) => x.id), ["A-7-02"]);
  publicado = JSON.parse(k.leer());
  await p.locator("#btn-semaforo-recomprobar").click(); await dice(p, "Al día");
  // Ya publicado, no vuelve a salir; y si después se cambia otra vez en el repositorio, tampoco lo pisa
  k.publica(k.leer());
  assert.match(k.recoger(), /Por publicar: 0/);
  execFileSync("sleep", ["1"]);
  k.publica(ORIGINAL.replace('"creado": "', '"creado":  "'));
  assert.doesNotMatch(k.recoger(), /A-7-02/);
  assert.deepEqual(p.fallos, []);
});

test("sin entrar, o como alumno, no se envía y se dice cómo", async () => {
  for (const alias of ["ana", null]) {
    const c = await aparato(alias), p = await configurador(c);
    await cambiar(p, "A-7-02");
    await boton(p).click();
    await aviso(p, "tienes que haber entrado como profesor");
    assert.match(await p.locator("#enlace-entrar-profesor").getAttribute("href"), /puente-de-mando\/profesor\/$/);
    assert.deepEqual(await enviado(), []);
    if (alias) continue;
    const [v] = await Promise.all([c.waitForEvent("page"), p.locator("#enlace-entrar-profesor").click()]);
    await v.waitForLoadState();
    await entrar(v, "profesora");
    await enviar(p);      // sin recargar el Configurador
    assert.equal((await enviado()).length, 1);
    assert.equal(await p.locator("#enlace-entrar-profesor").isHidden(), true);
  }
});

test("una copia antigua no deshace lo publicado después, y se trae sin perder lo propio", async () => {
  const c = await aparato("profesora"), p = await configurador(c);
  await cambiar(p, "A-7-02");
  enPublicado("A-7-05").titulo = "otro"; publicado.fragmentos.push({ ...enPublicado("A-7-05"), id: "A-7-99" });
  await p.reload();
  await dice(p, "Más nuevo en lo publicado: 2 fragmentos (A-7-05, A-7-99).");
  await captura(p, "4-mas-nuevo");
  await enviar(p);
  assert.deepEqual((await enviado()).map((e) => e.id), ["A-7-02"]);
  await traer(p).click();
  await aviso(p, "Traído lo más nuevo");
  assert.equal(await semaforo(p).textContent(), "Enviado, pendiente de publicar: 1 fragmento (A-7-02). Dile a Claude «publica el banco».");
});

test("cambiado en los dos sitios: se pregunta, y manda lo que él diga", async () => {
  const c = await aparato("profesora"), p = await configurador(c);
  await cambiar(p, "A-7-02"); await cambiar(p, "A-7-03");
  enPublicado("A-7-02").titulo = "otro";
  await p.reload();
  await dice(p, "Cambiado aquí y también en lo publicado: 1 fragmento (A-7-02)");
  await p.locator("#banco-desfase").waitFor();
  assert.match(await p.locator("#banco-desfase-lista").textContent(), new RegExp(`aquí, ${new Date().getDate()}/`), "la fecha es la del cambio, aunque solo toque el nivel");
  p.contestar = () => false;
  await enviar(p);
  assert.match(p.preguntas[0], /A-7-02/);
  assert.deepEqual((await enviado()).map((e) => e.id), ["A-7-03"]);
  p.contestar = () => true;
  await enviar(p);
  assert.deepEqual((await enviado()).map((e) => e.id), ["A-7-02", "A-7-03"]);
  // En el repositorio aún está el de antes, así que no cuadra con lo que él vio publicado: se avisa y no se aplica
  assert.match(clon().recoger(), /NO se aplican: 1\n  A-7-02/);
});

test("quitar un fragmento se pregunta aparte; vaciar el banco no es quitarlos", async () => {
  const c = await aparato("profesora"), p = await configurador(c);
  await p.evaluate(() => { const b = JSON.parse(localStorage["armonizar.banco"]); b.fragmentos = b.fragmentos.filter((e) => e.id !== "A-7-02"); localStorage["armonizar.banco"] = JSON.stringify(b); });
  await p.reload();
  await dice(p, "Sin enviar, quitados aquí: 1 fragmento (A-7-02).");
  p.contestar = () => false;
  await boton(p).click(); await aviso(p, "No hay nada que enviar");
  p.contestar = () => true;
  await enviar(p);
  assert.equal((await enviado())[0].contenido, null);
  const k = clon(); assert.match(k.recoger("--aplicar"), /A-7-02  SE QUITA/);
  assert.ok(!JSON.parse(k.leer()).fragmentos.some((e) => e.id === "A-7-02"));
  await p.locator("#btn-banco-vaciar").click();
  await dice(p, "Más nuevo en lo publicado: 154 fragmentos");
  assert.equal(await boton(p).isHidden(), true);
  await p.reload(); await dice(p, "Al día");
});

test("un navegador de antes de este cambio: deciden las fechas, y va marcado para mirarlo", async () => {
  const c = await aparato("profesora"), p = await configurador(c);
  await p.evaluate(() => {
    const b = JSON.parse(localStorage["armonizar.banco"]), de = (id) => b.fragmentos.find((e) => e.id === id);
    Object.assign(de("A-7-02"), { nivelManual: 5, titulo: "mío", tocado: "2026-12-29T09:00:00.000Z" });
    Object.assign(de("A-7-03"), { titulo: "viejo", tocado: "2026-01-01T09:00:00.000Z" });
    localStorage["armonizar.banco"] = JSON.stringify(b);
    localStorage.removeItem("armonizar.banco.base"); localStorage.removeItem("armonizar.banco.sellos");
  });
  await p.reload();
  await dice(p, "Sin enviar, con cambios tuyos: 1 fragmento (A-7-02). Más nuevo en lo publicado: 1 fragmento (A-7-03).");
  await enviar(p);
  assert.equal((await enviado())[0].a_ciegas, true);
  assert.match(clon().recoger(), /OJO: A CIEGAS/);
});

test("si se corta, no se pierde ni se duplica; y sin la pieza el Configurador funciona igual", async () => {
  const c = await aparato("profesora"), p = await configurador(c);
  await cambiar(p, "A-7-02");
  for (const averia of ["antes", "despues"]) {
    s.averia = (x) => (x.ruta.endsWith("/enviar_banco") ? averia : null);
    await boton(p).click(); await aviso(p, "No hay conexión");
    await callar(p);
  }
  s.averia = () => null;
  await boton(p).click(); await aviso(p, "Ya está enviado");      // la segunda vez sí había llegado
  await dice(p, "Enviado, pendiente");
  assert.equal(new Set(s.peticiones.filter((x) => x.ruta.endsWith("/enviar_banco")).slice(-2).map((x) => x.cuerpo.p_id)).size, 1);
  const c2 = await aparato(); await c2.route("**/puente-de-mando/**", (r) => r.abort());
  const q = await configurador(c2);
  await dice(q, "Al día");
  await cambiar(q, "A-7-02"); await boton(q).click(); await aviso(q, "No se ha podido enviar");
  assert.deepEqual(q.fallos, []);
});
