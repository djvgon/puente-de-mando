// Los cuestionarios contra una copia de Supabase: se entra, se guarda, vuelve en otro aparato y lo ve el profesor.
//   base-de-datos/pruebas/levantar.sh reglas/pruebas/registro.test.mjs      NAVEGADOR=webkit|firefox
import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { servir } from "../../pieza/pruebas/servidor.mjs";
import { ERRORES } from "../acordes.js";
import { DESCANSAR, mejorTramo } from "../practica.js";
import { crearMemoria, dominio, paraRepasar, reglaDe } from "../repaso.js";

const { ENTRADA, DATOS, CLAVE, PG, BUZON, NAVEGADOR = "chromium" } = process.env;
let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { playwright = createRequire(execFileSync("npm", ["root", "-g"]).toString().trim() + "/")("playwright"); }
const dentro = (sql) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"], { input: sql }).toString().trim();
const json = (sql) => JSON.parse(dentro(sql));

let s, navegador;
const abiertos = [];
before(async () => { s = await servir({ ENTRADA, DATOS }); navegador = await playwright[NAVEGADOR].launch(); });
after(async () => { await navegador?.close(); s?.cerrar(); });
afterEach(async () => { s.averia = () => null; await Promise.all(abiertos.splice(0).map((c) => c.close())); });

async function abrir({ donde = "reglas/", metodo = "clave", enPreparacion = [] } = {}) {
  const c = await navegador.newContext();
  abiertos.push(c);
  await c.addInitScript((conf) => { globalThis.CONFIGURACION_DE_PRUEBAS = conf; }, { direccion: s.origen, llavePublica: "inventada", metodo, enPreparacion });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.fallos = [];
  p.on("pageerror", (e) => p.fallos.push(e.message));
  await conChuleta(p);
  await p.goto(`${s.origen}/${donde}`);
  return p;
}
async function entrar(p, correo) {
  await p.locator("[name=correo]").fill(correo);
  await p.locator("[name=clave]").fill(CLAVE);
  await p.locator("form button").first().click();
  await p.getByText("Practicas como").waitFor();
}
const alDia = (p) => p.waitForFunction(() => puente.estado.pendientes === 0 && puente.estado.guardado === "al_dia", null, { timeout: 25000 });
const codigoDe = (correo) => dentro(`select codigo from privado.personas where correo = '${correo}'`);
const fotosDe = (correo) => json(`select coalesce(json_agg(r order by r.ocurrido_en, r.ejercicio), '[]') from public.registros r where aplicacion = 'reglas' and codigo = '${codigoDe(correo)}'`);

// Contesta mirando el acorde que se acaba de dibujar: el tipo lo sabe el motor, y aquí se lee de lo que dice el globo.
// Se contesta hasta que la página dice basta: al lograrlo, o tras cuarenta preguntas. Devuelve cuántas han sido.
const fallando = (suya) => (i, es) => (i % 2 && es === suya ? "correcto" : suya);       // una de cada dos, mal a propósito: que no se abra por suerte
async function vuelta(p, elegir) {
  let i = 0;
  for (; !(await p.locator(".final").count()); i++) {
    await p.locator(`[data-respuesta="${elegir(i, await p.evaluate(() => chuleta.tipo))}"]`).click();
    if (await p.locator("[data-falta]").count()) await p.locator("[data-falta]").nth(1).click();
    else if (await p.locator(".senalar").count()) { for (const v of [0, 3]) await p.click(`.voces [data-tocar="${v}"]`); await p.click("[data-comprobar]"); }
    await p.click("[data-seguir]");
  }
  return i;
}
// Da por hechas prácticas enteras y perfectas, como si las hubiera guardado la página hace unos días.
function hecha(correo, practica, tipos, hace, fallos = [0]) {      // `fallos`: en qué ejercicios se dice que está bien, y no
  dentro(`with p as (insert into public.pasadas (id, codigo, aplicacion, version_aplicacion, tipo, repartida, modo, titulo, lecciones, filtro, fragmentos, empezada_en, terminada_en, formato, valores)
      values (gen_random_uuid(), '${codigoDe(correo)}', 'reglas', 'p', 'ficha', false, 'Reglas de escritura', 'Reglas de escritura · x', '{A-4}', '{"practica":"${practica}"}', array(select g::text from generate_series(1, ${tipos.length}) g), now() - interval '${hace}', now() - interval '${hace}', 1, '{"aciertos":1,"total":1}') returning id, codigo)
    insert into public.registros (id, pasada_id, codigo, aplicacion, version_aplicacion, tipo, ejercicio, intento, fragmento, segundos, aciertos, total, ocurrido_en, formato, datos)
      select gen_random_uuid(), p.id, p.codigo, 'reglas', 'p', 'foto', n, 1, n::text, n, (n not in (${fallos}))::int, 1, now() - interval '${hace}' + n * interval '1 second', 1, jsonb_build_object('acorde', 'Y·DoM·72-67-60-48', 'tipo', t, 'marcada', case when n in (${fallos}) then 'correcto' else t end)
      from p, unnest(array['${tipos.join("','")}']) with ordinality u(t, n)`);
}
const quince = (t) => [...Array(10).fill(t), ...Array(5).fill("correcto")];
const ALBA = "clase.alba@example.com", BRUNO = "clase.bruno@example.com", HECTOR = "clase.hector@example.com", DAVID = "clase.david@example.com", DOCENTE = "docente@murciaeduca.es";

