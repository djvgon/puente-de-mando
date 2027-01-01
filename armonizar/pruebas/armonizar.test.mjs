// Armonizar con el enganche puesto, en un navegador de verdad y contra una copia de Supabase.
//   ARMONIZAR=$(armonizar/pruebas/preparar.sh) base-de-datos/pruebas/levantar.sh armonizar/pruebas/armonizar.test.mjs
// ARMONIZAR es la carpeta que se prueba: vale también la del colaborador, con sus cambios.
import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { servir } from "../../pieza/pruebas/servidor.mjs";

const { ENTRADA, DATOS, CLAVE, LLAVE = "", ARMONIZAR, NAVEGADOR = "chromium", FOTOS } = process.env;
let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { playwright = createRequire(execFileSync("npm", ["root", "-g"]).toString().trim() + "/")("playwright"); }

let s, navegador;
const abiertos = [];
before(async () => {
  assert.ok(ARMONIZAR, "Falta ARMONIZAR: la carpeta de Armonizar con el enganche");
  // Las dos en la misma web, como en djvgon.github.io
  s = await servir({ ENTRADA, DATOS, LLAVE, carpetas: { "/armonizar/": ARMONIZAR, "/puente-de-mando/": new URL("../../", import.meta.url).pathname } });
  navegador = await playwright[NAVEGADOR].launch();
});
after(async () => { await navegador?.close(); s?.cerrar(); });
afterEach(async () => { s.averia = () => null; await Promise.all(abiertos.splice(0).map((c) => c.close())); });

async function aparato({ metodo = "clave", ...opciones } = {}) {
  const c = await navegador.newContext({ viewport: { width: 1200, height: 900 }, ...opciones });
  c.setDefaultTimeout(15000);
  abiertos.push(c);
  await c.route("**/pieza/configuracion.js", (r) => r.fulfill({ contentType: "text/javascript",
    body: `export default ${JSON.stringify({ direccion: s.origen, llavePublica: "inventada", metodo })}` }));
  return c;
}
async function abrir(c, ruta) {
  const p = await c.newPage();
  p.fallos = [];
  p.on("pageerror", (e) => p.fallos.push(e.message));
  p.quejas = [];                                        // lo que diga la consola, para entender un fallo
  p.on("console", (m) => p.quejas.push(m.text()));
  p.on("requestfailed", (r) => p.quejas.push(`${r.url()}: ${r.failure()?.errorText}`));
  await p.goto(`${s.origen}/armonizar/${ruta}`);
  await p.waitForFunction(() => document.body && !document.querySelector("#puente-aviso p")?.textContent.startsWith("Un momento"));
  return p;
}
const ficha = (filtro) => "#f=" + Buffer.from(JSON.stringify(filtro)).toString("base64url");
const TEMA5 = { modo: "cifrar", leccion: "A-5", n: 2, funciones: "pedir", tonalidades: "dadas", titulo: "Tema 5 · Análisis armónico" };
const RETARDOS = { modo: "contrapunto", leccion: "Co-2", ejercicio: "celula", n: 2, celulas: { tonalidades: ["Do M"] } };

async function entrar(p, alias) {
  const f = p.locator("#puente-barra form, #puente-puerta form");
  await f.locator("[name=correo]").fill(`${alias}@example.com`);
  await f.locator("[name=clave]").fill(CLAVE);
  await f.locator("button").click();
}
const lista = (p) => p.waitForFunction(() => !document.body.classList.contains("sin-entrar")
  && document.querySelector("#partitura svg, #reja svg"));
async function dentroDe(c, alias, ruta) { const p = await abrir(c, ruta); await entrar(p, alias);
  await identificado(p); await lista(p); return p; }
// Quién ha entrado se dice con una barra o, desde el 29-XII-2026, con un círculo que se despliega al pulsarlo.
const cuenta = (p) => p.getByRole("button", { name: /^Tu cuenta/ });
const identificado = (p) => p.locator("#puente-barra").getByText("Practicas como").or(cuenta(p)).waitFor();
const alDia = (p) => p.locator("#puente-barra .cuenta.al_dia").or(p.locator("#puente-barra .caja").getByText(/^(Todo guardado\.|No se ha podido guardar)/)).waitFor({ timeout: 20000 });
const salir = async (p) => { if (await cuenta(p).count()) await cuenta(p).click(); await p.locator("#puente-barra").getByRole("button", { name: "Salir" }).click(); };
const guardada = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("armonizar.ficha"))?.pasada);
const boton = (p, nombre) => p.getByRole("button", { name: nombre });
const comprobar = (p) => boton(p, "Comprobar").click();
const captura = (p, nombre) => FOTOS && p.screenshot({ path: `${FOTOS}/${nombre}.png` });

