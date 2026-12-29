// La vista de profesor en un navegador de verdad, contra la copia local con la clase inventada.
//   base-de-datos/pruebas/levantar.sh profesor/pruebas/profesor.test.mjs      NAVEGADOR=webkit|firefox
import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { servir } from "../../pieza/pruebas/servidor.mjs";
import { leerPegado } from "../lista.js";
import { notaDe, escribirTemas } from "../anotar.js";

const { ENTRADA, DATOS, CLAVE, PG, NAVEGADOR = "chromium" } = process.env;
let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { playwright = createRequire(execFileSync("npm", ["root", "-g"]).toString().trim() + "/")("playwright"); }
const dentro = (sql) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"], { input: sql }).toString().trim();

let s, navegador;
const abiertos = [];
before(async () => {
  for (const AHORA of ["", "1"]) execFileSync("node", [new URL("../../base-de-datos/pruebas/actividad-inventada.mjs", import.meta.url).pathname], { env: { ...process.env, AHORA } });
  s = await servir({ ENTRADA, DATOS });
  navegador = await playwright[NAVEGADOR].launch();
});
after(async () => { await navegador?.close(); s?.cerrar(); });
afterEach(async () => { s.averia = () => null; s.peticiones.length = 0; await Promise.all(abiertos.splice(0).map((c) => c.close())); });

async function abrir(correo, donde = "", clave = CLAVE) {
  const c = await navegador.newContext({ timezoneId: "America/New_York" });   // las horas han de salir en la de Madrid
  abiertos.push(c);
  await c.addInitScript((conf) => { globalThis.CONFIGURACION_DE_PRUEBAS = conf; }, { direccion: s.origen, llavePublica: "inventada", metodo: "clave" });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.fallos = [];
  p.on("pageerror", (e) => p.fallos.push(e.message));
  await p.goto(`${s.origen}/profesor/${donde}`);
  await p.locator("[name=correo]").fill(correo);
  await p.locator("[name=clave]").fill(clave);
  await p.locator("form button").click();
  return p;
}
const DOCENTE = "docente@murciaeduca.es";
const ve = (p, texto) => p.locator("#pagina").getByText(texto).first().waitFor();
const codigoDe = (alias) => dentro(`select codigo from privado.personas where correo = 'clase.${alias}@example.com'`);

test("un alumno o un desconocido que abren la dirección no ven a nadie, ni la página lo pide", async () => {
  const ficha = dentro("select id from public.pasadas where terminada_en is not null limit 1");
  for (const donde of ["", "#lista", `#alumno-${codigoDe("bruno")}`, `#ficha-${ficha}`]) {
    const p = await abrir("clase.alba@example.com", donde);
    await ve(p, "Esta página es solo para el profesor");
    assert.doesNotMatch(await p.locator("body").innerText(), /Bruno|Celia|@example/);
    assert.deepEqual([...new Set(s.peticiones.map((x) => x.ruta))].filter((r) => r.startsWith("/rest")), ["/rest/v1/rpc/entrar"]);
  }
  const p = await abrir("visitante@example.com");
  await ve(p, "Esta cuenta no está en la lista de tu profesor");
  assert.equal(dentro("with q as (delete from privado.entradas_rechazadas where correo = 'visitante@example.com' returning 1) select count(*) from q"), "1");
});

test("un alumno que engaña a la página y se hace pasar por profesor sigue sin ver nada", async () => {
  const p = await abrir("clase.alba@example.com");
  await ve(p, "solo para el profesor");
  await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.endsWith(".quien")); localStorage[k] = JSON.stringify({ ...JSON.parse(localStorage[k]), profesor: true }); });
  s.averia = (x) => (x.ruta.endsWith("/entrar") ? "antes" : null);     // y corta la pregunta de quién es
  await p.reload();
  await ve(p, "Practicando ahora");
  const texto = await p.locator("body").innerText();
  assert.doesNotMatch(texto, /Bruno|Celia|David|@/);
  await p.evaluate((c) => { location.hash = `alumno-${c}`; }, codigoDe("bruno"));
  await ve(p, "Esa persona no está entre tus alumnos");
});

