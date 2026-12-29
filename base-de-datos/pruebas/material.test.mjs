// Lo que añade 016-material.sql: el material del índice de temas y las correcciones del profesor.
//   ./levantar.sh base-de-datos/pruebas/material.test.mjs   (desde la raíz)
import test from "node:test";
import assert from "node:assert/strict";

import { execFileSync } from "node:child_process";
const { ENTRADA, DATOS, CLAVE, PG } = process.env;
const dentro = (sql) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"], { input: sql }).toString().trim();
const crearLlave = (para, correo) => ({ llave: dentro(`select privado.crear_llave('${para}', codigo) from privado.personas where correo = '${correo}'`) });
// `quien`: la ficha de una cuenta, { llave } o nada.
async function pedir(url, quien, cuerpo) {
  const r = await fetch(url, { method: cuerpo === undefined ? "GET" : "POST", body: cuerpo && JSON.stringify(cuerpo),
    headers: { "content-type": "application/json", ...(quien?.llave ? { "x-llave": quien.llave } : quien && { authorization: `Bearer ${quien}` }) } });
  const t = await r.text();
  return { bien: r.ok, datos: t ? JSON.parse(t) : null };
}
const entrar = async (correo) => (await pedir(`${ENTRADA}/token?grant_type=password`, undefined, { email: correo, password: CLAVE })).datos.access_token;
const rpc = (quien, f, cuerpo = {}) => pedir(`${DATOS}/rpc/${f}`, quien, cuerpo);
const profesora = await entrar("profesora@example.com"), otro = await entrar("docente@murciaeduca.es"), ana = await entrar("ana@example.com");
const llave = crearLlave("material", "profesora@example.com"), otraLlave = crearLlave("material", "docente@murciaeduca.es"), puente = crearLlave("puente", "profesora@example.com");
const H = "0123456789abcdef", pieza = (clave, datos = "x", huella = H) => ({ clave, huella, datos });
const DEL_PROFESOR = { leer_material: { p_claves: ["fichas"] }, apuntes_del_material: {}, apuntar_material: { p_id: "a", p_datos: { de: "x", al: "1" } } };
const DE_LA_LLAVE = { material_cargado: {}, poner_material: { p_piezas: [pieza("fichas")] }, quitar_material: { p_claves: ["a"] }, contestar_material: { p_id: "a", p_situacion: "hecha", p_respuesta: "x" }, apuntes_del_material: {} };

test("ni un alumno, ni quien no ha entrado, ni otra llave pueden nada; el profesor lee y la llave carga", async () => {
  for (const [f, cuerpo] of Object.entries({ ...DEL_PROFESOR, ...DE_LA_LLAVE })) for (const quien of [undefined, ana, puente, { llave: "material_inventada" }]) assert.equal((await rpc(quien, f, cuerpo)).bien, false, f);
  for (const f of ["leer_material", "apuntar_material"]) assert.equal((await rpc(llave, f, DEL_PROFESOR[f])).bien, false, f);
  for (const f of ["poner_material", "quitar_material", "contestar_material"]) assert.equal((await rpc(profesora, f, DE_LA_LLAVE[f])).bien, false, f);
});

test("la llave del material no alcanza a nada de los alumnos", async () => {
  for (const t of ["grupos", "matriculas", "pasadas", "registros", "personas", "anotaciones"]) assert.equal((await rpc(llave, "leer_tabla", { p_tabla: t })).datos.details, "llave_mal", t);
  for (const f of ["puente_pendientes", "puente_anotaciones", "puente_entradas_nuevas"]) assert.equal((await rpc(llave, f)).datos.details, "llave_mal", f);
  for (const f of ["nombres_de_mis_alumnos", "resumen_de_alumnos", "practicando_ahora"]) assert.equal((await rpc(llave, f)).bien, false, f);
  for (const t of ["pasadas", "registros", "matriculas", "anotaciones"]) { const r = await pedir(`${DATOS}/${t}`, llave); assert.ok(!r.bien || r.datos.length === 0, t); }
});

test("las tablas no se alcanzan por la interfaz de datos", async () => {
  for (const t of ["material", "material_apuntes"]) for (const f of [undefined, ana, profesora, llave]) assert.equal((await pedir(`${DATOS}/${t}`, f)).bien, false);
});