// Las respuestas buenas del ejercicio que hay delante, pulsando las teclas de la paleta.
async function responder(p, { bien = true } = {}) {
  await p.evaluate((bien) => {
    const g = JSON.parse(localStorage.getItem("armonizar.ficha"));
    const k = Number(/Ejercicio (\d+)/.exec(document.querySelector("#donde-ficha").textContent)[1]) - 1;
    const filtro = Banco.decodificar(g.hash); filtro.nFicha = g.ids.length;
    const e = globalThis.BANCO.find((x) => x.id === g.ids[k]), ej = Banco.ejercicio(e, filtro, k);
    const pulsar = (sel) => document.querySelector(sel).click();
    ej.respuestas.forEach((_, i) => {
      const par = Ejercicios.parejasEn(ej, i, Ejercicios.tonalidadEn(ej, i))[0];
      if (filtro.funciones === "pedir") pulsar(`#paleta-funciones [data-funcion="${Ejercicios.funcionModelo(ej, i)}"]`);
      pulsar(`#paleta-romanos [data-romano="${bien || i ? Ejercicios.gradoDe(ej, par) : "VII"}"]`);
      pulsar(`#paleta [data-id="${par.cifra}"]`);
    });
  }, bien);
}
const cargarBanco = (p) => p.evaluate(async () => { globalThis.BANCO = Banco.leerArchivo(await (await fetch("banco.json")).json()); });
const seguir = (p) => p.locator("#btn-ficha-sig").click();

// El renglón de la pantalla final dice lo que de verdad ha pasado, y cambia solo.
const GUARDADA = "Ficha guardada: no tienes que enviar nada.";
const renglon = (p) => p.locator("[data-como-queda]");
const dice = (p, texto) => renglon(p).getByText(texto, { exact: true }).waitFor();
const acabar = async (p) => { for (let k = 0; k < 2; k++) { await comprobar(p); await seguir(p); } await p.getByText(/Nota:/).waitFor(); };