test("la clase: quién practica ahora, qué hay que revisar y los grupos", async () => {
  const p = await abrir(DOCENTE);
  await ve(p, "Practicando ahora");
  assert.deepEqual((await p.locator(".ahora li a").allInnerTexts()).sort(), ["Bruno de Mentira", "Marta de Mentira", "Olga de Mentira"]);
  await ve(p, "la ficha dice 10 y de sus intentos sale");
  await ve(p, "1 cuenta ha intentado");
  assert.deepEqual(await p.locator("section h2").allInnerTexts(), ["Practicando ahora", "Para revisar", "A3 · Pruebas", "A3-1", "A3-2", "A4-1"]);
  assert.doesNotMatch(await p.locator("body").innerText(), /Ana Inventada|Darío/);     // de otros profesores
  assert.deepEqual(p.fallos, []);
});

test("trabajando, parado, fuera, con una ayuda, sin señal o terminado, y se renueva solo sin quitar los nombres", async () => {
  const poner = (alias, aviso, toque, salida, ayuda = false) => dentro(`insert into privado.presencias select '${codigoDe(alias)}', now() - interval '${aviso} s', now() - interval '${toque} s', ${salida === null ? "null" : `now() - interval '${salida} s'`}, ${ayuda}
    on conflict (codigo) do update set aviso = excluded.aviso, toque = excluded.toque, salida = excluded.salida, ayuda = excluded.ayuda`);
  poner("bruno", 0, 10, null); poner("marta", 0, 130, null); poner("olga", 40, 45, 40);
  const p = await abrir(DOCENTE);
  const de = (nombre) => p.locator(".ahora li", { hasText: nombre }).locator(".estado");
  const sale = (nombre, texto) => de(nombre).filter({ hasText: texto }).waitFor();
  await sale("Bruno", /^Trabajando$/); await sale("Marta", /^Parado · 2 min$/); await sale("Olga", /^Fuera · 4\d s$/);
  assert.match(await p.locator(".ahora .cuenta").innerText(), /1 trabajando\s+1 parado\s+1 fuera/);
  await p.locator(".ahora").getByText(/^Sin practicar ahora: .*Alba de Mentira/).waitFor();
  await p.evaluate(() => { globalThis.antes = document.querySelector(".ahora li a"); });
  poner("bruno", 0, 3, 3); poner("marta", 60, 60, null); poner("olga", 90, 100, 90, true);
  await sale("Bruno", /^Fuera/);                                       // a los cinco segundos de salir
  await sale("Marta", /^Sin señal · 1 min$/); await sale("Olga", /^Con una ayuda$/);
  assert.equal(await p.evaluate(() => antes.isConnected), true);
  const id = dentro(`select id from public.pasadas where codigo = '${codigoDe("bruno")}' order by empezada_en desc limit 1`);
  dentro(`update public.pasadas set terminada_en = now(), formato = 1, valores = (select valores from public.pasadas where valores is not null limit 1) where id = '${id}'`);
  await sale("Bruno", /^Ha terminado$/);
  dentro(`update public.pasadas set terminada_en = null, formato = null, valores = null where id = '${id}'`);
  assert.deepEqual(p.fallos, []);
});

test("el puente: sus avisos, cuándo pasó y si se ha parado", async () => {
  await ve(await abrir(DOCENTE), "Los mínimos de tu hoja no se han copiado todavía");
  dentro(`insert into public.puente select codigo, now(), now(), '["<b>«Ponderación»</b>, A3: aviso inventado"]' from privado.personas where correo = '${DOCENTE}'`);
  let p = await abrir(DOCENTE);
  await ve(p, "<b>«Ponderación»</b>, A3: aviso inventado");
  await ve(p, "Fichas pasadas a tu hoja por última vez");
  assert.doesNotMatch(await p.locator("body").innerText(), /no están pasando/);
  dentro("update public.puente set ultima_vez = now() - interval '40 minutes'");
  p = await abrir(DOCENTE);
  await ve(p, "Las fichas no están pasando a tu hoja");
  assert.deepEqual(p.fallos, []);
  dentro("delete from public.puente");
});

