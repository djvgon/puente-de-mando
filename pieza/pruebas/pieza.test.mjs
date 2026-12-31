// La pieza común en un navegador de verdad, contra una copia de Supabase, provocando los fallos.
//   base-de-datos/pruebas/levantar.sh pieza/pruebas/pieza.test.mjs
//   NAVEGADOR=webkit|firefox   para repetirlas en otro navegador
import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { servir } from "./servidor.mjs";

const { ENTRADA, DATOS, CLAVE, LLAVE = "", PG, NAVEGADOR = "chromium", BUZON } = process.env;
let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { playwright = createRequire(execFileSync("npm", ["root", "-g"]).toString().trim() + "/")("playwright"); }

let s, navegador;
const abiertos = [];
before(async () => { s = await servir({ ENTRADA, DATOS, LLAVE }); navegador = await playwright[NAVEGADOR].launch(); });
after(async () => { await navegador?.close(); s?.cerrar(); });
afterEach(async () => { s.averia = () => null; s.peticiones.length = 0; await Promise.all(abiertos.splice(0).map((c) => c.close())); });

// Un aparato: su propio almacenamiento, como un ordenador distinto.
async function aparato({ metodo = "clave", preparar } = {}) {
  const c = await navegador.newContext();
  abiertos.push(c);
  await c.addInitScript((conf) => { globalThis.CONFIGURACION_DE_PRUEBAS = conf; }, { direccion: s.origen, llavePublica: "inventada", metodo });
  if (preparar) await c.addInitScript(preparar);
  return c;
}
async function abrir(c, ruta = "/demostracion/") {
  const p = await c.newPage();
  p.fallos = [];
  p.on("pageerror", (e) => p.fallos.push(e.message));
  await p.goto(s.origen + ruta);
  await p.waitForFunction(() => globalThis.puente);
  return p;
}
// Al cerrarse, las páginas de la comprobación anterior avisan de que se van: que no se cuenten en la siguiente.
const sinRestos = async () => { await new Promise((f) => setTimeout(f, 500)); s.peticiones.length = 0; };
const enBarra = (p, texto) => p.locator("#barra, #puerta").getByText(texto).first().waitFor({ timeout: 15000 });
async function entrar(p, alias, clave = CLAVE) {
  const f = p.locator("#barra form, #puerta form");   // nunca hay dos a la vez
  await f.locator("[name=correo]").fill(`${alias}@example.com`);
  await f.locator("[name=clave]").fill(clave);
  await f.locator("button").click();
}
async function dentroDe(c, alias) { const p = await abrir(c); await entrar(p, alias); await enBarra(p, "Practicas como"); await p.locator("#ficha form").waitFor(); return p; }
const alDia = (p) => p.waitForFunction(() => puente.estado.pendientes === 0 && puente.estado.guardado === "al_dia", null, { timeout: 25000 });
const estado = (p) => p.evaluate(() => puente.estado);
const idFicha = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("demostracion.ficha")).pasada);
const guardar = (ruta) => ruta.includes("guardar_registro") || ruta.includes("abrir_pasada") || ruta.includes("terminar_pasada");

const BUENAS = [["5", "6"], ["7+", "64"], ["6", "5"]];
async function comprobar(p, respuestas) {
  for (const [i, r] of respuestas.entries()) await p.locator(`[name=n${i}][value="${r}"]`).check();
  await p.getByRole("button", { name: "Comprobar" }).click();
}
const siguiente = (p) => p.getByRole("button", { name: "Siguiente" }).click();
// Ficha entera: el segundo ejercicio se falla y se corrige. 5 de 6 al primer intento.
async function fichaEntera(p, trasCada = async () => {}) {
  for (const [k, buena] of BUENAS.entries()) {
    if (k === 1) { await comprobar(p, ["7+", "5"]); await trasCada(); }
    await comprobar(p, buena); await trasCada();
    await siguiente(p); await trasCada();
  }
  await p.getByText("Ficha terminada").waitFor();
}