const acreditaciones = {};
async function mirar(alias, ruta) {
  acreditaciones[alias] ??= fetch(`${ENTRADA}/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json", ...(LLAVE && { apikey: LLAVE }) },
    body: JSON.stringify({ email: `${alias}@example.com`, password: CLAVE }) }).then((r) => r.json());
  const { access_token } = await acreditaciones[alias];
  const r = await fetch(`${DATOS}/${ruta}`, { headers: { authorization: `Bearer ${access_token}`, ...(LLAVE && { apikey: LLAVE }) } });
  assert.ok(r.ok, `${ruta}: ${r.status}`);
  return r.json();
}
const pasada = async (alias, id) => (await mirar(alias, `pasadas?id=eq.${id}&select=*,registros(*)`))[0];
const ultima = async (alias, cual) => (await mirar(alias, `pasadas?aplicacion=eq.armonizar&${cual}&select=*,registros(*)&order=recibida_en.desc&limit=1`))[0];
const fotos = (g) => g.registros.filter((r) => r.tipo === "foto").map((r) => [r.ejercicio, r.intento, r.aciertos === r.total]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const sucesos = (g, tipo) => g.registros.filter((r) => r.tipo === tipo);
const cuadra = async (g) => assert.deepEqual(await mirar("profesora", `notas_que_no_cuadran?pasada_id=eq.${g.id}`), []);

test("una ficha entera: puerta, intentos, listón, y los valores de la fila", async () => {
  const p = await abrir(await aparato(), "analisis.html" + ficha(TEMA5));
  await p.getByText(/^Para (hacer esta ficha, entra con tu cuenta|acceder a (la app|esta aplicación))/).waitFor()
    .catch(async (e) => { throw new Error(`No ha salido la puerta. La página dice: ${await p.locator("body").innerText()}\n${p.quejas.join("\n")}`, { cause: e }); });
  assert.equal(await p.locator(".envoltorio").isVisible(), false);
  await captura(p, "puerta");
  await entrar(p, "ana"); await lista(p); await cargarBanco(p);
  await captura(p, "ficha");
  await responder(p, { bien: false }); await comprobar(p);
  await p.locator("#partitura g[data-campo=romano]").first().click();
  await responder(p); await comprobar(p); await seguir(p);
  await responder(p); await comprobar(p); await seguir(p);
  await p.getByText("Ficha superada").waitFor();
  await p.getByText(GUARDADA).waitFor();
  assert.equal(await p.getByText(/enviar(la)? al profesor/i).count(), 0);
  await alDia(p); await captura(p, "final");
  const g = await pasada("ana", await guardada(p));
  assert.deepEqual([g.titulo, g.lecciones, g.modo, g.tipo, g.repartida, g.version_aplicacion.length, g.filtro],
    [TEMA5.titulo, ["A-5"], "Análisis", "ficha", true, 13, TEMA5]);
  assert.deepEqual(fotos(g), [[1, 1, false], [1, 2, true], [2, 1, true]]);
  assert.deepEqual(sucesos(g, "foto").find((f) => f.ejercicio === 1 && f.intento === 1).datos.notas[0].falla, ["fundamental"]);
  assert.equal(sucesos(g, "ejercicio").length, 2);
  assert.equal(sucesos(g, "solucion").length, 0, "acertarlo todo no es pulsar «Ver la solución»");
  const v = g.valores;
  assert.ok(g.terminada_en);
  assert.deepEqual([v.ALUMNO, v.PRACTICA, v.MODO, v.COMPLETA, v.HECHOS, v.PREVISTOS, v.REINT, v.NOTAFIN], ["", TEMA5.titulo, "Análisis", "sí", 2, 2, 1, "10"]);
  assert.equal(v.CODIGO.split(";").length, 15);
  await cuadra(g);
  assert.deepEqual(p.fallos, []);
});

test("bajo el mínimo: se guarda igual, y se le dice cuánto falta", async () => {
  const p = await dentroDe(await aparato(), "ana", "index.html" + ficha({ ...TEMA5, leccion: "A-7", titulo: "Tema 7 · Análisis armónico" }));
  for (let k = 0; k < 2; k++) { await comprobar(p); await boton(p, "Ver la solución").click(); await seguir(p); }
  await p.getByText("Para que cuente hay que llegar al 9").waitFor();
  await p.getByText("Todavía no has superado la ficha.").waitFor();
  await alDia(p); await captura(p, "bajo-minimo");
  const g = await pasada("ana", await guardada(p));
  assert.deepEqual([g.valores.NOTA, sucesos(g, "solucion").length], ["0", 2]);
  await cuadra(g);
});

test("recargar no borra el primer intento, tampoco en el primer ejercicio ni recargando dos veces", async () => {
  const p = await dentroDe(await aparato(), "ana", "index.html" + ficha(TEMA5));
  const id = await guardada(p);
  await comprobar(p); await alDia(p);
  for (let i = 0; i < 2; i++) { await p.reload(); await lista(p); await p.getByText("tu primer intento se conserva").waitFor(); }
  await captura(p, "retomada");
  assert.equal(await guardada(p), id);
  await cargarBanco(p); await responder(p); await comprobar(p); await seguir(p);
  await p.reload(); await lista(p);
  await p.getByText("vas por el ejercicio 2 de 2").waitFor();
  await cargarBanco(p); await responder(p); await comprobar(p); await seguir(p);
  await p.getByText(/Nota:/).waitFor(); await alDia(p);
  const g = await pasada("ana", id);
  assert.deepEqual(fotos(g), [[1, 1, false], [1, 2, true], [2, 1, true]]);
  assert.equal(sucesos(g, "reanudacion").length, 3);
  assert.equal(g.valores.REINT, 1);
  await cuadra(g);
});

test("ordenador compartido: la ficha a medias de Ana no la ve ni la sigue Cloe", async () => {
  const p = await dentroDe(await aparato(), "ana", "index.html" + ficha(TEMA5));
  const id = await guardada(p);
  await comprobar(p); await seguir(p); await alDia(p);
  await salir(p);
  await p.getByText(/^Para (hacer esta ficha, entra con tu cuenta|acceder a (la app|esta aplicación))/).waitFor();
  await entrar(p, "cloe"); await lista(p); await alDia(p);
  assert.notEqual(await guardada(p), id);
  assert.match(await p.locator("#donde-ficha").textContent(), /1 de 2/);
  assert.equal((await pasada("cloe", await guardada(p))).registros.filter((r) => r.tipo === "foto").length, 0);
  assert.equal(fotos(await pasada("ana", id)).length, 1);
});

test("sin conexión a mitad de ficha: llega entera al volver", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana", "index.html" + ficha(TEMA5));
  await alDia(p); await cargarBanco(p);
  await c.setOffline(true);
  await responder(p); await comprobar(p); await seguir(p); await comprobar(p); await seguir(p);
  await p.locator("#puente-barra").getByText(/Sin conexión/).waitFor();
  await dice(p, "Sin conexión: tus resultados se enviarán cuando vuelvas a abrir Armonizar en este mismo dispositivo.");
  await c.setOffline(false); await alDia(p); await dice(p, GUARDADA);
  const g = await pasada("ana", await guardada(p));
  assert.deepEqual(fotos(g), [[1, 1, true], [2, 1, false]]);
  assert.ok(g.terminada_en); await cuadra(g);
});

test("la pantalla final no dice «Guardada» hasta que la ficha ha llegado", async () => {
  const p = await dentroDe(await aparato(), "ana", "index.html" + ficha(TEMA5)), id = await guardada(p); await alDia(p);
  let soltar; const retenido = new Promise((f) => { soltar = f; });
  s.averia = ({ ruta }) => (ruta.startsWith("/rest/") ? retenido.then(() => null) : null);
  await acabar(p);
  await dice(p, "Guardando tus resultados… No cierres todavía.");
  assert.ok(!(await pasada("ana", id)).terminada_en);
  soltar(); await dice(p, GUARDADA);
  assert.ok((await pasada("ana", id)).terminada_en);
});

test("la misma ficha terminada en dos pestañas: la segunda dice que lo suyo no se ha guardado", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana", "index.html" + ficha(TEMA5));
  await comprobar(p); await alDia(p);
  const q = await abrir(c, "index.html" + ficha(TEMA5)); await lista(q);
  assert.equal(await guardada(q), await guardada(p));
  await seguir(p); await comprobar(p); await seguir(p); await dice(p, GUARDADA);
  await acabar(q);
  await dice(q, "Esta ficha ya la terminaste en otra pestaña: lo de esta no se ha guardado.");
});

test("si la base de datos rechaza la ficha o la sesión ha caducado, la pantalla final manda al aviso de arriba", async () => {
  for (const averia of [
    ({ ruta }) => (/terminar_pasada/.test(ruta) ? { estado: 400, texto: JSON.stringify({ code: "P0001", details: "inventado", message: "no" }) } : null),
    ({ ruta }) => (ruta.startsWith("/rest/") ? { estado: 401, texto: JSON.stringify({ code: "PGRST303", message: "JWT expired" }) }
      : /token/.test(ruta) ? { estado: 400, texto: JSON.stringify({ error_code: "refresh_token_not_found", msg: "no" }) } : null)]) {
    const p = await dentroDe(await aparato(), "blas", "index.html" + ficha(TEMA5)); await alDia(p);
    s.averia = averia;
    await acabar(p); await dice(p, "Tus resultados en esta ficha todavía no están guardados: mira el aviso de arriba.");
    s.averia = () => null;
  }
});

test("si la pieza no carga, o la entrada falla, se practica sin guardar y se dice", async () => {
  const c = await aparato();
  await c.route("**/pieza/1.0.0/puente.js", (r) => r.abort());
  const p = await abrir(c, "index.html" + ficha(TEMA5)); await lista(p);
  await p.getByText("lo que practiques no se guarda").waitFor();
  await captura(p, "sin-pieza");
  for (let k = 0; k < 2; k++) { await comprobar(p); await seguir(p); }
  await p.getByText("Esta práctica no se guarda").waitFor();
  assert.deepEqual(p.fallos, []);

  s.averia = ({ ruta }) => (ruta.startsWith("/auth/") ? { estado: 503, texto: "caído" } : null);
  const q = await abrir(await aparato(), "index.html" + ficha(TEMA5));
  await boton(q, "Practicar sin guardar").click(); await lista(q);
  await comprobar(q); await seguir(q);
  // Al recargar, el visitante sigue la suya; si entra a mitad, se le avisa y decide él
  await q.reload(); await boton(q, "Practicar sin guardar").click(); await lista(q);
  await q.getByText("vas por el ejercicio 2 de 2").waitFor();
  s.averia = () => null;
  await entrar(q, "ana");
  await q.getByText("lo empezaste sin tu cuenta y no se guarda").waitFor();
  assert.match(await q.locator("#donde-ficha").textContent(), /2 de 2/);
  await captura(q, "entra-a-mitad");
  await boton(q, "Empezar de nuevo y guardarlo").click();
  await identificado(q); await lista(q); await alDia(q);
  assert.match(await q.locator("#donde-ficha").textContent(), /1 de 2/);
  assert.ok(await guardada(q));
});

test("con Google se vuelve a la misma ficha, y una versión nueva no la pierde por el camino", async () => {
  const c = await aparato({ metodo: "google" });
  const sesion = await (await fetch(`${ENTRADA}/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json", ...(LLAVE && { apikey: LLAVE }) }, body: JSON.stringify({ email: "ana@example.com", password: CLAVE }) })).json();
  s.averia = ({ ruta, consulta }) => ruta === "/auth/v1/authorize"
    ? { estado: 302, cabeceras: { location: `${consulta.get("redirect_to")}?code=inventado` }, texto: "" }
    : consulta.get("grant_type") === "pkce" ? { estado: 200, cabeceras: { "content-type": "application/json" }, texto: JSON.stringify(sesion) } : null;
  // La página publicada es más nueva que la abierta, justo a la vuelta
  await c.route(/index\.html\?r=/, async (r) => r.request().resourceType() === "fetch"
    ? r.fulfill({ contentType: "text/html", body: "js/version.js?v=20990101-0000" }) : r.continue());
  const p = await abrir(c, "index.html" + ficha(TEMA5));
  await boton(p, "Entrar con Google").click();
  await identificado(p); await lista(p); await alDia(p);
  assert.ok(p.url().endsWith(ficha(TEMA5)), p.url());
  assert.match(await p.locator("#donde-ficha").textContent(), /1 de 2/);
});

