// El camino contra una copia de Supabase: quién lo ve, qué enseña y cómo lo lleva el profesor.
//   base-de-datos/pruebas/levantar.sh camino/pruebas/camino.test.mjs      NAVEGADOR=webkit|firefox
import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { servir } from "../../pieza/pruebas/servidor.mjs";

const { ENTRADA, DATOS, CLAVE, PG, FOTOS, NAVEGADOR = "chromium" } = process.env;
let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { playwright = createRequire(execFileSync("npm", ["root", "-g"]).toString().trim() + "/")("playwright"); }
const dentro = (sql) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"], { input: sql }).toString().trim();

let s, navegador;
const abiertos = [];
before(async () => { s = await servir({ ENTRADA, DATOS }); navegador = await playwright[NAVEGADOR].launch(); });
after(async () => { await navegador?.close(); s?.cerrar(); });
afterEach(async () => { s.averia = () => null; dentro("delete from public.caminos"); await Promise.all(abiertos.splice(0).map((c) => c.close())); });

const DOCENTE = "docente@murciaeduca.es", de = (alias) => `clase.${alias}@example.com`;
const grupoDe = (nombre) => dentro(`select g.id from public.grupos g join privado.personas p on p.codigo = g.profesor where p.correo = '${DOCENTE}' and g.nombre = '${nombre}'`);
const abrirCamino = (nombre, empieza, va) => dentro(`insert into public.caminos (grupo_id, empieza, va) values (${grupoDe(nombre)}, ${empieza}, ${va})`);

async function abrir(donde, { viewport = { width: 390, height: 844 } } = {}) {
  const c = await navegador.newContext({ viewport });
  abiertos.push(c);
  await c.addInitScript((conf) => { globalThis.CONFIGURACION_DE_PRUEBAS = conf; }, { direccion: s.origen, llavePublica: "inventada", metodo: "clave" });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.fallos = [];
  p.on("pageerror", (e) => p.fallos.push(e.message));
  await p.goto(`${s.origen}/${donde}`);
  return p;
}
async function entrar(p, correo) {
  await p.locator("[name=correo]").fill(correo);
  await p.locator("[name=clave]").fill(CLAVE);
  await p.locator("form button").first().click();
}
const enElCamino = async (p) => { await p.waitForURL(/\/camino\/$/); await p.locator(".p").first().waitFor(); };
const paradas = (p) => p.locator("[data-f]").evaluateAll((l) => l.map((b) => `${b.dataset.f}${b.className.replace("p", "").replace(" sel", "")}`));
const foto = (p, nombre) => FOTOS && p.screenshot({ path: `${FOTOS}/${nombre}.png` });

// Una ficha terminada con su nota, y una práctica de reglas con todo acertado, como las guardan Armonizar y los cuestionarios.
const ficha = (correo, tema, modo, nota) => dentro(`insert into public.pasadas (id, codigo, aplicacion, version_aplicacion, tipo, repartida, modo, titulo, lecciones, fragmentos, empezada_en, terminada_en, formato, valores)
  select gen_random_uuid(), codigo, 'armonizar', 'p', 'ficha', true, '${modo}', 'x', '{A-${tema}}', '{a}', now(), now(), 1, '{"NOTA":"${nota}"}' from privado.personas where correo = '${correo}'`);
const practica = (correo, id, tipo, n) => dentro(`with p as (insert into public.pasadas (id, codigo, aplicacion, version_aplicacion, tipo, repartida, modo, titulo, lecciones, filtro, fragmentos, empezada_en, terminada_en, formato, valores)
    select gen_random_uuid(), codigo, 'reglas', 'p', 'ficha', false, 'Reglas de escritura', 'x', '{A-4}', '{"practica":"${id}"}', array(select g::text from generate_series(1, ${n}) g), now(), now(), 1, '{"aciertos":1,"total":1}' from privado.personas where correo = '${correo}' returning id, codigo)
  insert into public.registros (id, pasada_id, codigo, aplicacion, version_aplicacion, tipo, ejercicio, intento, fragmento, segundos, aciertos, total, ocurrido_en, formato, datos)
    select gen_random_uuid(), p.id, p.codigo, 'reglas', 'p', 'foto', n, 1, n::text, n, 1, 1, now(), 1, jsonb_build_object('acorde', 'Y·DoM·72-67-60-48', 'tipo', '${tipo}', 'marcada', '${tipo}') from p, generate_series(1, ${n}) n`);