// Lo que hay de verdad en la base de datos, preguntado sin pasar por la pieza.
const acreditaciones = {};
const acreditacion = (alias) => (acreditaciones[alias] ??= sesionDe(alias).then((x) => x.access_token));
async function sesionDe(alias) {
  const r = await fetch(`${ENTRADA}/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json", ...(LLAVE && { apikey: LLAVE }) },
    body: JSON.stringify({ email: `${alias}@example.com`, password: CLAVE }) });
  return r.json();
}
async function mirar(alias, ruta) {
  const r = await fetch(`${DATOS}/${ruta}`, { headers: { authorization: `Bearer ${await acreditacion(alias)}`, ...(LLAVE && { apikey: LLAVE }) } });
  assert.ok(r.ok, `${ruta}: ${r.status}`);
  return r.json();
}
const pasada = async (alias, id) => (await mirar(alias, `pasadas?id=eq.${id}&select=*,registros(*)`))[0];
const fotos = (p) => p.registros.filter((r) => r.tipo === "foto").map((r) => [r.ejercicio, r.intento, r.aciertos]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const ENTERA = [[1, 1, 2], [2, 1, 1], [2, 2, 2], [3, 1, 2]];
function comprobarEntera(p) {
  assert.deepEqual(fotos(p), ENTERA);
  assert.ok(p.terminada_en);
  assert.equal(p.valores.NOTA, "8,3");
}

test("entra, practica y todo se guarda solo, con la nota cuadrada", async () => {
  const p = await dentroDe(await aparato(), "ana");
  assert.equal((await estado(p)).nombre, "Ana Inventada");
  const id = await idFicha(p);
  await fichaEntera(p);
  await alDia(p);
  const g = await pasada("ana", id);
  comprobarEntera(g);
  assert.deepEqual([g.lecciones, g.repartida, g.tipo], [["A-7"], true, "ficha"]);
  assert.equal(g.registros.filter((r) => r.tipo === "ejercicio").length, 3);
  assert.deepEqual((await mirar("profesora", `notas_que_no_cuadran?pasada_id=eq.${id}`)), []);
  await p.getByText("No llega al mínimo, que es 9").waitFor();
  assert.deepEqual(p.fallos, []);
});

test("sin conexión a mitad de ficha: sigue, y al volver llega entera y una sola vez", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana"), id = await idFicha(p);
  await comprobar(p, BUENAS[0]); await alDia(p);
  await c.setOffline(true);
  await siguiente(p);
  await comprobar(p, ["7+", "5"]); await comprobar(p, BUENAS[1]); await siguiente(p);
  await comprobar(p, BUENAS[2]); await siguiente(p);
  await p.getByText("Ficha terminada").waitFor();
  await enBarra(p, /Sin conexión: \d cosas por enviar/);
  assert.equal(fotos(await pasada("ana", id)).length, 1);
  await c.setOffline(false);
  await alDia(p);
  comprobarEntera(await pasada("ana", id));
});

test("una red que falla continuamente ni pierde ni duplica nada", async () => {
  const p = await dentroDe(await aparato(), "cloe"), id = await idFicha(p);
  await alDia(p);
  let n = 0;
  const modos = ["antes", null, "despues", { estado: 200, texto: "<html>Página bloqueada</html>" }, null, { estado: 503, texto: "caído" }, "despues"];
  s.averia = ({ ruta }) => (guardar(ruta) ? modos[n++ % modos.length] : null);
  await fichaEntera(p);
  // Se despierta como lo haría el teléfono al volver a la página, para no esperar a cada reintento.
  for (let i = 0; i < 60 && (await estado(p)).pendientes; i++) { await p.evaluate(() => dispatchEvent(new Event("online"))); await p.waitForTimeout(150); }
  await alDia(p);
  assert.ok(n > 15, `solo ${n} envíos`);
  const g = await pasada("cloe", id);
  comprobarEntera(g);
  assert.equal(g.registros.filter((r) => r.tipo === "ejercicio").length, 3);
  assert.equal((await estado(p)).apartados, 0);
});

test("se cierra la página sin conexión: al volver otro día se envía lo pendiente", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana"), id = await idFicha(p);
  await alDia(p);
  s.averia = ({ ruta }) => (guardar(ruta) ? "antes" : null);
  await fichaEntera(p);
  assert.ok((await estado(p)).pendientes >= 7);
  await p.close({ runBeforeUnload: false });
  assert.equal(fotos(await pasada("ana", id)).length, 0);
  s.averia = () => null;
  await alDia(await abrir(c));
  comprobarEntera(await pasada("ana", id));
});

test("se cierra la página justo al pulsar «Comprobar»", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana"), id = await idFicha(p);
  await alDia(p);
  s.averia = ({ ruta }) => new Promise((f) => setTimeout(f, guardar(ruta) ? 300 : 0, null));
  await comprobar(p, BUENAS[0]);
  await p.close();
  await alDia(await abrir(c));
  assert.deepEqual(fotos(await pasada("ana", id)), [[1, 1, 2]]);
});

test("al recargar continúa la ficha y el número de intento, y el primero se conserva", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana"), id = await idFicha(p);
  await comprobar(p, ["6", "5"]);
  await p.reload(); await p.waitForFunction(() => globalThis.puente); await p.locator("#ficha form").waitFor();
  assert.equal(await idFicha(p), id);
  await c.setOffline(true);
  await comprobar(p, ["5", "5"]);
  await c.setOffline(false);
  await p.reload(); await p.locator("#ficha form").waitFor();
  await comprobar(p, BUENAS[0]);
  await alDia(p);
  const g = await pasada("ana", id);
  assert.deepEqual(fotos(g), [[1, 1, 0], [1, 2, 1], [1, 3, 2]]);
  assert.equal(g.registros.filter((r) => r.tipo === "reanudacion").length, 2);
});

test("ordenador compartido: lo pendiente de Ana no acaba en la cuenta de Cloe", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana"), deAna = await idFicha(p);
  await alDia(p);
  s.averia = ({ ruta }) => (guardar(ruta) ? "antes" : null);
  await comprobar(p, BUENAS[0]);
  await p.locator("#barra").getByRole("button", { name: "Salir" }).click();
  await enBarra(p, /Queda por enviar 1 cosa de Ana Inventada/);
  await p.locator("#barra").getByRole("button", { name: "Salir igualmente" }).click();
  await enBarra(p, "No has iniciado sesión");
  s.averia = () => null;
  s.peticiones.length = 0;

  await entrar(p, "cloe");
  await enBarra(p, "Cloe Inventada");
  await p.locator("#ficha form").waitFor();
  const deCloe = await idFicha(p);
  assert.notEqual(deCloe, deAna);                         // no hereda la ficha a medias
  await comprobar(p, BUENAS[0]); await alDia(p);
  assert.ok(!s.peticiones.some((x) => x.cuerpo?.p_pasada_id === deAna));
  assert.equal(fotos(await pasada("ana", deAna)).length, 0);
  assert.equal(await pasada("cloe", deAna), undefined);

  await p.locator("#barra").getByRole("button", { name: "Salir" }).click();
  await enBarra(p, "No has iniciado sesión");
  await entrar(p, "ana");
  await enBarra(p, "Ana Inventada"); await alDia(p);
  assert.deepEqual(fotos(await pasada("ana", deAna)), [[1, 1, 2]]);
  assert.equal(await pasada("ana", deCloe), undefined);
});

test("si en otra pestaña cambia la persona, esta deja de guardar a nombre de la anterior", async () => {
  const c = await aparato(), una = await dentroDe(c, "ana"), deAna = await idFicha(una);
  await alDia(una);
  await una.evaluate((id) => { globalThis.vieja = puente.retomarFicha(id); }, deAna);
  const otra = await abrir(c);
  await alDia(otra);
  await otra.locator("#barra").getByRole("button", { name: "Salir" }).click();
  await enBarra(una, "No has iniciado sesión");
  const foto = () => una.evaluate(() => vieja.foto({ ejercicio: 1, segundos: 1, aciertos: 2, total: 2, datos: { notas: [{ bien: true, cifra: "5" }] } }));
  assert.deepEqual(await foto(), { guardada: false, por: "nadie_dentro" });
  await entrar(otra, "cloe");
  await enBarra(una, "Cloe Inventada");
  assert.deepEqual(await foto(), { guardada: false, por: "otra_persona" });
  assert.equal(await una.evaluate((id) => puente.retomarFicha(id), deAna), null);
});

test("salir sin conexión borra la sesión: al recargar no vuelve a entrar sola", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana");
  await alDia(p);
  s.averia = ({ ruta }) => (ruta.startsWith("/auth") ? "antes" : null);
  await p.locator("#barra").getByRole("button", { name: "Salir" }).click();
  await enBarra(p, "No has iniciado sesión");
  s.averia = () => null;
  await p.reload(); await p.waitForFunction(() => globalThis.puente);
  assert.equal((await estado(p)).dentro, false);
  assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes("Ana Inventada"));
});

test("sesión caducada a mitad de ficha: lo hecho espera en el aparato y se guarda al volver a entrar", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana"), id = await idFicha(p);
  await alDia(p);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.endsWith("sesion")) localStorage.removeItem(k); });
  await comprobar(p, BUENAS[0]);
  await enBarra(p, "Tu sesión se ha cerrado");
  s.averia = ({ ruta }) => (ruta.startsWith("/auth") ? { estado: 503, texto: "" } : null);
  await entrar(p, "ana");                                  // y si justo entonces no se puede entrar, tampoco se pierde
  await p.waitForTimeout(500);
  assert.equal((await estado(p)).pendientes, 1);
  s.averia = () => null;
  await entrar(p, "ana");
  await alDia(p);
  assert.deepEqual(fotos(await pasada("ana", id)), [[1, 1, 2]]);
});

test("una acreditación vencida se renueva sola", async () => {
  const p = await dentroDe(await aparato(), "ana"), id = await idFicha(p);
  await alDia(p);
  let vencidas = 0;
  s.averia = ({ ruta }) => (guardar(ruta) && !vencidas++ ? { estado: 401, texto: '{"code":"PGRST303","message":"JWT expired","details":null}' } : null);
  await comprobar(p, BUENAS[0]);
  await p.waitForFunction(() => puente.estado.pendientes === 0);
  assert.ok(s.peticiones.some((x) => x.ruta === "/auth/v1/token"));
  assert.deepEqual(fotos(await pasada("ana", id)), [[1, 1, 2]]);
});

test("un correo que no está en la lista no conserva la sesión ni guarda nada, y la profesora se entera", async () => {
  const p = await abrir(await aparato());
  await entrar(p, "visitante");
  await enBarra(p, "Esta cuenta no está en la lista de tu profesor");
  assert.equal((await estado(p)).dentro, false);
  await p.waitForFunction(() => !Object.keys(localStorage).some((k) => k.endsWith("sesion")));
  assert.equal(await p.evaluate(() => puente.abrirFicha({ modo: "Análisis", titulo: "x", lecciones: ["A-7"], fragmentos: ["x"] }).id), null);
  assert.ok(!s.peticiones.some((x) => guardar(x.ruta)));
  const r = await fetch(`${DATOS}/rpc/entradas_rechazadas`, { method: "POST", headers: { authorization: `Bearer ${await acreditacion("profesora")}`, ...(LLAVE && { apikey: LLAVE }) } });
  assert.ok((await r.json()).some((x) => x.correo === "visitante@example.com"));
});

test("si la entrada no funciona, se puede practicar como visitante, con aviso y sin guardar", async () => {
  s.averia = ({ ruta }) => (ruta.startsWith("/auth") ? "antes" : null);
  const p = await abrir(await aparato());
  await p.locator("#puerta").getByText("Ahora mismo no se puede entrar").waitFor();
  await p.locator("#puerta").getByRole("button", { name: "Practicar sin guardar" }).click();
  await fichaEntera(p);
  await enBarra(p, "lo que practiques no se guarda");
  assert.ok(!s.peticiones.some((x) => guardar(x.ruta)));
  assert.deepEqual(p.fallos, []);
});

test("con la entrada en marcha, la ficha repartida pide entrar; una contraseña mala no abre la puerta", async () => {
  const p = await abrir(await aparato());
  await p.locator("#puerta").getByText("Para hacer esta ficha").waitFor();
  await entrar(p, "ana", "mala");
  await enBarra(p, "El correo o la contraseña no son correctos");
  assert.equal(await p.getByRole("button", { name: "Practicar sin guardar" }).count(), 0);
  assert.equal(await p.locator("#ficha").isVisible(), false);
});

// Lo que haría Google: devolver al alumno a la página de la que salió.
const volverDeGoogle = (consulta, con) => ({ estado: 302, cabeceras: { location: `${consulta.get("redirect_to")}?${con}` }, texto: "" });

test("con Google: se vuelve a la misma ficha, y si algo falla se dice y se puede practicar", async () => {
  const c = await aparato({ metodo: "google" });
  let pedida;
  s.averia = ({ ruta, consulta }) => {
    if (ruta !== "/auth/v1/authorize") return null;
    pedida = consulta;
    return volverDeGoogle(consulta, "error=access_denied&error_description=Bloqueado+por+el+centro");
  };
  const p = await abrir(c, "/demostracion/?r=5#ficha=abc");
  await p.getByRole("button", { name: "Entrar con Google" }).click();
  await enBarra(p, /Bloqueado por el centro/);
  assert.equal(pedida.get("prompt"), "select_account");
  assert.equal(p.url(), `${s.origen}/demostracion/?r=5#ficha=abc`);
  await p.getByRole("button", { name: "Practicar sin guardar" }).waitFor();
});