test("ayudas, escuchas y controles, también en las ventanas de ayuda", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana", "index.html" + ficha(TEMA5));
  await boton(p, "Escuchar tono").click(); await p.locator("#btn-propuesta").click();
  await p.locator("#partitura .boton-sonar").first().click();
  await p.locator("#instrumento").selectOption("organo");
  await p.locator("#sonar").uncheck();
  for (const [abre, oye] of [["#btn-estructuras", ".btn-sonar"], ["#btn-cifrados", ".btn-sonar"]]) {
    const [v] = await Promise.all([p.waitForEvent("popup"), p.locator(abre).click()]);
    await v.locator(oye).first().click(); await v.close();
  }
  await comprobar(p); await boton(p, "Ver la solución").click(); await seguir(p); await alDia(p);
  const g = await pasada("ana", await guardada(p));
  assert.deepEqual(sucesos(g, "escucha").map((r) => r.datos.cual).sort(), ["acorde", "propuesta", "tono"]);
  assert.deepEqual(sucesos(g, "ayuda").map((r) => r.datos.cual).sort(), ["cifrados", "cifrados_oir", "estructuras", "estructuras_oir"]);
  assert.deepEqual(sucesos(g, "control").map((r) => [r.datos.cual, r.datos.valor]).sort(), [["instrumento", "organo"], ["sonar_al_elegir", false]]);
  const [uno, dos] = sucesos(g, "ejercicio").sort((a, b) => a.ejercicio - b.ejercicio).map((r) => r.datos.controles);
  assert.deepEqual([uno.instrumento, uno.instrumento_de_entrada, dos.instrumento, dos.instrumento_de_entrada], ["piano", true, "organo", false]);
  assert.equal(sucesos(g, "solucion").length, 1);
});