test("un alumno y una ficha, intento a intento, también lo que no terminó", async () => {
  const [codigo, id] = dentro(`select codigo, id from public.pasadas p where terminada_en is null and tipo = 'ficha'
    and exists (select from public.registros where pasada_id = p.id and tipo = 'foto' and intento = 2 and datos ? 'notas') and codigo not in (select codigo from privado.profesores) order by empezada_en, id limit 1`).split("|");
  const p = await abrir(DOCENTE, `#alumno-${codigo}`);
  await ve(p, "Cuándo practica");
  await p.getByRole("combobox").selectOption("medias");
  await p.locator(`a[href="#ficha-${id}"]`).click();
  await p.locator("h2", { hasText: "Ejercicio 1" }).waitFor();
  assert.match(await p.locator(".datos").innerText(), /Sin terminar/);
  const fotos = Number(dentro(`select count(*) from public.registros where pasada_id = '${id}' and tipo = 'foto'`));
  assert.equal(await p.locator(".intento").count(), fotos);
  const [aciertos, total] = dentro(`select aciertos, total from public.registros where pasada_id = '${id}' and tipo = 'foto' order by ejercicio, intento limit 1`).split("|").map(Number);
  assert.deepEqual([await p.locator(".intento").first().locator(".notas .bien").count(), await p.locator(".intento").first().locator(".notas li").count()], [aciertos, total]);
  const empezo = dentro(`select to_char(empezada_en at time zone 'Europe/Madrid', 'HH24:MI') from public.pasadas where id = '${id}'`);
  assert.ok((await p.locator(".datos").innerText()).includes(empezo));
  await p.goBack();
  await ve(p, "Cuándo practica");
  assert.deepEqual(p.fallos, []);
});

test("un tema con listón 0 sale sin mínimo; los demás, con el suyo", async () => {
  const [id, asignatura, modo, leccion] = dentro(`select p.id, g.asignatura, p.modo, p.lecciones[1] from public.pasadas p join public.matriculas m on m.codigo = p.codigo and m.activa join public.grupos g on g.id = m.grupo_id
    join public.listones l on l.profesor = g.profesor and l.asignatura = g.asignatura and l.modo = p.modo and l.leccion is null
    where p.terminada_en is not null and p.tipo = 'ficha' and cardinality(p.lecciones) = 1 and p.codigo = '${codigoDe("david")}' order by p.id limit 1`).split("|");
  const nota = async () => { const p = await abrir(DOCENTE, `#ficha-${id}`); await p.locator("p.nota").first().waitFor(); assert.deepEqual(p.fallos, []); return p.locator("p.nota").first().innerText(); };
  const suyo = `profesor = (select codigo from privado.personas where correo = '${DOCENTE}') and asignatura = '${asignatura}' and modo = '${modo}' and leccion = '${leccion}'`;
  assert.match(await nota(), /mínimo/);
  const habia = dentro(`with q as (delete from public.listones where ${suyo} returning minimo) select minimo from q`);
  const poner = (n) => dentro(`insert into public.listones (profesor, asignatura, aplicacion, modo, leccion, minimo) select codigo, '${asignatura}', 'armonizar', '${modo}', '${leccion}', ${n} from privado.personas where correo = '${DOCENTE}'`);
  poner(0);
  assert.doesNotMatch(await nota(), /mínimo/);
  dentro(`delete from public.listones where ${suyo}`);
  if (habia) poner(habia);
});