test("al volver de Google con la cuenta de otra persona, la ficha y lo pendiente siguen siendo de su dueña", async () => {
  const c = await aparato({ metodo: "google" });
  let vuelve = "ana";
  s.averia = async ({ ruta, consulta }) => ruta === "/auth/v1/authorize" ? volverDeGoogle(consulta, "code=inventado")
    : consulta.get("grant_type") === "pkce" ? { estado: 200, cabeceras: { "content-type": "application/json" }, texto: JSON.stringify(await sesionDe(vuelve)) } : null;
  const entrarGoogle = (p) => p.getByRole("button", { name: "Entrar con Google" }).click();
  const p = await abrir(c, "/demostracion/#ficha=abc");
  await entrarGoogle(p);
  await enBarra(p, "Ana Inventada"); await p.locator("#ficha form").waitFor(); await alDia(p);
  assert.equal(p.url(), `${s.origen}/demostracion/#ficha=abc`);
  const id = await idFicha(p);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.endsWith("sesion")) localStorage.removeItem(k); });
  await comprobar(p, BUENAS[0]);
  await enBarra(p, "Tu sesión se ha cerrado");
  vuelve = "cloe";
  await entrarGoogle(p);
  await enBarra(p, "Cloe Inventada"); await p.locator("#ficha form").waitFor(); await alDia(p);
  assert.notEqual(await idFicha(p), id);
  assert.equal(fotos(await pasada("ana", id)).length, 0);
  await p.locator("#barra").getByRole("button", { name: "Salir" }).click();
  await enBarra(p, "No has iniciado sesión");
  vuelve = "ana";
  await entrarGoogle(p);
  await enBarra(p, "Ana Inventada"); await alDia(p);
  assert.deepEqual(fotos(await pasada("ana", id)), [[1, 1, 2]]);
  assert.deepEqual(p.fallos, []);
});