test("Contrapunto: título con su código, solución solo tras comprobar, y la nota cuadra", async () => {
  const p = await dentroDe(await aparato(), "ana", "contrapunto.html" + ficha(RETARDOS));
  for (let k = 0; k < 2; k++) {
    assert.equal(await p.locator("#ver").isVisible(), false);
    const buena = k === 0;
    await p.evaluate((buena) => {
      // La célula entera, con los mandos de verdad
      const m = Contrapunto.celula(), tecla = (key) => document.dispatchEvent(new KeyboardEvent("keydown", { key }));
      const dada = Celulas.dato(m);
      for (let i = 0; i < 6; i++) {
        tecla("ArrowRight");
        const { momento, voz } = Contrapunto.activa();
        if (momento === dada.momento && voz === dada.voz) continue;
        const quiero = Teoria.indice(Teoria.nota(m.momentos[momento][voz])), hay = () => Contrapunto.escrito().momentos[momento][voz];
        tecla("ArrowUp");
        for (let n = 0; n < 60 && Teoria.indice(hay()) !== quiero; n++) tecla(Teoria.indice(hay()) < quiero ? "ArrowUp" : "ArrowDown");
      }
      if (buena) for (const l of m.ligaduras) {
        while (!(Contrapunto.activa().momento === l.desde && Contrapunto.activa().voz === l.voz)) tecla("ArrowRight");
        tecla("l");
      }
    }, buena);
    if (buena) await p.getByLabel(`Poner o quitar la barra de compás delante del momento ${await p.evaluate(() => Contrapunto.celula().barra + 1)}`).click();
    await comprobar(p);
    assert.equal(await p.locator("#ver").isVisible(), true);
    if (!buena) await p.locator("#ver").click();
    await p.locator("#otra").click();
  }
  await p.getByText("Ficha terminada").waitFor();
  await p.getByText(GUARDADA).waitFor(); await alDia(p); await captura(p, "contrapunto-final");
  const g = await ultima("ana", "modo=eq.Contrapunto");
  assert.match(g.titulo, /^Co-2 · Contrapunto · 2 ejercicios · \w{4}$/);
  assert.deepEqual([g.lecciones, g.modo, g.valores.PRACTICA, g.valores.TOTAL], [["Co-2"], "Contrapunto", g.titulo, 2]);
  assert.equal(sucesos(g, "solucion").length, 1);
  assert.deepEqual(fotos(g), [[1, 1, true], [2, 1, false]]);
  assert.equal(g.valores.NOTA, "5");
  await cuadra(g);
  assert.deepEqual(p.fallos, []);
});