test("se entra, cada respuesta queda guardada y vuelve en otro aparato", async () => {
  const p = await abrir({ donde: "reglas/#cruce" });
  await entrar(p, ALBA);
  await p.click('[data-empezar="cruce"]');
  const n = await vuelta(p, fallando("cruce"));
  await alDia(p);
  const fotos = fotosDe(ALBA);
  assert.equal(fotos.length, n); assert.ok(n >= DESCANSAR);
  const bien = fotos.map((f) => f.aciertos === 1), dice = mejorTramo(bien, 10);
  for (const f of fotos) { assert.equal(f.datos.tipo === f.datos.marcada, f.aciertos === 1); assert.match(f.datos.acorde, /^Y·/); }
  assert.deepEqual(json(`select json_build_array(titulo, lecciones, filtro, terminada_en is not null, repartida, valores) from public.pasadas where id = '${fotos[0].pasada_id}'`),
    ["Reglas de escritura · Voces cruzadas", ["A-4"], { practica: "cruce" }, true, false, { aciertos: bien.filter(Boolean).length, total: n }]);
  assert.equal(dentro("select count(*) from public.errores where aplicacion = 'reglas'"), "0");

  const otro = await abrir();
  await entrar(otro, ALBA);
  await otro.locator('a[href="#cruce"] .candado[src*="amarillo"]').waitFor();
  await otro.click('a[href="#cruce"]');
  await otro.getByText(`Tu mejor marca: ${dice} de 10`).waitFor();
  assert.deepEqual([...p.fallos, ...otro.fallos], []);
});

test("los enlaces se guardan igual, y cuentan para su regla en el semáforo y en el repaso", async () => {
  const correo = "clase.emma@example.com", p = await abrir({ donde: "reglas/#seguidas-coro" });
  await entrar(p, correo);
  await p.click('[data-empezar="seguidas-coro"]');
  const n = await vuelta(p, (i) => ["octavas_seguidas", "quintas_seguidas"][i % 2]);
  await alDia(p);
  const fotos = fotosDe(correo);
  assert.equal(fotos.length, n);
  for (const f of fotos) assert.match(f.datos.acorde, /^XN·coro·/);
  assert.equal(dentro("select count(*) from public.errores where aplicacion = 'reglas'"), "0");
  assert.deepEqual(json(`select json_agg(distinct privado.concepto_de(datos)) from public.registros where codigo = '${codigoDe(correo)}' and aplicacion = 'reglas' and datos ->> 'tipo' <> 'correcto'`), ["seguidas"]);
  // Acertar el error y señalar otras voces es un fallo, y así queda guardado.
  for (const f of fotos) assert.equal(f.aciertos === 1, f.datos.tipo === f.datos.marcada && f.datos.senaladas !== false);
  assert.ok(fotos.some((f) => f.datos.tipo === f.datos.marcada && f.datos.tipo !== "correcto"));
  hecha(correo, "directas-piano", quince("quinta_directa"), "9 days");
  const otro = await abrir();
  await entrar(otro, correo);
  await otro.locator('a[href="#directas-piano"] .candado[src*="verde"]').waitFor();
  assert.equal(await otro.locator("details.grupo[open] summary b").textContent(), "XN", "quien ya ha empezado los enlaces los ve abiertos");
  assert.equal(await otro.locator('a[href="#directas-coro"] .candado[src*="gris"]').count(), 1);
  await otro.locator(".repaso").getByText("Quintas y octavas directas").waitFor();
  assert.deepEqual([...p.fallos, ...otro.fallos], []);
});

test("las XS también: la mezclada, y las notas tendenciales sin encontrar", async () => {
  const correo = "clase.ines@example.com", antes = 45;
  for (const [c, t] of [["comunes", "comun_perdida"], ["cercanas", "salto"], ["tendenciales", "sin_resolver"]]) hecha(correo, c, quince(t), "1 minute");       // sus tres candados
  const p = await abrir({ donde: "reglas/#jefe-xs" });
  await entrar(p, correo);
  await p.click('[data-empezar="jefe-xs"]');
  const tipos = ["comun_perdida", "salto", "sin_resolver", "duplicada"];
  let hechas = 0;
  for (let i = 0; !(await p.locator(".final").count()); i++, hechas++) {
    await p.click(`[data-respuesta="${tipos[i % 4]}"]`);
    if (await p.locator(".senalar").count()) { for (const v of [0, 1]) await p.click(`.voces [data-tocar="${v}"]`); await p.click("[data-comprobar]"); }
    await p.click("[data-seguir]");
  }
  await p.locator(".final").waitFor(); await alDia(p);
  await p.evaluate(() => { location.hash = "tendenciales"; }); await p.click('[data-empezar="tendenciales"]');
  await p.locator(".toque").first().waitFor();
  for (; !(await p.locator(".final").count()); hechas++) {
    if (await p.locator("[data-respuesta]").count()) await p.click('[data-respuesta="correcto"]');
    else { for (const n of [0, 4]) await p.locator(`.toque[data-tocar="${n}"]`).focus().then(() => p.keyboard.press("Enter")); await p.click("[data-comprobar]"); }
    await p.click("[data-seguir]");
  }
  await p.locator(".final").waitFor(); await alDia(p);
  assert.equal(dentro("select count(*) from public.errores where aplicacion = 'reglas'"), "0");
  const fotos = fotosDe(correo).slice(antes), perdidas = fotos.filter((f) => f.datos.senaladas === false && f.datos.tipo === "correcto");
  assert.equal(fotos.length, hechas); for (const f of fotos) assert.match(f.datos.acorde, /^XS·(piano|coro)·/);
  assert.ok(perdidas.length && perdidas.every((f) => f.aciertos === 0));
  // El registro y la página reparten las respuestas entre las reglas de la misma manera.
  const suyas = json(`select json_agg(json_build_array(datos, privado.concepto_de(datos))) from public.registros where codigo = '${codigoDe(correo)}' and aplicacion = 'reglas' and tipo = 'foto'`);
  for (const [datos, regla] of suyas) assert.equal(regla, reglaDe(datos) ?? "correcto");
  assert.deepEqual(p.fallos, []);
});