// ---------- Entrar con un código que llega al correo ----------
const conBuzon = { skip: BUZON ? false : "solo en la copia local, que tiene un buzón de mentira" };
const caja = (p) => p.locator("#barra form, #puerta form");
async function correosDe(correo) {
  const { messages } = await (await fetch(`${BUZON}/api/v1/search?query=${encodeURIComponent(`to:${correo}`)}`)).json();
  return Promise.all(messages.map(async (m) => (await (await fetch(`${BUZON}/api/v1/message/${m.ID}`)).json()).Text));   // el último, primero
}
const codigoDe = async (correo) => /\b\d{6}\b/.exec((await correosDe(correo))[0])[0];
async function pedirCodigo(p, correo) {
  await caja(p).locator("[name=correo]").fill(correo);
  await caja(p).getByRole("button", { name: "Enviarme un código" }).click();
}
async function teclear(p, codigo) {
  await caja(p).locator("[name=codigo]").fill(codigo);
  await caja(p).getByRole("button", { name: "Entrar", exact: true }).click();
}

test("con un código: se pide, aguanta una recarga y un error al teclearlo, y al acertar se entra y se guarda", conBuzon, async () => {
  const c = await aparato({ metodo: "codigo" }), p = await abrir(c);
  await pedirCodigo(p, " Ana@Example.com ");                 // con mayúsculas y espacios, como lo pondría un móvil
  await enBarra(p, "Te hemos enviado un código a ana@example.com");
  await p.setViewportSize({ width: 360, height: 640 });      // en un móvil estrecho, el aviso no se sale de la caja
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await caja(p).locator("[name=codigo]").evaluate((e) => e.matches(":focus")));
  const [texto] = await correosDe("ana@example.com");
  assert.doesNotMatch(texto, /https?:/);                     // sin enlaces: solo el código
  await p.reload(); await p.waitForFunction(() => globalThis.puente);
  const bueno = await codigoDe("ana@example.com");
  await teclear(p, bueno === "111111" ? "222222" : "111111");
  await enBarra(p, "Ese código no es correcto o ha caducado");
  assert.equal(await p.getByRole("button", { name: "Practicar sin guardar" }).count(), 0);
  await teclear(p, `${bueno.slice(0, 3)} ${bueno.slice(3)}`);
  await enBarra(p, "Ana Inventada"); await p.locator("#ficha form").waitFor();
  const id = await idFicha(p);
  await fichaEntera(p); await alDia(p);
  comprobarEntera(await pasada("ana", id));
  await p.locator("#barra").getByRole("button", { name: "Salir" }).click();
  await enBarra(p, "No has iniciado sesión");
  assert.equal(await caja(p).locator("[name=correo]").inputValue(), "");   // el siguiente no se encuentra su correo
  assert.deepEqual(p.fallos, []);
});