test("una ficha de Contrapunto enseña sus momentos y qué falla", async () => {
  const [id, momentos, fallos] = dentro(`select pasada_id, sum(jsonb_array_length(datos -> 'momentos')), count(*) filter (where jsonb_array_length(datos -> 'falla') > 0)
    from public.registros where tipo = 'foto' and datos ? 'momentos' group by 1 having count(*) filter (where jsonb_array_length(datos -> 'falla') > 0) > 0 order by 1 limit 1`).split("|");
  const p = await abrir(DOCENTE, `#ficha-${id}`);
  await p.locator("h2", { hasText: "Ejercicio 1" }).waitFor();
  assert.equal(await p.locator(".intento .notas li").count(), Number(momentos));
  assert.equal(await p.locator(".intento .falla").count(), Number(fallos));
  assert.equal(await p.locator(".intento", { hasText: "Se daba la nota real, abajo · nivel difícil" }).count() > 0, true);
  assert.deepEqual(p.fallos, []);
});

test("el calendario suma lo mismo que la base de datos, por semana, mes y curso", async () => {
  const codigo = codigoDe("david"), p = await abrir(DOCENTE, `#alumno-${codigo}`);
  await ve(p, "Cuándo practica");
  const dias = dentro(`select count(distinct x ->> 'dia') from jsonb_array_elements((select jsonb_agg(jsonb_build_object('dia', (ocurrido_en at time zone 'Europe/Madrid')::date)) from public.registros where codigo = '${codigo}')) x`);
  assert.equal(await p.locator(".curso .cuadro:not(.t0)").count(), Number(dias));
  await p.getByRole("button", { name: "Mes", exact: true }).click();
  await ve(p, /de 20\d\d:/);
  await p.getByRole("button", { name: "Anterior" }).click();
  assert.equal(await p.getByRole("button", { name: "Siguiente" }).isEnabled(), true);
  await p.getByRole("button", { name: "Semana", exact: true }).click();
  await ve(p, /^Semana del/);
  assert.deepEqual(p.fallos, []);
});

test("lo que escriba un alumno sale como texto: no se ejecuta", async () => {
  const malo = `<img src=x onerror="globalThis.colado=1"><script>globalThis.colado=1</script>`;
  const id = dentro(`update public.pasadas set titulo = $x$${malo}$x$ where id = (select id from public.pasadas where codigo = '${codigoDe("felix")}' and tipo = 'ficha' order by empezada_en desc limit 1) returning id`);
  const p = await abrir(DOCENTE, `#alumno-${codigoDe("felix")}`);
  await ve(p, malo);
  await p.evaluate((x) => { location.hash = `ficha-${x}`; }, id);
  await p.locator("h1", { hasText: malo }).waitFor();
  assert.equal(await p.evaluate(() => globalThis.colado), undefined);
  assert.equal(await p.locator("#pagina img, #pagina script").count(), 0);
});

test("en conjunto: cambia con el grupo y el tiempo, y avisa si son menos de cinco", async () => {
  const p = await abrir(DOCENTE, "#conjunto");
  await ve(p, "Las ayudas");
  assert.equal(await p.locator("text=menos de cinco").count(), 0);
  await p.getByLabel("Grupo").selectOption({ label: "A3-2" });
  await ve(p, "Son menos de cinco");
  assert.equal(await p.locator("section").first().locator(".fila").count(), 4);
  await p.getByLabel("Tiempo").selectOption("curso");
  const total = Number(dentro(`select count(distinct (pasada_id, ejercicio)) from public.registros r join public.matriculas using (codigo) join public.grupos g on g.id = grupo_id where g.nombre = 'A3-2' and r.tipo = 'foto'`));
  await p.waitForFunction((t) => { const c = [...document.querySelectorAll(".fila")].filter((f) => /^(Escuchando algo|En silencio)/.test(f.innerText)).map((f) => parseInt(f.querySelector(".cifra").textContent)); return c.length === 2 && c[0] + c[1] === t; }, total);
  assert.deepEqual(p.fallos, []);
});