// Con la foto va lo que se le daba al alumno. Lo esperado sale de lo que pide la ficha y de lo que se ve ya escrito en la reja.
for (const [ejercicio, celulas, esperado] of [["celula", { dada: "retardada", nivel: "facil" }, { nota_dada: "retardada", nivel: "facil" }],
  ["celula", { dada: "real", nivel: "dificil" }, { nota_dada: "real", nivel: "dificil" }],
  ["cadena", { voz: "alta" }, { voz_dada: "alta" }], ["cadena", {}, { voz_dada: "baja" }]]) {
  test(`Contrapunto guarda lo que se daba: ${ejercicio} ${JSON.stringify(celulas)}`, async () => {
    const p = await dentroDe(await aparato(), "ana", "contrapunto.html" + ficha({ ...RETARDOS, ejercicio, celulas: { ...RETARDOS.celulas, ...celulas } }));
    const id = await p.evaluate(() => Puente.id());
    const escritas = await p.evaluate(() => ["alta", "baja"].filter((v) => Contrapunto.escrito().momentos.some((m) => m[v])));
    assert.equal(escritas.length, 1);
    // Con casillas vacías no hay corrección ni foto: se llenan todas, bien o mal.
    await p.evaluate(() => {
      const tecla = (key) => document.dispatchEvent(new KeyboardEvent("keydown", { key })), { momentos } = Contrapunto.escrito();
      for (let i = 0; i < 2 * momentos.length; i++) {
        tecla("ArrowRight");
        const { momento, voz } = Contrapunto.activa();
        if (!Contrapunto.escrito().momentos[momento][voz]) tecla("ArrowUp");
      }
    });
    await comprobar(p);
    await p.waitForFunction(() => document.querySelector("#ver").checkVisibility()); await alDia(p);
    const [foto] = sucesos(await pasada("ana", id), "foto");
    assert.equal(foto.formato, 2);
    const { voz_dada, nota_dada, nivel } = foto.datos;
    assert.deepEqual(JSON.parse(JSON.stringify({ voz_dada, nota_dada, nivel })), { voz_dada: escritas[0], ...esperado });
    assert.deepEqual(p.fallos, []);
  });
}

// Los retardos se repartieron como Co-1 hasta que Diego numeró las lecciones de Contrapunto.
// El título llega a la hoja: ha de quedar un solo código, también si ya traía el viejo.
for (const [ejercicio, titulo, queda] of [["celula", "Enlace antiguo", "Co-2 · Enlace antiguo"], ["cadena", "Enlace antiguo", "Co-2 · Enlace antiguo"],
  ["celula", "Co-1 · Retardos en casa", "Co-2 · Retardos en casa"]]) {
  test(`un enlace de Contrapunto repartido antes (${ejercicio}, «${titulo}») sigue abriendo Retardos, y se guarda como Co-2`, async () => {
    const p = await dentroDe(await aparato(), "ana", "contrapunto.html" + ficha({ ...RETARDOS, leccion: "Co-1", ejercicio, titulo }));
    const id = await p.evaluate(() => Puente.id() ?? null);
    await comprobar(p); await alDia(p);
    const g = await pasada("ana", id);
    assert.deepEqual([g.titulo, g.lecciones, g.repartida], [queda, ["Co-2"], true]);
    assert.deepEqual(p.fallos, []);
  });
}

test("la práctica libre: el visitante ve el aviso; al alumno se le guarda como ejercicio suelto", async () => {
  const v = await abrir(await aparato(), "index.html"); await lista(v);
  await v.getByText("No has iniciado sesión: lo que practiques no se guarda.").waitFor();
  await captura(v, "libre-visitante");
  await comprobar(v);

  const p = await dentroDe(await aparato(), "cloe", "index.html");
  const antes = (await mirar("cloe", "pasadas?select=id&tipo=eq.ejercicio")).length;
  await boton(p, "Otro ejercicio").click(); await boton(p, "Otro ejercicio").click();
  await comprobar(p); await boton(p, "Ver la solución").click();
  await p.getByText("Ejercicio guardado: no tienes que enviar nada.").waitFor(); await alDia(p);
  assert.equal((await mirar("cloe", "pasadas?select=id&tipo=eq.ejercicio")).length, antes + 1, "pasar de largo no deja pasadas vacías");
  const g = await ultima("cloe", "tipo=eq.ejercicio");
  assert.deepEqual([g.tipo, g.repartida, g.lecciones, !!g.terminada_en], ["ejercicio", false, [], true]);
  await cuadra(g);

  s.averia = ({ ruta }) => (/terminar_pasada/.test(ruta) ? { estado: 400, texto: JSON.stringify({ code: "P0001", details: "inventado", message: "no" }) } : null);
  await boton(p, "Otro ejercicio").click(); await comprobar(p); await boton(p, "Ver la solución").click();
  await dice(p, "Tus resultados en este ejercicio todavía no están guardados: mira el aviso de arriba.");
  s.averia = () => null;

  await p.goto(`${s.origen}/armonizar/contrapunto.html`); await lista(p);
  await p.locator("#otra").click(); await p.locator("#oir").click(); await alDia(p);
  assert.deepEqual([(await ultima("cloe", "tipo=eq.ejercicio")).modo, (await ultima("cloe", "tipo=eq.ejercicio")).tipo], ["Contrapunto", "ejercicio"]);
  assert.deepEqual((await ultima("cloe", "tipo=eq.ejercicio")).lecciones, ["Co-2"]);
});