// Para poder contestar bien: la página dice, solo aquí, qué acorde acaba de sacar.
const conChuleta = (p) => p.route("**/reglas/practica.js", async (r) => {
  const de = await r.fetch(), texto = await de.text();
  assert.ok(texto.includes("actual = {"));
  await r.fulfill({ response: de, body: texto.replace("actual = {", "actual = globalThis.chuleta = {") });
});
async function contestar(p, bien, senalada = true) {
  const { tipo, voces } = await p.evaluate(() => chuleta);
  await p.click(bien || !senalada ? `[data-respuesta="${tipo}"]` : `[data-respuesta]:not([data-respuesta="${tipo}"])`);
  if (await p.locator("[data-falta]").count()) await p.click(`[data-falta="${await p.evaluate((si) => { const [, dos, tres] = chuleta.triada.grados, n = (g) => ["do", "re", "mi", "fa", "sol", "la", "si"][g.letra] + ({ "-1": "♭", 1: "♯" }[g.alteracion] ?? ""); return n(si ? tres : dos); }, senalada)}"]`);
  else if (await p.locator(".senalar").count()) { for (const v of senalada ? voces : [(voces[0] + 1) % 4]) await p.click(`.voces [data-tocar="${v}"]`); await p.click("[data-comprobar]"); }
}
const guardada = (correo, practica) => json(`select json_build_array(cardinality(fragmentos), terminada_en is not null, valores) from public.pasadas where aplicacion = 'reglas' and codigo = '${codigoDe(correo)}' and filtro ->> 'practica' = '${practica}'`);

test("dos fallos al principio no impiden abrir el candado, y así lo cuentan la página, el registro y el profesor", async () => {
  const correo = "clase.jaime@example.com", p = await abrir({ donde: "reglas/" });
  await p.goto(`${s.origen}/reglas/#tesitura`); await p.reload();
  await entrar(p, correo);
  await p.click('[data-empezar="tesitura"]');
  for (let i = 0; i < 11; i++) {
    if (i === 1) assert.equal(await p.locator(".cuenta").textContent(), "2 de 10");
    if (i === 2) assert.match(await p.locator(".cuenta").textContent(), /^Pregunta 3Acierta 9 seguidas y se abre$/);
    if (i === 10) assert.match(await p.locator(".cuenta").textContent(), /^Pregunta 11Acierta la siguiente y se abre$/);
    assert.equal(await p.locator(".avance i").count(), 10); assert.equal(await p.locator(".avance .ahora").count(), 1);
    await contestar(p, i > 1); await p.click("[data-seguir]");
  }
  assert.equal(await p.locator(".final h2").textContent(), "9 aciertos en las 10 últimas");
  await p.getByText("Has abierto el candado").waitFor(); await alDia(p);
  assert.deepEqual(guardada(correo, "tesitura"), [11, true, { aciertos: 9, total: 11 }]);
  assert.equal(dentro("select count(*) from public.errores where aplicacion = 'reglas'"), "0");
  const otro = await abrir(); await entrar(otro, correo);
  await otro.locator('a[href="#tesitura"] .candado[src*="verde"]').waitFor();
  await otro.click('a[href="#tesitura"]'); await otro.getByText("Superada: 9 de 10").waitFor();

  // Quien lo deja a medias no la termina, pero lo contestado queda.
  await otro.goto(`${s.origen}/reglas/#alienigena`); await otro.reload(); await otro.click('[data-empezar="alienigena"]');
  let mal = 0;
  for (let i = 0; i < 5; i++) {
    const { tipo } = await otro.evaluate(() => chuleta), de = fotosDe(correo).length;
    await contestar(otro, true, tipo !== "alienigena");           // dice que la hay, y señala otra
    if (tipo === "alienigena") { mal++; assert.equal(await otro.locator(".globo h3").textContent(), "Hay una, pero no es esa."); }
    await otro.click("[data-seguir]"); await alDia(otro); assert.equal(fotosDe(correo).length, de + 1);
  }
  assert.equal(fotosDe(correo).filter((f) => f.datos.tipo === "alienigena" && f.datos.senaladas === false && f.aciertos === 0).length, mal);
  assert.deepEqual(guardada(correo, "alienigena"), [60, false, null]);
  const profe = await abrir({ donde: "profesor/" });
  await profe.locator("[name=correo]").fill(DOCENTE); await profe.locator("[name=clave]").fill(CLAVE); await profe.locator("form button").click();
  await profe.locator("#ver, main, body").first().waitFor(); await profe.evaluate((c) => { location.hash = `alumno-${c}`; }, codigoDe(correo));
  await profe.getByText("Sin terminar: 5 preguntas").waitFor();
  await profe.getByText("Reglas de escritura · Nota alienígena").first().click();
  await profe.locator("section.ejercicio").first().waitFor(); assert.equal(await profe.locator("section.ejercicio").count(), 5);
  assert.deepEqual([...p.fallos, ...otro.fallos, ...profe.fallos], []);
});