test("si se corta la conexión lo dice, y se puede volver a intentar", async () => {
  const p = await abrir(DOCENTE);
  await ve(p, "Practicando ahora");
  s.averia = (x) => (x.ruta.includes("resumen") || x.ruta.includes("uso_de") ? "antes" : null);
  await p.getByRole("link", { name: "En conjunto" }).click();
  await ve(p, "No hay conexión con la base de datos");
  s.averia = () => null;
  await p.getByRole("button", { name: "Volver a intentarlo" }).click();
  await ve(p, "Las ayudas");
});

test("lo pegado de la hoja se lee por sus títulos, y los fallos se dicen con su fila", () => {
  const bien = leerPegado("Grupo\tNOMBRE\tCorreo \tNotas\tAsignatura\r\nA3-1\tAna\tANA@x.es\tzz\tA3\r\n\t\t\t\t\r\n");
  assert.deepEqual(bien, { filas: [{ nombre: "Ana", correo: "ana@x.es", grupo: "A3-1", asignatura: "A3" }], fallos: [] });
  assert.match(leerPegado("Ana\tana@x.es\tA3-1\tA3").fallos[0], /fila de títulos/);
  const mal = leerPegado("Nombre\tCorreo\tGrupo\tAsignatura\nAna\tana@x.es\tA3-1\tA3\nBlas\t\tA3-1\tA3\nOtra\tana@x.es\tA3-1\tA3\nCloe\tcloe\tA3-1\tA3");
  assert.deepEqual(mal.fallos.map((f) => f.slice(0, 6)), ["Fila 3", "Fila 4", "Fila 5"]);
});

const anotadasDe = (alias) => dentro(`select string_agg(array_to_string(temas, ' ') || ' ' || nota || case when quitada_en is null then '' else ' quitada' end, ', ' order by anotada_en) from public.anotaciones where codigo = '${codigoDe(alias)}'`);
async function abrirAnotar() {
  const p = await abrir(DOCENTE, "#anotar");
  const toca = (nombre) => p.getByRole("button", { name: nombre }).first().click();
  await toca(/A4-1/);
  const de = (nombre) => p.locator(".pila li", { hasText: nombre });
  return { p, toca, de, guardar: () => p.getByRole("button", { name: "Guardar", exact: true }).click(), nota: () => p.locator(".nota-viva").innerText() };
}

test("la nota en la pantalla y en la base de datos es la misma, y los temas seguidos se juntan", () => {
  const casos = [[{}, ""], [{}, "medias"], [{}, "no"], [{ Cadencias: 1 }, ""], [{ Cadencias: 3, "Saltos y extremos": 3, Duplicaciones: 2 }, ""], [{ "Préstamos modales": 2, "Notas del acorde": 1 }, "medias"], [{ "No se corresponden": 3, Modulación: 3 }, "no"]];
  for (const [marcas, leccion] of casos) assert.equal(notaDe(marcas, leccion).nota, Number(dentro(`select privado.nota_de_anotacion('${JSON.stringify(marcas)}', '${leccion}')`)), JSON.stringify(marcas));
  assert.equal(escribirTemas(["A-12", "A-7", "A-9", "A-8", "A-14", "A-15"]), "A-7 a A-9, A-12, A-14, A-15");
});