test("con el camino cerrado, todo sigue como siempre", async () => {
  const p = await abrir("reglas/");
  await entrar(p, de("alba"));
  await p.getByText("Practicas como").waitFor();
  await p.waitForLoadState("networkidle");
  assert.match(p.url(), /\/reglas\/$/);
  assert.equal(await p.locator(".pestanas a").count(), 3);
  await p.goto(`${s.origen}/camino/`);              // ni yendo a propósito
  await p.waitForURL(/\/reglas\/#inicio$/);
  assert.deepEqual(p.fallos, []);
});

test("con el camino abierto, entra en él desde la dirección de siempre; un enlace a un cuestionario va a su cuestionario", async () => {
  abrirCamino("A3-1", 7, 7);
  const p = await abrir("reglas/");
  await entrar(p, de("bruno"));
  await enElCamino(p);
  assert.deepEqual(await paradas(p), ["7-0 s", "7-1 g", "7-2 g", "7-3 g"]);
  assert.deepEqual(await p.locator("[data-g]").evaluateAll((l) => l.map((b) => b.dataset.g)), ["Y", "M", "XS", "XN"]);      // el orden de Diego: el acorde y la melodía, antes de enlazar
  await p.click('[data-f="7-0"]');
  assert.equal(await p.locator("#dialogo a.ir").getAttribute("href"), "https://djvgon.github.io/armonizar/f.html?c=a33-cifrar");
  await p.click("#dialogo .x");
  await p.click("#suelto");
  await p.waitForURL(/\/reglas\/#inicio$/);          // las tres pestañas, sin que lo devuelva
  await p.locator(".grupo").first().waitFor();
  await p.getByText("Practicas como").waitFor();
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));      // «Inicio» y las tres, en un móvil
  await foto(p, "pestanas");
  await p.click(".pestanas a:first-child");
  await enElCamino(p);
  await p.goto(`${s.origen}/reglas/#cruce`);
  await p.locator('[data-empezar="cruce"]').waitFor();
  await p.waitForLoadState("networkidle");
  assert.match(p.url(), /#cruce$/);
  const q = await abrir("reglas/");                  // otro grupo de A3, sin abrir
  await entrar(q, de("gala"));
  await q.getByText("Practicas como").waitFor();
  await q.waitForLoadState("networkidle");
  assert.match(q.url(), /\/reglas\/$/);
  assert.deepEqual([p.fallos, q.fallos], [[], []]);
});

test("cada cosa hecha se ve: color, por debajo del mínimo, esfinge, y el tema siguiente al superar las cuatro", async () => {
  abrirCamino("A3-1", 7, 7);
  const yo = de("celia");
  ficha(yo, 7, "Análisis", "9,5"); ficha(yo, 7, "Armonización de bajo", "7,2");
  practica(yo, "incompleto", "incompleto", 10); practica(yo, "jefe", "incompleto", 15);
  const p = await abrir("camino/");
  await p.locator("[name=correo]").waitFor();
  await foto(p, "puerta");
  await entrar(p, yo);
  await enElCamino(p);
  assert.deepEqual(await paradas(p), ["7-0 v", "7-1 a", "7-2 s", "7-3 g"]);
  assert.match(await p.locator('[data-g="Y"]').getAttribute("aria-label"), /1 de 6 cuestionarios, esfinge vencida/);
  await foto(p, "movil");
  await p.click('[data-v="logros"]');
  assert.equal(await p.locator(".vitrina .v").count(), 1);
  await foto(p, "logros");
  await p.click('[data-v="inicio"]');
  for (const [modo, nota] of [["Armonización de bajo", "9"], ["Armonización de soprano", "10"], ["Audición", "3"]]) ficha(yo, 7, modo, nota);     // la audición no tiene mínimo
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));      // vuelve a la página
  await p.locator('[data-f="8-0"].s').waitFor();
  assert.deepEqual(await paradas(p), ["7-0 v", "7-1 v", "7-2 v", "7-3 v", "8-0 s", "8-1 g", "8-2 g", "8-3 g"]);
  assert.deepEqual(p.fallos, []);
});