test("el monstruo cae a los catorce aciertos, sin esperar a las quince preguntas", async () => {
  const correo = "clase.jaime@example.com";
  for (const t of ERRORES) hecha(correo, t, quince(t), "1 minute");
  const p = await abrir(); await p.goto(`${s.origen}/reglas/#jefe`); await p.reload(); await entrar(p, correo);
  await p.click('[data-empezar="jefe"]');
  for (let i = 0; i < 14; i++) { await p.getByText(i === 13 ? "Le queda 1 vida" : `Le quedan ${14 - i} vidas`).waitFor(); await contestar(p, true); await p.click("[data-seguir]"); }
  await p.getByText("Has vencido al monstruo del acorde").waitFor(); await alDia(p);
  await p.getByText("Se ha abierto lo siguiente: al enlazar acordes, lo que sí hacer.").waitFor();
  assert.deepEqual(guardada(correo, "jefe"), [14, true, { aciertos: 14, total: 14 }]);
  const otro = await abrir(); await entrar(otro, correo); await otro.getByText("Monstruo vencido").waitFor();
  assert.deepEqual([...p.fallos, ...otro.fallos], []);
});

test("se va directo al monstruo sin abrir ningún candado; vencerlo los abre todos, y así se ve en otro aparato", async () => {
  const correo = "clase.saul@example.com", p = await abrir();
  await entrar(p, correo);
  await p.click('a[href="#jefe"]'); await p.getByText("Si lo vences, se abren los 6 candados que te faltan de su grupo.").waitFor();
  await p.click('[data-empezar="jefe"]');
  for (let i = 0; i < 14; i++) { await contestar(p, true); await p.click("[data-seguir]"); }
  await p.getByText("Se han abierto los 6 candados que te faltaban. Se ha abierto lo siguiente").waitFor(); await alDia(p);
  const otro = await abrir(); await entrar(otro, correo); await otro.getByText("6 de 6 candados abiertos · Monstruo vencido").waitFor();
  assert.equal(await otro.locator('a[href="#cruce"]').textContent().then((t) => /Superada con el monstruo/.test(t)), true);
  // Del tercer grupo, cerrado, los candados esperan; a su monstruo ya se puede ir, y haber ido sin vencerlo no los abre.
  assert.equal(await otro.locator('a[href="#directas-coro"]').count(), 0);
  await otro.click('.grupo.cerrado a[href="#jefe-xn"]'); await otro.click('[data-empezar="jefe-xn"]'); await vuelta(otro, () => "correcto"); await alDia(otro);
  await otro.click("[data-inicio]"); await otro.locator('.grupo.cerrado a[href="#jefe-xn"]').waitFor(); assert.equal(await otro.locator('a[href="#directas-coro"]').count(), 0);
  assert.deepEqual([...p.fallos, ...otro.fallos], []);
});

test("sin conexión se sigue practicando, y al volver llega todo", async () => {
  const p = await abrir({ donde: "reglas/#unisono" }), antes = fotosDe(ALBA).length;
  await entrar(p, ALBA);
  await p.click('[data-empezar="unisono"]');
  await p.click('[data-respuesta="unisono"]');
  await alDia(p);
  await p.click("[data-seguir]");
  s.averia = (x) => (x.ruta.startsWith("/rest") ? "antes" : null);
  const n = 1 + await vuelta(p, () => "unisono");
  assert.equal(fotosDe(ALBA).length, antes + 1);
  await p.getByText("Sin conexión").waitFor();
  s.averia = () => null;
  await p.evaluate(() => dispatchEvent(new Event("online")));
  await alDia(p);
  assert.equal(fotosDe(ALBA).length, antes + n);
});

test("las melodías también se guardan, y el registro las reparte igual que la página", async () => {
  const correo = "clase.emma@example.com", p = await abrir({ donde: "reglas/#menor" });
  await entrar(p, correo);
  await p.click('[data-empezar="menor"]');
  const tipos = ["correcto", "sin_alterar", "segunda_aumentada"];
  const n = await vuelta(p, (i) => tipos[i % 3]); await alDia(p);
  assert.equal(dentro("select count(*) from public.errores where aplicacion = 'reglas'"), "0");
  const fotos = fotosDe(correo).slice(-n); for (const f of fotos) assert.match(f.datos.acorde, /^M·(La|Mi|Re|Sol)m·/); assert.equal(new Set(fotos.map((f) => f.datos.marcada)).size, 3);
  const suyas = json(`select json_agg(json_build_array(datos, privado.concepto_de(datos))) from public.registros where codigo = '${codigoDe(correo)}' and aplicacion = 'reglas' and tipo = 'foto'`);
  for (const [datos, concepto] of suyas) assert.equal(concepto, reglaDe(datos) ?? "correcto");
});