test("anotar: temas, alumno y errores; la nota sale sola, se puede deshacer y al volver a entrar sigue ahí", async () => {
  const { p, toca, de, guardar, nota } = await abrirAnotar();
  for (const n of [17, 18]) await p.getByRole("button", { name: `Tema ${n}:` }).click();
  await toca("Karen");
  assert.match(await nota(), /—\s+nada marcado/);
  await toca("Paralelas y directas"); await toca("Paralelas y directas"); await toca("Cadencias");
  assert.match(await nota(), /6,5 \/ 10\s+escritura medio \(−2,5\) · sintaxis leve \(−1\)/);
  await toca(/Lo usa a medias/); assert.match(await nota(), /^6 \//);
  await toca(/Lo usa a medias/);
  await guardar();
  await de("Karen").getByText("6,5", { exact: true }).waitFor();
  await p.waitForFunction(() => localStorage["anotaciones-sin-guardar"] === "[]");
  assert.equal(anotadasDe("karen"), "A-17 A-18 6.50");
  await toca("Lucas"); await toca("Duplicaciones"); await guardar();        // los temas valen para toda la ronda
  await toca("Deshacer");
  await p.waitForFunction(() => localStorage["anotaciones-sin-guardar"] === "[]");
  await ve(p, "Deshecho");
  assert.match(anotadasDe("lucas"), /^$|quitada$/);
  assert.equal(await de("Lucas").innerText(), "Lucas de Mentira");
  assert.deepEqual(p.fallos, []);

  await p.reload();
  await de("Karen").getByText("6,5").waitFor();                             // el grupo y los temas también siguen
  await ve(p, "A\u201117, A\u201118");
  await p.evaluate((c) => { location.hash = `alumno-${c}`; }, codigoDe("karen"));
  await ve(p, "Paralelas y directas, medio · Cadencias, leve");
  await toca("Quitar"); await toca("Sí, quitarla");
  await p.getByText("Paralelas y directas, medio").waitFor({ state: "detached" });
  assert.equal(anotadasDe("karen"), "A-17 A-18 6.50 quitada");
  assert.deepEqual(p.fallos, []);
});

test("anotar sin conexión: lo dice, no se pierde aunque se cierre la página, y se guarda sola una sola vez", async () => {
  const { p, toca, de, guardar } = await abrirAnotar();
  s.averia = (x) => (x.ruta.endsWith("/anotar") ? "antes" : null);
  await toca("Pablo"); await toca("Modulación"); await guardar();
  await de("Pablo").getByText("9 sin guardar").waitFor();
  await ve(p, "Hay una anotación sin guardar");
  await toca("Rita"); await toca("Cadencias"); await guardar(); await toca("Deshacer");             // deshecha sin haber llegado
  await p.reload();
  await de("Pablo").getByText("9 sin guardar").waitFor();
  assert.equal(anotadasDe("pablo"), "");
  s.averia = (x) => (x.ruta.endsWith("/anotar") ? "despues" : null);      // llega, pero no se entera: repetirlo no la duplica
  await p.waitForTimeout(9000);
  s.averia = () => null;
  await p.getByText("sin guardar").first().waitFor({ state: "detached", timeout: 20000 });
  assert.equal(anotadasDe("pablo"), "9.00");
  assert.match(anotadasDe("rita"), /^$|quitada$/);
  assert.deepEqual(p.fallos, []);
});

test("anotar: entrar y salir no guarda nada; un 10 sin errores se pregunta, y lo de hoy se quita allí mismo", async () => {
  const { p, toca, de, guardar, nota } = await abrirAnotar(), guardado = () => p.waitForFunction(() => localStorage["anotaciones-sin-guardar"] === "[]");
  const pedidas = () => s.peticiones.filter((x) => x.ruta.endsWith("/anotar")).length;
  await toca("Marta"); await toca("‹ Atrás");
  await toca("Marta"); await guardar(); await ve(p, "¿Le pones un 10?"); await toca(/^No$/);      // donde estaba «Guardar» queda «No»
  assert.match(await nota(), /—\s+nada marcado/);
  await toca("Modulación"); await toca("‹ Atrás");
  await ve(p, "Lo de Marta de Mentira no se ha guardado");
  await toca("Volver"); assert.match(await nota(), /^9 \//); await toca("‹ Atrás");
  assert.equal(pedidas(), 0); assert.equal(anotadasDe("marta"), "");
  await toca("Marta"); await guardar(); await toca("Sí, un 10");
  await de("Marta").getByText("10", { exact: true }).waitFor(); await guardado();
  assert.equal(anotadasDe("marta"), "10.00");
  await p.reload(); await de("Marta").getByText("10", { exact: true }).waitFor();
  await toca("Marta"); await ve(p, "Hoy ya tiene"); await toca("Quitar"); await toca("Sí, quitarla");
  await p.getByText("Hoy ya tiene").waitFor({ state: "detached" });
  await toca("‹ Atrás"); await guardado();
  assert.equal(await de("Marta").innerText(), "Marta de Mentira");
  assert.equal(anotadasDe("marta"), "10.00 quitada");
  assert.deepEqual(p.fallos, []);
});

test("anotar: lo que la base de datos rechaza se dice con su nombre y se puede descartar", async () => {
  const { p, toca, guardar } = await abrirAnotar();
  await toca("Saúl"); await toca("Cadencias");
  dentro(`update public.matriculas set activa = false where codigo = '${codigoDe("saul")}'`);
  try {
    await guardar();
    await ve(p, "No se ha podido guardar lo de Saúl de Mentira. Esa persona no está en ese grupo tuyo.");
    await toca("Descartar");
    await p.getByText("No se ha podido guardar").waitFor({ state: "detached" });
    assert.equal(await p.evaluate(() => localStorage["anotaciones-sin-guardar"]), "[]");
  } finally { dentro(`update public.matriculas set activa = true where codigo = '${codigoDe("saul")}'`); }
});

// Lo último: cambia la clase.
test("cargar la lista, dar de alta y borrar, con su aviso antes", async () => {
  const p = await abrir(DOCENTE, "#lista");
  await ve(p, "Cargar la lista desde tu hoja");
  await p.getByLabel(/^Nombre de clase.nuria/).fill("Nuria de Mentira");
  await p.getByLabel(/^Grupo de clase.nuria/).selectOption({ label: "A3-1" });
  await p.getByRole("button", { name: "Dar de alta" }).click();
  await ve(p, "Nadie en los últimos 30 días");

  const filas = dentro(`select p.nombre, p.correo, g.nombre, g.asignatura from privado.personas p join public.matriculas m using (codigo) join public.grupos g on g.id = m.grupo_id where p.correo like 'clase.%'`)
    .split("\n").map((l) => l.replaceAll("|", "\t")).filter((l) => !/emma|saul|hector/.test(l));
  const emma = codigoDe("emma"), hector = codigoDe("hector"), saul = codigoDe("saul");
  await p.locator("#pegado").fill(["Nombre\tCorreo\tGrupo\tAsignatura", ...filas, "Héctor de Mentira\tclase.hector.nuevo@example.com\tA3-2\tA3"].join("\n"));
  await p.getByRole("button", { name: "Revisar" }).click();
  await ve(p, "Estos 3 alumnos ya no están");
  const cargar = p.getByRole("button", { name: /^Cargar la lista/ });
  await cargar.click();
  await ve(p, "Falta decidir");
  assert.equal(codigoDe("emma"), emma);
  await p.getByLabel("Qué hacer con Héctor de Mentira").selectOption("clase.hector.nuevo@example.com");
  await p.getByLabel("Qué hacer con Emma de Mentira").selectOption("conservar");
  assert.equal(await cargar.innerText(), "Cargar la lista y borrar a 1 persona");
  await cargar.click();
  await ve(p, "Quién está guardado (19)");
  assert.deepEqual([codigoDe("emma"), codigoDe("hector.nuevo"), codigoDe("saul")], [emma, hector, ""]);
  assert.ok(Number(dentro(`select count(*) from public.registros where codigo = '${saul}'`)) > 0);

  const fila = p.locator("tr", { hasText: "clase.rita@example.com" });
  await fila.getByRole("button", { name: "Borrar" }).click();
  await fila.getByRole("button", { name: "Cancelar" }).click();
  assert.notEqual(codigoDe("rita"), "");
  await fila.getByRole("button", { name: "Borrar" }).click();
  await fila.getByRole("button", { name: "Sí, borrar" }).click();
  await ve(p, "Quién está guardado (18)");
  assert.equal(codigoDe("rita"), "");
  await p.getByRole("link", { name: "La clase", exact: true }).click();
  await ve(p, "Ya no están en la lista (3)");
  assert.deepEqual(p.fallos, []);
});

test("el índice con lo que no es público: solo para el profesor, y lo que corrige y pide se guarda", async () => {
  const carpeta = mkdtempSync(join(tmpdir(), "indice-")), cargar = (...a) => execFileSync("node", [new URL("../../base-de-datos/cargar-material.mjs", import.meta.url).pathname, ...a],
    { env: { ...process.env, REGISTRO_DATOS: DATOS, LLAVE_DEL_MATERIAL: dentro(`select privado.crear_llave('material', codigo) from privado.personas where correo = '${DOCENTE}'`) } }).toString();
  const xml = (n) => `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>1</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><note><pitch><step>${n}</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note></measure></part></score-partwise>`;
  const poner = (f, x) => writeFileSync(join(carpeta, f), JSON.stringify(x));
  for (const d of ["dibujos", "partituras"]) mkdirSync(join(carpeta, d));
  poner("material.json", { al: "2026-12-29", colecciones: [{ id: "c", titulo: "Una colección" }], publicados: {}, fichas: [{ col: "c", id: "x1", obra: "Mozart, «Kyrie»", procedencia: "real", clase: "vocal", uso: ["cuestionario"], estado: "revisar", dibujo: ["c", "x1"], partitura: ["c", "x1"] }] });
  poner("dibujos/c.json", { x1: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" width="90" height="90"/>' }); poner("partituras/c.json", { x1: xml("C") });

  const antes = await abrir(DOCENTE, "#temas");                       // sin nada cargado, el índice de siempre
  await ve(antes, "Índice de temas y fragmentos");
  assert.match(cargar("subir", carpeta), /^2 dibujos y partituras: 2 nuevos/);
  assert.match(cargar("subir", carpeta), /: 0 nuevos o cambiados, 0 quitados\. Fichas: iguales/);

  const p = await abrir(DOCENTE, "#temas"), ficha = p.locator(".ficha");
  await p.getByRole("button", { name: "Buscar en todo el material" }).click();
  await p.getByRole("searchbox").fill("kyrie");
  await p.waitForFunction(() => document.querySelector(".ficha img")?.naturalWidth > 0);
  const [bajada] = await Promise.all([p.waitForEvent("download"), ficha.getByRole("button", { name: "Descargar para MuseScore" }).click()]);
  assert.match(bajada.suggestedFilename(), /^x1[ _]Mozart[ _]Kyrie\.zip$/);      // el WebKit de las pruebas cambia los espacios
  await ficha.getByRole("button", { name: "Subir la corregida" }).click();
  await ficha.getByLabel("Archivo").setInputFiles({ name: "corregida.musicxml", mimeType: "text/xml", buffer: Buffer.from(xml("D")) });
  await ficha.locator("form .devuelta img").waitFor({ timeout: 30000 });       // dibujada de verdad, con el programa que va aparte
  await ficha.getByLabel("Qué has cambiado").fill("Era un re");
  await ficha.getByRole("button", { name: "Subirla" }).click();
  await ficha.getByText("Pedido, pendiente").waitFor();

  cargar("apuntes", join(carpeta, "apuntes.json"));
  const [a] = JSON.parse(readFileSync(join(carpeta, "apuntes.json"), "utf8"));
  assert.deepEqual([a.de, a.texto, a.partitura.nombre], ["x1", "Era un re", "corregida.musicxml"]);
  poner("respuestas.json", [{ id: a.id, situacion: "hecha", respuesta: "Cambiado a re." }]);
  assert.match(cargar("contestar", join(carpeta, "respuestas.json")), /contestada/);
  await p.reload();
  await p.getByRole("button", { name: "Buscar en todo el material" }).click();
  await p.getByRole("searchbox").fill("kyrie");
  await ficha.getByText("Cambiado a re.").waitFor();
  assert.deepEqual([...antes.fallos, ...p.fallos], []);
  rmSync(carpeta, { recursive: true });
});