test("con un código: pedir otro demasiado pronto lo explica, y el último que llega es el que vale", conBuzon, async () => {
  const p = await abrir(await aparato({ metodo: "codigo" }));
  await pedirCodigo(p, "blas@example.com");
  await enBarra(p, "Te hemos enviado un código a blas@example.com");
  await caja(p).getByRole("button", { name: "Usar otro correo" }).click();
  assert.equal(await caja(p).locator("[name=correo]").inputValue(), "blas@example.com");
  await pedirCodigo(p, "blas@example.com");
  await enBarra(p, /Ya te hemos enviado un código hace un momento: usa ese. Podrás pedir otro dentro de \d segundos/);
  await p.waitForTimeout(4200);
  await caja(p).getByRole("button", { name: "Enviar otro código" }).click();
  await enBarra(p, "Te hemos enviado otro código a blas@example.com");
  assert.equal((await correosDe("blas@example.com")).length, 2);
  await teclear(p, await codigoDe("blas@example.com"));
  await enBarra(p, "Blas Inventado");
});

test("con un código: quien no está en la lista no se queda dentro, y a un correo de fuera no se le envía nada", conBuzon, async () => {
  const p = await abrir(await aparato({ metodo: "codigo" }));
  await pedirCodigo(p, "alguien@fuera.org");
  await enBarra(p, "Ese correo no es del centro. Escribe el tuyo, como nombre@alu.murciaeduca.es");
  assert.equal((await correosDe("alguien@fuera.org")).length, 0);
  const nuevo = `nuevo-${NAVEGADOR}@example.com`;            // del centro, pero sin apuntar en la lista
  await pedirCodigo(p, nuevo);
  await enBarra(p, `Te hemos enviado un código a ${nuevo}`);
  await teclear(p, await codigoDe(nuevo));
  await enBarra(p, "Esta cuenta no está en la lista de tu profesor");
  assert.equal((await estado(p)).dentro, false);
  const r = await fetch(`${DATOS}/rpc/entradas_rechazadas`, { method: "POST", headers: { authorization: `Bearer ${await acreditacion("profesora")}` } });
  assert.ok((await r.json()).some((x) => x.correo === nuevo));
});

test("con un código: si la sesión caduca, se vuelve a entrar sin perder la ficha y los errores se ven", conBuzon, async () => {
  const p = await abrir(await aparato({ metodo: "codigo" }));
  await pedirCodigo(p, "cloe@example.com");
  await enBarra(p, "Te hemos enviado un código");
  await teclear(p, await codigoDe("cloe@example.com"));
  await enBarra(p, "Cloe Inventada"); await p.locator("#ficha form").waitFor(); await alDia(p);
  const id = await idFicha(p);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.endsWith("sesion")) localStorage.removeItem(k); });
  await comprobar(p, BUENAS[0]);
  await enBarra(p, "Tu sesión se ha cerrado");
  await p.waitForTimeout(4200);
  await pedirCodigo(p, "cloe@example.com");
  await enBarra(p, "Te hemos enviado un código");
  await teclear(p, "12");
  await enBarra(p, "Ese código no es correcto o ha caducado");
  await teclear(p, await codigoDe("cloe@example.com"));
  await alDia(p);
  assert.deepEqual(fotos(await pasada("cloe", id)), [[1, 1, 2]]);
});

test("con un código: si el correo no sale, se dice y se puede practicar sin guardar; el profesor sigue teniendo Google", async () => {
  s.averia = ({ ruta }) => (ruta === "/auth/v1/otp" ? { estado: 500, cabeceras: { "content-type": "application/json" },
    texto: '{"code":500,"error_code":"unexpected_failure","msg":"Error sending magic link email"}' } : null);
  const p = await abrir(await aparato({ metodo: "codigo" }));
  await pedirCodigo(p, "ana@example.com");
  await enBarra(p, "Ahora mismo no se puede entrar. El servicio ha fallado");
  await p.getByRole("button", { name: "Practicar sin guardar" }).waitFor();
  let pedida;
  s.averia = ({ ruta, consulta }) => (ruta === "/auth/v1/authorize" ? (pedida = consulta, volverDeGoogle(consulta, "error=x&error_description=De+vuelta")) : null);
  await p.getByRole("button", { name: "Entrar como profesor" }).click();
  await enBarra(p, /De vuelta/);
  assert.equal(pedida.get("provider"), "google");
});

test("registrar con contraseña el correo de otra persona no sirve para entrar después en su cuenta", conBuzon, async () => {
  const pedir = async (ruta, cuerpo) => { const r = await fetch(ENTRADA + ruta, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }); return { estado: r.status, ...(await r.json()) }; };
  const email = `victima-${NAVEGADOR}@example.com`, password = "la-pone-otra-persona";
  assert.equal((await pedir("/signup", { email, password })).estado, 200);
  await new Promise((f) => setTimeout(f, 4200));
  assert.equal((await pedir("/otp", { email })).estado, 200);
  assert.equal((await pedir("/verify", { email, token: await codigoDe(email), type: "email" })).estado, 200);
  assert.equal((await pedir("/token?grant_type=password", { email, password })).estado, 400);
});