test("el final de la melodía: sus tres respuestas se guardan, cuentan para su regla y salen en el semáforo", async () => {
  const correo = "clase.emma@example.com", p = await abrir({ donde: "reglas/#reposo", enPreparacion: null });          // tal como se publica
  await entrar(p, correo);
  await p.click('[data-empezar="reposo"]');
  assert.deepEqual(await p.locator("[data-respuesta]").evaluateAll((l) => l.map((x) => x.dataset.respuesta)), ["fin_tonica", "fin_tercera", "fin_otra"]);
  const n = await vuelta(p, (i) => ["fin_tonica", "fin_tercera", "fin_otra"][i % 3]); await alDia(p);
  assert.equal(dentro("select count(*) from public.errores where aplicacion = 'reglas'"), "0");
  const fotos = fotosDe(correo).slice(-n); for (const f of fotos) { assert.equal(f.formato, 3); assert.match(f.datos.tipo, /^fin_/); assert.equal(f.aciertos === 1, f.datos.tipo === f.datos.marcada); }
  const conceptos = json(`select json_agg(distinct privado.concepto_de(datos)) from public.registros where codigo = '${codigoDe(correo)}' and aplicacion = 'reglas' and datos ->> 'tipo' like 'fin%'`);
  assert.deepEqual(conceptos, ["reposo"]);
  const profe = await abrir({ donde: "profesor/#semaforo" });
  await entrar(profe, DOCENTE).catch(() => {});
  await profe.locator(".cuadro-de-luces").waitFor(); assert.match(await profe.locator(".cuadro-de-luces thead").textContent(), /Melodía.*Final.*Cima/s);
  await profe.evaluate((c) => { location.hash = `alumno-${c}`; }, codigoDe(correo));
  await profe.getByText("Reglas de escritura · El final").first().click();
  await profe.getByText(/^El final de la melodía: (conclusivo|algo menos conclusivo|no es conclusivo)/).first().waitFor();
  assert.deepEqual([...p.fallos, ...profe.fallos], []);
});

test("con el texto 013 pegado, la página antigua sigue guardando: una respuesta de la versión 1 se acepta", () => {
  const vale = (version, tipo) => json(`select to_json(extensions.jsonb_matches_schema(esquema, '{"acorde":"M·DoM·1111-211-4·64-65-67-69-67-65-64-62","tipo":"${tipo}","marcada":"${tipo}"}')) from privado.formatos where aplicacion = 'reglas' and tipo = 'foto' and version = ${version}`);
  assert.deepEqual([vale(1, "cruce"), vale(1, "final"), vale(1, "fin_otra"), vale(2, "cruce"), vale(2, "final"), vale(2, "fin_otra")], [true, true, false, true, false, true]);
});

test("con el texto 020 pegado, el cruzamiento melódico y los unísonos se aceptan en la versión 3 y no en las de antes", () => {
  const vale = (version) => json(`select to_json(extensions.jsonb_matches_schema(esquema, '{"acorde":"XN·coro·DoM·67-64-60-48·74-69-57-41","tipo":"cruce_melodico","marcada":"cruce_melodico"}')) from privado.formatos where aplicacion = 'reglas' and tipo = 'foto' and version = ${version}`);
  assert.deepEqual([vale(1), vale(2), vale(3)], [false, false, true]);
  assert.equal(json(`select to_json(privado.concepto_de('{"tipo":"unisono_sale","marcada":"unisono_sale"}'))`), "unisonos");
  assert.equal(json(`select to_json(privado.concepto_de('{"tipo":"fin_otra","marcada":"fin_tonica"}'))`), "reposo");
  assert.equal(json(`select to_json(privado.concepto_de('{"tipo":"cruce_melodico","marcada":"correcto"}'))`), "cruce_melodico");
});

test("el acorde y la melodía, a la vez: un monstruo abre «lo que sí» y los dos, «lo que no»; lo ya empezado no se cierra", async () => {
  const uno = "clase.lucas@example.com", dos = "clase.karen@example.com";
  hecha(uno, "jefe-m", Array(15).fill("salto"), "1 minute");
  const a = await abrir({ enPreparacion: null }); await entrar(a, uno);
  await a.locator("details.grupo[open]", { hasText: "lo que sí hacer" }).locator('a[href="#comunes"]').waitFor();
  assert.deepEqual(await a.locator(".grupo.cerrado small").allTextContents(), ["Ya solo te falta vencer al monstruo del acorde"]);
  // Vencido cuando eran veinte preguntas, con dos fallos en medio: ahora serían 13 de 15, pero sigue vencido. Y sin los otros dos, no se le cierra.
  hecha(dos, "jefe-xn", Array(20).fill("quinta_directa"), "1 minute", [8, 13]);
  const p = await abrir({ enPreparacion: null }); await entrar(p, dos);
  await p.locator("details.grupo", { hasText: "lo que no hacer" }).getByText("Monstruo vencido").waitFor();
  assert.equal(await p.locator(".grupo.cerrado").count(), 0);
  await p.goto(`${s.origen}/reglas/#saltos`); await p.click(".regla-va summary"); await p.locator("#pagina").getByText("Son recomendaciones para escribir las voces de la armonía").waitFor();
  assert.deepEqual([...a.fallos, ...p.fallos], []);
});