test("el configurador ya no pide los datos del formulario y sigue dando la dirección de la ficha", async () => {
  const p = await abrir(await aparato(), "configurar.html");
  assert.equal(await p.getByText(/formulario/i).count(), 0);
  await p.locator("#btn-ficha").click();
  assert.match(await p.locator("#ficha-direccion").inputValue(), /\.html#f=[\w-]+$/);
  await captura(p, "configurador");
  assert.deepEqual(p.fallos, []);
});

// A ciegas: cualquier cosa que un alumno pueda responder la tiene que aceptar la base de datos.
// Los enlaces de A-13 y A-14 son como los repartidos antes del 28/12/2026: Armonizar los lleva a A-19 y A-20.
for (const [modo, leccion, resto] of [["cifrar", "A-13", { funciones: "pedir", tonalidades: "pedir" }], ["cifrar", "A-14", { tonalidades: "oculta" }],
  ["audicion", "A-9", { funciones: "pedir" }], ["armonizar", "A-13", { funciones: "dadas", tonalidades: "pedir" }],
  ["soprano", "A-8", { funciones: "pedir" }], ["soprano", undefined, { titulo: undefined }]]) {
  test(`a ciegas: ${modo} ${leccion ?? "de varios temas"}`, async () => {
    const p = await dentroDe(await aparato(), "ana", "index.html" + ficha({ modo, leccion, n: 3, titulo: `${leccion} a ciegas`, ...resto }));
    await p.locator("#sonar").uncheck();
    const n = Number(/de (\d+)/.exec(await p.locator("#donde-ficha").textContent())[1]);
    for (let k = 0; k < n; k++) {
      for (let intento = 0; intento < 2; intento++) {
        await p.evaluate(() => {
          for (let i = 0; i < 90; i++) {
            const t = [...document.querySelectorAll(".paleta-caja.destacada .tecla:not(.tecla-borrar)")].filter((b) => !b.disabled);
            if (!t.length) break;
            t[Math.floor(Math.random() * t.length)].click();
            if (Math.random() < 0.6) document.dispatchEvent(new KeyboardEvent("keydown", { key: Math.random() < 0.5 ? "ArrowRight" : "ArrowDown" }));
          }
        });
        await comprobar(p);
        if (!(await p.locator("#btn-solucion").count()) || intento === 1) break;
        // Se avisa a la casilla directamente: a veces la etiqueta de una técnica («I arpegiado») le tapa el centro.
        await p.locator("#partitura g[data-campo=cifra]").first().dispatchEvent("click");
      }
      await seguir(p);
    }
    await p.getByText(/Nota:/).waitFor(); await alDia(p);
    assert.equal(await p.locator("#puente-barra").getByText("No se ha podido guardar").count(), 0);
    const g = await pasada("ana", await guardada(p));
    assert.ok(g.terminada_en); assert.ok(g.lecciones.length >= 1); assert.ok(g.titulo);
    await cuadra(g);
    assert.deepEqual(p.fallos, []);
  });
}

test("en el móvil la barra deja sitio al ejercicio", async () => {
  const { viewport, userAgent, deviceScaleFactor, hasTouch } = playwright.devices["iPhone 13"];
  const p = await dentroDe(await aparato({ viewport, userAgent, deviceScaleFactor, hasTouch }), "ana", "index.html" + ficha(TEMA5));
  await alDia(p); await captura(p, "movil");
  const caja = await p.locator("#puente-barra").boundingBox();
  assert.ok(caja.height < 140, `la barra ocupa ${caja.height}`);
  assert.ok(caja.x >= 0 && caja.x + caja.width <= viewport.width, "la barra no se sale por los lados");
});

// Que no salgan siempre los mismos (1-I-2027). Se salta con una versión de Armonizar que todavía no lo lleva.
const SIN_VISTOS = !ARMONIZAR || !readFileSync(`${ARMONIZAR}/js/puente.js`, "utf8").includes("vistos") && "esta versión todavía elige al azar";
const tocaron = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("armonizar.ficha")).ids);
// Hace la ficha entera en un aparato nuevo, como quien cambia del móvil al ordenador, y dice qué fragmentos le tocaron.
async function hacer(alias, filtro, { entrada = entrar } = {}) {
  const c = await aparato(), p = await abrir(c, "index.html" + ficha(filtro));
  await entrada(p, alias); await identificado(p); await lista(p);
  const ids = await tocaron(p);
  for (const _ of ids) { await comprobar(p); await seguir(p); }
  await dice(p, GUARDADA); assert.deepEqual(p.fallos, []); await c.close();
  return ids;
}
// A-10 tiene catorce fragmentos: con fichas de cinco, la tercera ya ha de repetir uno.
const DE_CINCO = { modo: "cifrar", leccion: "A-10", n: 5, titulo: "Tema 10 · Análisis armónico" };