test("abrir la página otro día, sin poder hablar con el servicio: se practica enseguida y se guarda después", async () => {
  const c = await aparato(), p = await dentroDe(c, "cloe"), id = await idFicha(p);
  await alDia(p);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.endsWith("sesion")) {
    const x = JSON.parse(localStorage[k]); x.expires_at = 1000; localStorage[k] = JSON.stringify(x); } });
  await p.close();
  s.averia = () => "antes";
  const antes = Date.now(), q = await abrir(c);
  await q.locator("#ficha form").waitFor();
  assert.ok(Date.now() - antes < 4000, `${Date.now() - antes} ms`);
  await enBarra(q, "Cloe Inventada");
  await comprobar(q, BUENAS[0]);
  s.averia = () => null;
  await alDia(q);
  assert.deepEqual(fotos(await pasada("cloe", id)), [[1, 1, 2]]);
});

test("lo que el servicio rechaza no tapona lo demás, no se borra y queda apuntado sin datos", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana"), id = await idFicha(p);
  await alDia(p);
  await p.evaluate((id) => {
    const f = puente.retomarFicha(id);
    f.suceso("ayuda", { ejercicio: 1, datos: { cual: "x", nombre: "Ana Inventada" } });
  }, id);
  await comprobar(p, BUENAS[0]);
  await alDia(p);
  assert.equal((await estado(p)).apartados, 1);
  await enBarra(p, /No se ha podido guardar 1 cosa/);
  assert.deepEqual(fotos(await pasada("ana", id)), [[1, 1, 2]]);
  const errores = await mirar("profesora", "errores?order=id.desc&limit=1");
  assert.equal(errores[0].que, "guardar_registro ayuda: PT422 formato_incumplido");
  // Al día siguiente se vuelve a intentar.
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes(".aparte.")) {
    const e = JSON.parse(localStorage[k]); delete e.cuerpo.p_datos.nombre; e.apartado -= 13 * 3600000; localStorage[k] = JSON.stringify(e); } });
  await p.reload(); await p.waitForFunction(() => globalThis.puente);
  await alDia(p);
  assert.equal((await estado(p)).apartados, 0);
  assert.equal((await pasada("ana", id)).registros.filter((r) => r.tipo === "ayuda").length, 1);
});

for (const [caso, preparar] of [
  ["lleno", () => { const poner = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/\.(cola|ficha|orden)/.test(k)) throw new DOMException("", "QuotaExceededError"); return poner.call(this, k, v); }; }],
  ["prohibido", () => { Object.defineProperty(globalThis, "localStorage", { get() { throw new DOMException("", "SecurityError"); } }); }],
]) test(`con el almacenamiento ${caso} se guarda igual mientras haya red`, async () => {
  const c = await aparato({ preparar }), p = await abrir(c);
  await entrar(p, "cloe");
  await enBarra(p, "Practicas como");
  s.averia = ({ ruta }) => (guardar(ruta) ? "antes" : null);
  const id = await p.evaluate(() => {
    const f = puente.abrirFicha({ repartida: false, modo: "Análisis", titulo: "Tema 7 · sin sitio", lecciones: ["A-7"], fragmentos: ["x"] });
    f.foto({ ejercicio: 1, segundos: 3, aciertos: 1, total: 1, datos: { notas: [{ bien: true, cifra: "5" }] } });
    return f.id;
  });
  await enBarra(p, "Este navegador no deja guardar en el aparato");
  s.averia = () => null;
  await p.evaluate(() => dispatchEvent(new Event("online")));
  await alDia(p);
  assert.deepEqual(fotos(await pasada("cloe", id)), [[1, 1, 1]]);
});

test("dos pestañas a la vez no duplican ni se estorban", async () => {
  const c = await aparato(), a = await dentroDe(c, "ana"), idA = await idFicha(a);
  await alDia(a);
  const b = await c.newPage();
  await b.goto(s.origen + "/demostracion/"); await b.waitForFunction(() => globalThis.puente);
  s.averia = ({ ruta }) => new Promise((f) => setTimeout(f, guardar(ruta) ? 80 : 0, null));
  const hacer = (p, titulo) => p.evaluate((titulo) => {
    const f = puente.abrirFicha({ repartida: false, modo: "Análisis", titulo, lecciones: ["A-7"], fragmentos: ["x", "y"] });
    for (const e of [1, 2, 1, 2, 1]) f.foto({ ejercicio: e, segundos: 3, aciertos: 1, total: 1, datos: { notas: [{ bien: true, cifra: "5" }] } });
    return f.id;
  }, titulo);
  const [x, y] = await Promise.all([hacer(a, "Tema 7 · una"), hacer(b, "Tema 7 · otra")]);
  await alDia(a); await alDia(b);
  for (const id of [x, y]) assert.deepEqual(fotos(await pasada("ana", id)), [[1, 1, 1], [1, 2, 1], [1, 3, 1], [2, 1, 1], [2, 2, 1]]);
  assert.ok(idA);
});