test("se carga, se sustituye y se lee; otro profesor no lo ve ni lo cambia", async () => {
  assert.equal((await rpc(llave, "poner_material", { p_piezas: [pieza("fichas", "{\"é\":1}"), pieza("dibujos/c/x_1,1", "uno")] })).datos, 2);
  await rpc(llave, "poner_material", { p_piezas: [pieza("dibujos/c/x_1,1", "dos", "f".repeat(16))] });
  assert.deepEqual((await rpc(llave, "material_cargado")).datos, { fichas: H, "dibujos/c/x_1,1": "f".repeat(16) });
  assert.deepEqual((await rpc(profesora, "leer_material", { p_claves: ["fichas", "dibujos/c/x_1,1", "no-hay"] })).datos, { fichas: "{\"é\":1}", "dibujos/c/x_1,1": "dos" });
  assert.deepEqual((await rpc(otraLlave, "material_cargado")).datos, {});
  assert.deepEqual((await rpc(otro, "leer_material", { p_claves: ["fichas"] })).datos, {});
  assert.equal((await rpc(otraLlave, "quitar_material", { p_claves: ["dibujos/c/x_1,1"] })).datos, 0);
  await rpc(otraLlave, "poner_material", { p_piezas: [pieza("dibujos/c/x_1,1", "tres")] });
  assert.deepEqual((await rpc(profesora, "leer_material", { p_claves: ["dibujos/c/x_1,1"] })).datos, { "dibujos/c/x_1,1": "dos" });
  assert.equal((await rpc(llave, "quitar_material", { p_claves: ["fichas", "dibujos/c/x_1,1"] })).datos, 1, "la lista de fichas no se quita");
});

test("lo mal formado no entra, ni a medias", async () => {
  const antes = (await rpc(llave, "material_cargado")).datos;
  for (const mal of [[], {}, null, [pieza("bien"), pieza("../mal<b>")], [pieza("bien"), { clave: "sin-datos", huella: H }], [pieza("bien", "x", "no es una huella")], [pieza("a"), pieza("a")], [pieza("a", "")], [3]]) {
    const r = await rpc(llave, "poner_material", { p_piezas: mal });
    assert.equal(r.datos.details, "material_mal", JSON.stringify([mal, r]));
  }
  assert.deepEqual((await rpc(llave, "material_cargado")).datos, antes);
  for (const [id, datos] of [["a b", { de: "x", al: "1" }], ["a", { de: "x" }], ["a", []], ["a", null], ["a", { de: "x", al: "1", texto: "x".repeat(300001) }]])
    assert.equal((await rpc(profesora, "apuntar_material", { p_id: id, p_datos: datos })).datos.details, "apunte_mal", id);
});

test("los apuntes se guardan sin duplicar, y la llave solo puede contestar los pendientes", async () => {
  const x = { de: "x1", al: "1", texto: "Pásalo a 3/4", situacion: "pendiente" };
  for (let i = 0; i < 2; i++) await rpc(profesora, "apuntar_material", { p_id: "1-a", p_datos: { id: "otro", ...x } });
  for (const quien of [profesora, llave]) assert.deepEqual((await rpc(quien, "apuntes_del_material")).datos, [{ id: "1-a", ...x }]);
  for (const quien of [otro, otraLlave]) assert.deepEqual((await rpc(quien, "apuntes_del_material")).datos, []);
  assert.equal((await rpc(otraLlave, "contestar_material", { p_id: "1-a", p_situacion: "hecha", p_respuesta: "Hecho." })).datos, false);
  assert.equal((await rpc(llave, "contestar_material", { p_id: "1-a", p_situacion: "retirada", p_respuesta: "x" })).datos.details, "apunte_mal");
  assert.equal((await rpc(llave, "contestar_material", { p_id: "1-a", p_situacion: "hecha", p_respuesta: "Hecho." })).datos, true);
  assert.equal((await rpc(llave, "contestar_material", { p_id: "1-a", p_situacion: "no", p_respuesta: "Otra vez." })).datos, false);
  assert.deepEqual((await rpc(profesora, "apuntes_del_material")).datos, [{ id: "1-a", ...x, situacion: "hecha", respuesta: "Hecho." }]);
});

test("crear otra llave anula la anterior", async () => {
  const nueva = crearLlave("material", "profesora@example.com");
  assert.equal((await rpc(llave, "material_cargado")).datos.details, "llave_mal");
  assert.equal((await rpc(nueva, "material_cargado")).bien, true);
});