test("lo de hace días toca repasarlo, y se mezcla en la siguiente práctica", async () => {
  hecha(BRUNO, "incompleto", quince("incompleto"), "9 days");
  let p = await abrir();
  await entrar(p, BRUNO);
  await p.locator(".repaso").getByText("Acorde incompleto").waitFor();
  assert.equal(await p.locator('a[href="#incompleto"] .candado[src*="verde"]').count(), 1);
  await p.click('a[href="#cruce"]'); await p.click('[data-empezar="cruce"]');
  assert.deepEqual(await p.locator(".aviso").allTextContents(), ["Identifica el error en este acorde, si lo hay.", "Pulsa «Pista» para ver qué puede salir en este cuestionario."]);
  await vuelta(p, fallando("cruce"));
  await alDia(p);
  assert.equal(fotosDe(BRUNO).slice(15).filter((f) => f.datos.tipo === "incompleto").length, 1, "un acorde de la regla superada");
  for (const t of ERRORES.slice(1)) hecha(BRUNO, t, quince(t), "1 minute");
  p = await abrir({ donde: "reglas/#jefe" });
  await entrar(p, BRUNO);
  await p.click('[data-empezar="jefe"]');
  const n = await vuelta(p, () => "correcto");
  await alDia(p);
  assert.deepEqual(guardada(BRUNO, "jefe").slice(0, 2), [n, true]);        // al terminar se queda con las preguntas que ha habido
});

test("los candados de Sintaxis armónica: la mejor nota de cada ficha de Armonizar, y su mínimo", async () => {
  const correo = "clase.felix@example.com";
  const ficha = (nota, lecciones = "{A-8}") => dentro(`insert into public.pasadas (id, codigo, aplicacion, version_aplicacion, tipo, repartida, modo, titulo, lecciones, fragmentos, empezada_en, terminada_en, formato, valores)
    values (gen_random_uuid(), '${codigoDe(correo)}', 'armonizar', 'p', 'ficha', true, 'Análisis', 'Tema 8', '${lecciones}', '{x}', now(), now(), 1, '{"NOTA":"${nota}"}')`);
  ficha("5,5"); ficha("8,3"); ficha("7"); ficha("10", "{A-8,A-9}");
  dentro("delete from public.listones where modo = 'Análisis'");
  dentro(`insert into public.listones (profesor, asignatura, aplicacion, modo, leccion, minimo) select codigo, 'A3', 'armonizar', 'Análisis', l, m from privado.personas, (values (null, 6), ('A-8', 9)) x(l, m) where correo = '${DOCENTE}'`);
  const p = await abrir({ donde: "reglas/#sintaxis" });
  await entrar(p, correo);
  const casilla = p.locator('a[aria-label^="Tema 8, Análisis"]');
  await p.locator('[aria-label="Tema 8, Análisis: hecho, aún sin superar"]').waitFor();
  assert.match(await casilla.locator("img").getAttribute("src"), /amarillo/);
  assert.equal(await casilla.getAttribute("href"), "https://djvgon.github.io/armonizar/f.html?c=a34-cifrar");
  ficha("9");
  await p.reload();
  await p.locator('[aria-label="Tema 8, Análisis: superado"]').waitFor();
  assert.match(await casilla.locator("img").getAttribute("src"), /verde/);
});

test("quien no entra puede practicar, y no se guarda nada", async () => {
  const antes = dentro("select count(*) from public.registros");
  const p = await abrir({ donde: "reglas/#cruce" });
  await p.getByText("lo que practiques no se guarda").waitFor();
  await p.click('[data-empezar="cruce"]');
  await vuelta(p, () => "cruce");
  assert.equal(dentro("select count(*) from public.registros"), antes);
  // Y si luego entra alguien, no se le apunta lo que hizo el visitante.
  await entrar(p, "clase.celia@example.com");
  await p.locator(".volver a").click();
  assert.match(await p.locator('a[href="#cruce"]').textContent(), /Sin hacer/);
});

test("si la página de entrada no contesta, se practica igual", async () => {
  s.averia = (x) => (x.ruta.startsWith("/auth") || x.ruta.startsWith("/rest") ? "antes" : null);
  const p = await abrir({ donde: "reglas/#cruce" });
  await p.click('[data-empezar="cruce"]');
  await p.locator("[data-respuesta]").first().waitFor({ timeout: 20000 });
  assert.deepEqual(p.fallos, []);
});

test("con el código del correo, como en Armonizar", async () => {
  const p = await abrir({ metodo: "codigo" }), correo = "clase.david@example.com";
  await p.locator("[name=correo]").fill(correo);
  await p.locator("form button").first().click();
  await p.locator("[name=codigo]").waitFor();
  const { messages } = await (await fetch(`${BUZON}/api/v1/search?query=to:${correo}`)).json();
  const { Text, HTML } = await (await fetch(`${BUZON}/api/v1/message/${messages[0].ID}`)).json();
  await p.locator("[name=codigo]").fill(/\b\d{6}\b/.exec(Text || HTML.replace(/<style.*?<\/style>|<[^>]+>/gs, " "))[0]);
  await p.locator("form button").first().click();
  await p.getByText("Practicas como").waitFor();
});