test("lo que se anota justo cuando termina un envío no se queda esperando", async () => {
  const p = await dentroDe(await aparato(), "ana");
  await alDia(p);
  // Se anota algo a cada paso que da el navegador tras confirmarse un envío, para caer en todos los huecos.
  const peor = await p.evaluate(async () => {
    const f = puente.abrirFicha({ repartida: false, modo: "Análisis", titulo: "Tema 7 · huecos", lecciones: ["A-7"], fragmentos: ["x"] });
    const texto = Response.prototype.text;
    let peor = 0;
    for (let pasos = 0; pasos < 40; pasos++) {
      while (puente.estado.pendientes) await new Promise((r) => setTimeout(r, 5));
      const caido = new Promise((listo) => {
        Response.prototype.text = async function () {
          const t = await texto.call(this);
          Response.prototype.text = texto;
          (async () => { for (let i = 0; i < pasos; i++) await null; f.suceso("solucion", { ejercicio: 1 }); listo(); })();
          return t;
        };
      });
      f.suceso("solucion", { ejercicio: 1 });
      await caido;
      const desde = performance.now();
      while (puente.estado.pendientes && performance.now() - desde < 2000) await new Promise((r) => setTimeout(r, 5));
      peor = Math.max(peor, performance.now() - desde);
      if (peor >= 2000) return `se atasca a los ${pasos} pasos`;
    }
    return peor;
  });
  assert.ok(peor < 2000, String(peor));
});

test("el aspecto recogido: las iniciales, el menú, y el recuadro entero cuando algo va mal", async () => {
  const c = await aparato(), p = await dentroDe(c, "ana");
  await p.evaluate(() => { const d = document.createElement("div"); d.id = "otra"; document.body.prepend(d); puente.ponerBarra(d, { aspecto: "armonizar" }); });
  const otra = p.locator("#otra"), boton = otra.getByRole("button", { name: /^Tu cuenta: / }), sale = otra.getByRole("button", { name: "Salir" });
  assert.match(await boton.textContent(), /^\p{Lu}{1,2}$/u);
  assert.equal(await sale.isVisible(), false);
  await boton.click(); await sale.waitFor(); await otra.getByText("App en orden").waitFor();
  await otra.getByText((await estado(p)).nombre, { exact: true }).waitFor();
  await p.keyboard.press("Escape"); assert.equal(await sale.isVisible(), false);
  await boton.click(); await p.locator("h1").first().click(); assert.equal(await sale.isVisible(), false, "se cierra al pulsar fuera");
  assert.equal(await otra.getAttribute("data-forma"), "cuenta");
  await c.setOffline(true); await comprobar(p, BUENAS[0]);
  await otra.getByText(/Sin conexión/).waitFor(); assert.equal(await otra.getAttribute("data-forma"), "caja");
  await c.setOffline(false); await boton.waitFor({ timeout: 25000 });
  await alDia(p); await boton.click(); await sale.click();
  await p.waitForFunction(() => !puente.estado.dentro);
  assert.equal(await boton.count(), 0);
  assert.deepEqual(p.fallos, []);
});

test("la novedad de la entrada enciende el paso en que se está y deja de salir pasado su día", async () => {
  for (const [dia, sale] of [["2027-01-17T23:00:00", true], ["2027-01-18T00:30:00", false]]) {
    const c = await aparato({ metodo: "codigo" });
    await c.clock.setFixedTime(new Date(dia));
    const p = await abrir(c);
    await p.evaluate(() => { document.body.innerHTML = '<div id="nueva"></div>';
      puente.ponerPuerta(document.querySelector("#nueva"), { aspecto: "armonizar", novedad: { hasta: "2027-01-17", texto: "esto cambia.", guia: "sigue los pasos:", pasos: ["Uno", "Dos", "Tres"] } }); });
    await p.getByText("Para acceder a esta aplicación").waitFor();
    assert.equal(await p.getByText("esto cambia.").count(), +sale); assert.equal(await p.getByText("Para acceder a esta aplicación, sigue los pasos:").count(), +sale);
    assert.equal(await p.getByText("Para acceder a esta aplicación, entra con tu cuenta.").count(), +!sale);
    if (sale) {
      assert.equal(await p.locator("[aria-current=step]").textContent(), "1Uno");
      const letra = () => p.locator("input").evaluate((i) => parseFloat(getComputedStyle(i).fontSize));   // con menos de 16, el iPhone amplía la página al tocarlo y no vuelve
      assert.ok(await letra() >= 16);
      await p.getByLabel("Tu correo de estudiante").fill("ana@example.com"); await p.getByRole("button", { name: "Enviarme un código" }).click();
      await p.locator("[name=codigo]").waitFor(); assert.ok(await letra() >= 16); assert.equal(await p.locator("[aria-current=step]").textContent(), "3Tres");
    }
    await c.close();
  }
});

test("quien solo es profesor entra, y su práctica no se guarda", async () => {
  const p = await abrir(await aparato());
  await entrar(p, "profesor2");
  await enBarra(p, "Has entrado como profesor");
  await p.locator("#ficha form").waitFor();
  await comprobar(p, BUENAS[0]);
  assert.ok(!s.peticiones.some((x) => guardar(x.ruta)));
});