test("no repite un fragmento hasta haberlos dado todos; después, el que vio hace más tiempo", { skip: SIN_VISTOS }, async () => {
  const cerrados = JSON.parse(readFileSync(`${ARMONIZAR}/banco.json`, "utf8")).fragmentos.filter((e) => e.leccion === "A-10" && e.cerrado && e.bajo).length;
  assert.equal(cerrados, 14, "ha cambiado el banco: hay que rehacer las cuentas de esta prueba");
  const a = await hacer("ana", DE_CINCO), b = await hacer("ana", DE_CINCO), c = await hacer("ana", DE_CINCO);
  assert.equal(new Set([...a, ...b, ...c.slice(0, 4)]).size, 14);
  assert.ok(a.includes(c[4]), "el primero que repite es de la primera ficha");
  const d = await hacer("ana", DE_CINCO);
  assert.deepEqual([...d.slice(0, 4)].sort(), a.filter((x) => x !== c[4]).sort());
  assert.ok(b.includes(d[4]));
});

test("lo visto en otro tipo de ejercicio va detrás de lo nuevo y delante de lo ya hecho en este", { skip: SIN_VISTOS }, async () => {
  const bajo = { ...DE_CINCO, modo: "armonizar", titulo: "Tema 10 · Armonización de bajo" };
  const analizados = await hacer("cloe", DE_CINCO), x = await hacer("cloe", bajo), y = await hacer("cloe", bajo), z = await hacer("cloe", bajo);
  const nuevos = [...x, ...y.slice(0, 4)];
  assert.equal(new Set([...nuevos, ...analizados]).size, 14, "primero, los nueve que no había visto");
  assert.deepEqual([y[4], ...z.slice(0, 4)].sort(), [...analizados].sort(), "después, los cinco que solo había analizado");
});

test("abrir una ficha sin comprobar nada no cuenta como haber visto sus fragmentos", { skip: SIN_VISTOS }, async () => {
  const p = await dentroDe(await aparato(), "blas", "index.html" + ficha(DE_CINCO));
  await comprobar(p); await alDia(p);
  const [primero] = await tocaron(p);
  const v = await p.evaluate(() => Puente.vistos("cifrar"));
  assert.deepEqual(Object.keys(v).filter((id) => id.startsWith("A-10-")), [primero]);   // de otro tema ya ha hecho, en otras pruebas
});

test("si no se puede saber qué ha visto, o tarda, la ficha sale igual, al azar", { skip: SIN_VISTOS }, async () => {
  for (const averia of ["antes", { estado: 500, texto: "no" }, new Promise((f) => setTimeout(f, 6000, null))]) {
    const c = await aparato();
    s.averia = ({ ruta }) => (ruta.endsWith("/pasadas") ? averia : null);
    const desde = Date.now(), p = await dentroDe(c, "ana", "index.html" + ficha(DE_CINCO));
    assert.equal((await tocaron(p)).length, 5);
    assert.ok(Date.now() - desde < 5500, `ha tardado ${Date.now() - desde} ms`);
    assert.deepEqual(p.fallos, []);
    s.averia = () => null; await c.close();
  }
});

test("al profesor que practica le cuenta lo suyo, y no lo de sus alumnos", { skip: SIN_VISTOS }, async () => {
  const docente = async (p) => { const f = p.locator("#puente-puerta form");
    await f.locator("[name=correo]").fill("docente@murciaeduca.es"); await f.locator("[name=clave]").fill(CLAVE); await f.locator("button").click(); };
  const suyos = await hacer("docente", DE_CINCO, { entrada: docente });
  await hacer("clase.alba", DE_CINCO);
  const p = await abrir(await aparato(), "index.html" + ficha(DE_CINCO));
  await docente(p); await identificado(p); await lista(p);
  assert.deepEqual(Object.keys(await p.evaluate(() => Puente.vistos("cifrar"))).sort(), [...suyos].sort());
});