test("el profesor ve el semáforo de los suyos; un alumno, solo lo propio", async () => {
  // Diez fallos hace días y diez aciertos ahora no son un 5: pesa más lo de ahora.
  dentro(`with p as (insert into public.pasadas (id, codigo, aplicacion, version_aplicacion, tipo, repartida, modo, titulo, lecciones, fragmentos, empezada_en)
      values (gen_random_uuid(), '${codigoDe(HECTOR)}', 'armonizar', 'p', 'ficha', true, 'Análisis', 'Tema 11', '{A-11}', array(select g::text from generate_series(1, 20) g), now()) returning id, codigo)
    insert into public.registros (id, pasada_id, codigo, aplicacion, version_aplicacion, tipo, ejercicio, intento, fragmento, segundos, aciertos, total, ocurrido_en, formato, datos)
      select gen_random_uuid(), p.id, p.codigo, 'armonizar', 'p', 'foto', g, i, g::text, g, case when i = 2 or g > 10 then 4 else 0 end, 4, now() + (g * 2 + i) * interval '1 second', 1, '{}' from p, generate_series(1, 20) g, generate_series(1, 2) i`);
  // Superada hace nueve días: hoy toca. Superada hace un minuto: descansa. Con 8 de 10 no está superada: aún no es un repaso.
  hecha(DAVID, "cruce", quince("cruce"), "9 days"); hecha(DAVID, "unisono", quince("unisono"), "1 minute"); hecha(DAVID, "distancia", quince("distancia"), "9 days", [6, 9]); hecha(DAVID, "incompleto", quince("incompleto"), "20 days", [6]);
  const p = await abrir({ donde: "profesor/#semaforo" });
  await p.locator("[name=correo]").fill(DOCENTE); await p.locator("[name=clave]").fill(CLAVE); await p.locator("form button").click();
  await p.locator(".cuadro-de-luces").waitFor();
  const fila = (nombre) => p.locator(".cuadro-de-luces tbody tr", { hasText: nombre });
  const columna = await p.locator(".cuadro-de-luces thead tr:nth-child(2) th").allTextContents().then((x) => x.findLastIndex((t) => t.endsWith("11")));
  assert.equal(await fila("Héctor").locator("td").nth(columna + 2).textContent(), "7,4");
  assert.equal(await fila("Héctor").locator("td").first().textContent(), "7,4", "su media");
  assert.equal(await fila("David").locator("td.repasos").textContent(), "2");
  assert.match(await fila("David").locator("td.luz.toca").last().getAttribute("title"), /^Voces cruzadas.*Hoy le toca/);
  assert.equal(await fila("Héctor").locator("td.repasos").textContent(), "");
  // Al revés: las mismas columnas y las mismas notas, del último tema al acorde. Se recuerda al recargar.
  const cuadro = () => p.evaluate(() => { const [grupos, , entera, ...filas] = document.querySelectorAll(".cuadro-de-luces tr"), textos = (f, n) => [...f.children].slice(n).map((c) => `${c.title} ${c.textContent}`);
    return { grupos: textos(grupos, 3), conceptos: textos(document.querySelector(".cuadro-de-luces thead tr:nth-child(2)"), 0), fijas: [entera, ...filas].map((f) => textos(f, 0).slice(0, 3)), notas: [entera, ...filas].map((f) => textos(f, 3)) }; });
  const invertido = (c) => ({ ...c, grupos: c.grupos.toReversed(), conceptos: c.conceptos.toReversed(), notas: c.notas.map((f) => f.toReversed()) });
  const derecho = await cuadro(), alReves = invertido(derecho);
  assert.match(alReves.conceptos[0], /^Tema 20/);
  const invertir = p.getByRole("button", { name: "Invertir" });
  await invertir.click(); assert.deepEqual(await cuadro(), alReves);
  await p.reload(); await p.locator(".cuadro-de-luces").waitFor(); assert.deepEqual(await cuadro(), alReves);
  await invertir.click(); assert.deepEqual(await cuadro(), derecho);
  // En el móvil, el cuadro va antes que los mandos y la leyenda; en el ordenador, después.
  const alto = async (que) => (await p.locator(que).boundingBox()).y, grande = p.viewportSize();
  assert.ok(await alto(".mandos") < await alto(".cuadro-de-luces"));
  await p.setViewportSize({ width: 390, height: 800 }); assert.ok(await alto(".cuadro-de-luces") < await alto(".mandos") && await alto(".mandos") < await alto(".leyenda"));
  await p.setViewportSize(grande);
  const todos = await p.locator(".cuadro-de-luces tbody tr").count();
  await p.selectOption(".mandos select", "A4");
  assert.equal(await fila("Bruno").count(), 0);
  assert.ok(await p.locator(".cuadro-de-luces tbody tr").count() < todos);
  await p.selectOption(".mandos select", "A3");
  await fila("Bruno").locator("a").click();
  await p.getByText("Reglas de escritura · Voces cruzadas").first().click();
  await p.getByText(/El acorde (estaba bien|tenía este error)/).first().waitFor();
  assert.deepEqual(p.fallos, []);

  const sesion = async (email) => (await (await fetch(`${ENTRADA}/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: CLAVE }) })).json()).access_token;
  const llamar = async (email, f) => (await fetch(`${DATOS}/rpc/${f}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await sesion(email)}` }, body: "{}" })).json();
  const deAlba = await llamar(ALBA, "dominio_por_concepto"), { respuestas } = await llamar(ALBA, "mi_progreso");
  assert.deepEqual([...new Set(deAlba.map((f) => f.codigo))], [codigoDe(ALBA)]);
  // La página del estudiante y el registro hacen la misma cuenta.
  for (const f of deAlba.filter((x) => x.respuestas >= 5)) assert.ok(Math.abs(dominio(respuestas, f.concepto).nota - f.nota) < 0.11, f.concepto);
  // Y la misma cuenta de lo que toca repasar.
  const deDavid = await llamar(DAVID, "mi_progreso"), suyo = await llamar(DAVID, "repasos_de_la_clase");
  assert.deepEqual(suyo.map((f) => f.codigo), [codigoDe(DAVID)]);
  assert.ok(suyo[0].respuestas.length < deDavid.respuestas.length, "lo anterior al último fallo no hace falta");
  const superadas = Object.keys(deDavid.marcas).filter((t) => deDavid.marcas[t].mejor >= 9);
  for (const dias of [0, 2, 40]) {
    const cuando = Date.now() + dias * 86400000, toca = paraRepasar(superadas, crearMemoria(deDavid.respuestas), cuando);
    assert.deepEqual(paraRepasar(suyo[0].superadas, crearMemoria(suyo[0].respuestas), cuando), toca);
    assert.deepEqual(toca, dias ? ["incompleto", "cruce", "unisono"] : ["incompleto", "cruce"]);
  }
  assert.deepEqual(await llamar("clase.gala@example.com", "mi_progreso"), { respuestas: [], marcas: {}, fichas: [] });
  assert.equal((await llamar(DOCENTE, "mi_progreso")).respuestas.length, 0, "a quien es profesor no le llega lo de sus alumnos");
  assert.equal((await fetch(`${DATOS}/rpc/dominio_por_concepto`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).ok, false, "sin entrar, nada");
  // Lo de las reglas no entra en la cuenta de la escucha ni va a la hoja.
  assert.equal((await llamar(DOCENTE, "uso_de_la_escucha")).some((u) => u.codigo === codigoDe(BRUNO)), false);
  assert.equal(dentro("select count(*) from public.notas_que_no_cuadran n join public.pasadas p on p.id = n.pasada_id where p.aplicacion = 'reglas'"), "0");
});

test("los grupos de Análisis no tienen los cuestionarios, salvo quien está además en otra asignatura", async () => {
  const CELIA = "clase.celia@example.com", INES = "clase.ines@example.com";
  const enAnalisis = (correo, asignatura) => dentro(`with g as (insert into public.grupos (profesor, curso, asignatura, nombre)
      select profesor, curso, '${asignatura}', '${asignatura}-1' from public.grupos where nombre = 'A3-1' and profesor = (select codigo from privado.personas where correo = '${DOCENTE}') returning id)
    insert into public.matriculas select '${codigoDe(correo)}', id from g`);
  const activas = (correo, si) => dentro(`update public.matriculas m set activa = ${si} from public.grupos g where g.id = m.grupo_id and g.asignatura like 'A3%' and m.codigo = '${codigoDe(correo)}'`);
  enAnalisis(CELIA, "Análisis 5"); enAnalisis(INES, "Ana6");
  try {
    activas(CELIA, false);
    const p = await abrir({ donde: "reglas/#cruce" });
    await entrar(p, CELIA);
    await p.getByText("Este cuestionario no es de tu asignatura").waitFor();
    assert.equal(await p.locator("[data-empezar]").count(), 0);
    assert.deepEqual(await p.locator(".pestanas a").allTextContents(), ["Escalas y acordes", "Sintaxis armónica"]);
    await p.locator(".entrada a").click();
    await p.getByText("Fragmentos para analizar y armonizar").waitFor();
    await p.locator(".corcheas").click();
    await p.getByText("Fragmentos para analizar y armonizar").waitFor();
    assert.equal(await p.locator("#ver-reglas").count(), 0);

    const dos = await abrir({ donde: "reglas/#cruce" });     // en A3 y en Análisis
    await entrar(dos, INES);
    await dos.click('[data-empezar="cruce"]');
    await dos.locator("[data-respuesta]").first().waitFor();

    const docente = await abrir({ donde: "profesor/#semaforo" });
    await entrar(docente, DOCENTE).catch(() => {});
    await docente.locator(".cuadro-de-luces").waitFor();
    assert.match(await docente.locator(".cuadro-de-luces thead").textContent(), /Acorde.*Sintaxis/s);
    await docente.selectOption(".mandos select", "Análisis 5");
    const cabecera = await docente.locator(".cuadro-de-luces thead").textContent();
    assert.match(cabecera, /Sintaxis/); assert.doesNotMatch(cabecera, /Acorde|Reglas|Cruces/);
    assert.deepEqual([...p.fallos, ...dos.fallos, ...docente.fallos], []);
  } finally {
    activas(CELIA, true);
    dentro("delete from public.matriculas where grupo_id in (select id from public.grupos where asignatura in ('Análisis 5', 'Ana6')); delete from public.grupos where asignatura in ('Análisis 5', 'Ana6')");
  }
});

test("si el registro aún no sabe de asignaturas, los cuestionarios son para todos", async () => {
  dentro("alter function public.tengo_reglas() rename to todavia_no; notify pgrst, 'reload schema'");
  try {
    await new Promise((r) => setTimeout(r, 1000));
    const p = await abrir({ donde: "reglas/#cruce" });
    await entrar(p, BRUNO);
    await p.click('[data-empezar="cruce"]');
    await p.locator("[data-respuesta]").first().waitFor();
    assert.deepEqual(p.fallos, []);
  } finally { dentro("alter function public.todavia_no() rename to tengo_reglas; notify pgrst, 'reload schema'"); }
});