test("al dar de baja a un alumno deja de guardarse, y se le dice", { skip: PG ? false : "solo en la copia local" }, async () => {
  const sql = (t) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-qAt"], { input: t });
  const p = await dentroDe(await aparato(), "dario");
  await alDia(p);
  sql("update public.matriculas set activa = false where codigo = (select codigo from privado.personas where correo = 'dario@example.com')");
  try {
    await comprobar(p, BUENAS[0]);
    await enBarra(p, "Esta cuenta no está en la lista de tu profesor");
  } finally {
    sql("update public.matriculas set activa = true where codigo = (select codigo from privado.personas where correo = 'dario@example.com')");
  }
  await entrar(p, "dario");
  await enBarra(p, "Practicas como"); await alDia(p);     // lo que quedó pendiente llega si vuelve a la lista
  assert.ok((await mirar("dario", "registros?tipo=eq.foto")).length >= 1);
});

// Lo que el aparato dice de si se está trabajando. `document.hidden` se finge: en estas pruebas ninguna pestaña se tapa de verdad.
test("avisa de si se trabaja, se para o se sale, sin estorbar a lo demás", async () => {
  await sinRestos();
  const c = await aparato({ preparar: () => {
    let tapada = false, adelanto = 0;
    const reloj = Date.now;
    Date.now = () => reloj() + adelanto;
    Object.defineProperty(document, "hidden", { get: () => tapada });
    globalThis.tapar = (x) => { tapada = x; document.dispatchEvent(new Event("visibilitychange")); };
    globalThis.pasan = (s) => { adelanto += s * 1000; };
  } });
  const avisos = () => s.peticiones.filter((x) => x.ruta.endsWith("/estoy")).map((x) => x.cuerpo);
  const ultimo = async (vale) => { for (let i = 0; i < 100; i++) { const u = avisos().at(-1); if (u && vale(u)) return u; await new Promise((f) => setTimeout(f, 50)); } assert.fail(JSON.stringify(avisos())); };
  const p = await abrir(c);
  await p.waitForTimeout(300);
  assert.deepEqual(avisos(), []);                                      // sin haber entrado, nada
  await entrar(p, "cloe"); await p.locator("#ficha form").waitFor();
  assert.deepEqual(await ultimo(() => true), { p_quieto: 0, p_fuera: null, p_ayuda: false });
  await p.evaluate(() => { pasan(90); tapar(true); });
  const salio = await ultimo((x) => x.p_fuera !== null);
  assert.ok(salio.p_quieto >= 90 && salio.p_fuera === 0 && !salio.p_ayuda, JSON.stringify(salio));
  await p.evaluate(() => { pasan(30); tapar(false); });
  assert.ok((await ultimo((x) => x.p_fuera === null)).p_quieto <= 1);
  await p.evaluate(() => pasan(100));
  const antes = avisos().length;
  await p.mouse.click(5, 5);                                           // estaba parado y vuelve a tocar: se dice en el acto
  await ultimo(() => avisos().length > antes);
  // Una ayuda que se abre en otra ventana.
  await p.evaluate(() => { const id = JSON.parse(localStorage.getItem("demostracion.ficha")).pasada; puente.retomarFicha(id).suceso("ayuda", { ejercicio: 1, datos: { cual: "cifrados" } }); tapar(true); });
  assert.equal((await ultimo((x) => x.p_fuera !== null)).p_ayuda, true);
  await p.evaluate(() => tapar(false));
  await ultimo((x) => x.p_fuera === null);
  assert.deepEqual(p.fallos, []);
});

test("quien sale con un aviso todavía en camino no se queda como presente", async () => {
  await sinRestos();
  const c = await aparato({ preparar: () => {
    let tapada = false;
    Object.defineProperty(document, "hidden", { get: () => tapada });
    globalThis.tapar = (x) => { tapada = x; document.dispatchEvent(new Event("visibilitychange")); };
  } });
  const p = await abrir(c);
  let primero = true, soltar;                                          // el primer aviso, «aquí», se retiene por el camino
  await p.route("**/estoy", async (r) => { if (primero) { primero = false; await new Promise((f) => (soltar = f)); } await r.continue(); });
  const avisos = () => s.peticiones.filter((x) => x.ruta.endsWith("/estoy")).map((x) => x.cuerpo);
  const cuando = async (vale) => { for (let i = 0; i < 100; i++) { if (vale()) return; await new Promise((f) => setTimeout(f, 50)); } assert.fail(JSON.stringify(avisos())); };
  await entrar(p, "cloe"); await cuando(() => soltar);
  await p.evaluate(() => tapar(true));
  await cuando(() => avisos().length === 1);                           // la salida no ha esperado
  assert.notEqual(avisos()[0].p_fuera, null);
  soltar();
  await cuando(() => avisos().length >= 3);
  assert.equal(avisos()[1].p_fuera, null);                             // el retenido llega tarde…
  assert.notEqual(avisos().at(-1).p_fuera, null);                      // …y no se queda como la última palabra
  assert.deepEqual(p.fallos, []);
});

test("si la base de datos todavía no admite estos avisos, deja de darlos y se practica igual", async () => {
  await sinRestos();
  s.averia = ({ ruta }) => (ruta.endsWith("/estoy") ? { estado: 404, texto: '{"code":"PGRST202","message":"no existe"}' } : null);
  const p = await dentroDe(await aparato(), "cloe"), id = await idFicha(p);
  await fichaEntera(p);
  await alDia(p);
  comprobarEntera(await pasada("cloe", id));
  await p.evaluate(() => { dispatchEvent(new Event("pagehide")); });
  await p.waitForTimeout(300);
  assert.equal(s.peticiones.filter((x) => x.ruta.endsWith("/estoy")).length, 1);
  assert.equal((await estado(p)).guardado, "al_dia");
});
