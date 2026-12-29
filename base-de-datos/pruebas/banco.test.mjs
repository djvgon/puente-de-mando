// Lo que añade 014-banco.sql: los fragmentos del banco que el profesor envía para publicar.
//   ./levantar.sh base-de-datos/pruebas/banco.test.mjs   (desde la raíz)
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const { ENTRADA, DATOS, CLAVE } = process.env;
async function pedir(url, ficha, cuerpo) {
  const r = await fetch(url, { method: cuerpo === undefined ? "GET" : "POST", body: cuerpo && JSON.stringify(cuerpo),
    headers: { "content-type": "application/json", ...(ficha && { authorization: `Bearer ${ficha}` }) } });
  const t = await r.text();
  return { bien: r.ok, datos: t ? JSON.parse(t) : null };
}
const entrar = async (alias) => (await pedir(`${ENTRADA}/token?grant_type=password`, undefined, { email: `${alias}@example.com`, password: CLAVE })).datos.access_token;
const enviar = (ficha, fragmentos, id = randomUUID()) => pedir(`${DATOS}/rpc/enviar_banco`, ficha, { p_id: id, p_fragmentos: fragmentos });
const enviado = async (ficha) => (await pedir(`${DATOS}/rpc/banco_enviado`, ficha, {})).datos;
const uno = (id, mas) => ({ id, contenido: { id, titulo: "x" }, base: "abc", ...mas });
const profesora = await entrar("profesora"), ana = await entrar("ana");

test("solo envía el profesor", async () => {
  assert.equal((await enviar(undefined, [uno("A-7-01")])).bien, false);
  assert.equal((await enviar(ana, [uno("A-7-01")])).datos.details, "no_es_profesor");
  assert.deepEqual(await enviado(), []);
});

test("la tabla no se alcanza por la interfaz de datos", async () => {
  for (const f of [undefined, ana, profesora]) assert.equal((await pedir(`${DATOS}/banco_enviado`, f)).bien, false);
});

test("se guarda, se repite sin duplicar, y manda lo último de cada fragmento", async () => {
  const id = randomUUID();
  for (let i = 0; i < 2; i++) assert.equal((await enviar(profesora, [uno("A-7-01"), uno("A-7-02")], id)).datos, id);
  await enviar(profesora, [{ id: "A-7-02", contenido: { id: "A-7-02", titulo: "y" }, base: "", a_ciegas: true }]);
  await enviar(profesora, [{ id: "Co-1-01", contenido: null, base: "z" }]);
  const e = await enviado();   // sin entrar
  assert.deepEqual(e.map((x) => [x.id, x.contenido?.titulo ?? null, x.base, x.a_ciegas]),
    [["A-7-01", "x", "abc", false], ["A-7-02", "y", null, true], ["Co-1-01", null, "z", false]]);
  assert.deepEqual(Object.keys(e[0]).sort(), ["a_ciegas", "base", "contenido", "enviado_en", "id"], "no dice quién lo envía");
});

test("los datos vuelven en el orden en que se enviaron", async () => {
  const contenido = { id: "A-8-01", tonalidad: { tonica: "C", modo: "mayor" }, a: 1 };
  await enviar(profesora, [{ id: "A-8-01", contenido, base: "" }]);
  assert.equal(JSON.stringify((await enviado()).find((x) => x.id === "A-8-01").contenido), JSON.stringify(contenido));
});

test("lo mal formado no entra, ni a medias", async () => {
  const antes = await enviado();
  for (const mal of [[], {}, null, [uno("A-9-01"), { id: "A-9-02" }], [uno("A-9-01"), uno("<b>")], [{ id: "A-9-01", contenido: { id: "A-9-02" } }],
    [{ id: "A-9-01", contenido: "x" }], [3], [uno("A-9-01", { base: "x".repeat(33) })]]) {
    const r = await enviar(profesora, mal);
    assert.equal(r.bien, false, JSON.stringify(mal));
    assert.equal(r.datos.details, "banco_mal", JSON.stringify(r));
  }
  assert.deepEqual(await enviado(), antes);
});