test("lo que se contesta en un cuestionario aparece al volver, y se vuelve al camino", async () => {
  abrirCamino("A3-1", 7, 8);
  const p = await abrir("reglas/");
  await entrar(p, de("david"));
  await enElCamino(p);
  await p.locator('[data-g="Y"]').evaluate((b) => b.click());
  await p.click('#dialogo a[href$="#cruce"]');
  await p.click('[data-empezar="cruce"]');
  await p.locator("[data-respuesta]").first().click();
  await p.waitForFunction(() => puente.estado.pendientes === 0);
  await p.goBack(); if (!/camino/.test(p.url())) await p.goBack();
  await enElCamino(p);
  await p.goto(`${s.origen}/reglas/#cruce`);
  await p.click(".volver a");
  await enElCamino(p);
  assert.deepEqual(p.fallos, []);
});

test("sin conexión sale lo último que se supo, y al cerrarlo el profesor se vuelve a las tres pestañas", async () => {
  abrirCamino("A3-1", 7, 7);
  const p = await abrir("camino/");
  await entrar(p, de("emma"));
  await enElCamino(p);
  await p.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith("camino-1.")));
  s.averia = () => "antes";
  await p.reload();
  await enElCamino(p);
  s.averia = () => null;
  dentro("delete from public.caminos");
  await p.goto(`${s.origen}/reglas/`);
  await p.waitForURL(/\/reglas\/#inicio$/);
  await p.waitForFunction(() => document.querySelectorAll(".pestanas a").length === 3);
  assert.equal(await p.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("camino-1."))), false);
  assert.deepEqual(p.fallos, []);
});

test("el profesor lo abre, lo mueve y lo cierra; solo en A3", async () => {
  const p = await abrir("profesor/", { viewport: { width: 1280, height: 800 } });
  await entrar(p, DOCENTE);
  await p.getByRole("heading", { name: "A3-1", level: 2 }).waitFor();
  const mandos = p.locator(".camino-del-grupo");
  assert.equal(await mandos.count(), 3);             // A3-1, A3-2 y el de pruebas; A4, no
  const suyo = p.locator("section", { has: p.getByRole("heading", { name: "A3-1", level: 2 }) }).locator(".camino-del-grupo");
  const hay = () => dentro(`select empieza || '-' || va from public.caminos where grupo_id = ${grupoDe("A3-1")}`);
  await suyo.locator("select").selectOption("7");
  await suyo.getByRole("button", { name: "Abrir el camino" }).click();
  await suyo.getByText("Abierto: ya es").waitFor();
  assert.equal(hay(), "7-7");
  await suyo.locator("select").first().selectOption("8");
  await suyo.getByText("Guardado.").waitFor();
  assert.equal(hay(), "7-8");
  await suyo.scrollIntoViewIfNeeded();
  await foto(p, "profesor");
  await suyo.getByRole("button", { name: "Cerrar el camino" }).click();
  await suyo.getByText("Cerrado: vuelven").waitFor();
  assert.equal(hay(), "");
  assert.deepEqual(p.fallos, []);
});

test("un alumno no puede abrir ni mover un camino, ni ver la tabla", async () => {
  abrirCamino("A3-1", 7, 7);
  const p = await abrir("camino/");
  await entrar(p, de("felix"));
  await enElCamino(p);
  const r = await p.evaluate(async (g) => [await puente.pedir("rpc/poner_camino", { p_grupo_id: g, p_empieza: 5, p_va: 12 }), await puente.pedir("caminos?select=*")], Number(grupoDe("A3-1")));
  assert.equal(r[0].fin, "rechazo");
  assert.deepEqual(r[1].datos, []);
  assert.equal(dentro("select va from public.caminos"), "7");
});

test("en el portátil, la parada elegida sale al lado y nada se sale de la pantalla", async () => {
  abrirCamino("A3-1", 7, 9);
  const p = await abrir("camino/", { viewport: { width: 1280, height: 800 } });
  await entrar(p, de("alba"));
  await enElCamino(p);
  await p.locator("#panel a.ir").waitFor();
  assert.equal(await p.locator(".p.s").getAttribute("data-f"), "9-0");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await foto(p, "portatil");
  await p.locator('[data-g="XN"]').evaluate((b) => b.click());
  assert.equal(await p.locator("#panel .fila").count(), 7);              // seis cuestionarios y su esfinge
});
