// Lo que añade 015-lanzar-banco.sql: al enviar fragmentos se avisa a GitHub, con la llave guardada, y si algo falla el envío se guarda igual.
//   ./levantar.sh base-de-datos/pruebas/lanzar.test.mjs   (desde la raíz)
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

const { ENTRADA, DATOS, CLAVE, PG, REGISTRO = "" } = process.env;
const docker = (...a) => execFileSync("docker", a, { encoding: "utf8" });
const sql = (texto) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-Atq"], { input: texto, encoding: "utf8" }).trim();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Un GitHub de mentira que apunta lo que le llega. La orden es la de verdad, con la dirección cambiada.
docker("run", "-d", "--rm", "--name", "registro-github", "--network", "registro", `${REGISTRO}library/busybox:1.37`, "sh", "-c",
  'while true; do printf "HTTP/1.1 200 OK\\r\\nContent-Length: 2\\r\\nConnection: close\\r\\n\\r\\nok" | nc -l -p 80; done');
const orden = sql("select pg_get_functiondef('privado.lanzar_banco()'::regprocedure)");
assert.match(orden, /https:\/\/api\.github\.com\/repos\/djvgon\/armonizar\/actions\/workflows\/publicar-banco\.yml\/dispatches/);
sql(orden.replace("https://api.github.com", "http://registro-github"));
after(() => { docker("rm", "-f", "registro-github"); sql(`${orden}; delete from vault.secrets where name = 'github_armonizar'; truncate privado.banco_enviado`); });

const llegado = () => docker("logs", "registro-github");
const ficha = (await (await fetch(`${ENTRADA}/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "profesora@example.com", password: CLAVE }) })).json()).access_token;
async function enviar() {
  const id = randomUUID();
  const r = await fetch(`${DATOS}/rpc/enviar_banco`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${ficha}` },
    body: JSON.stringify({ p_id: id, p_fragmentos: ["A-7-01", "A-7-02"].map((f) => ({ id: f, contenido: { id: f }, base: "" })) }) });
  assert.equal(await r.json(), id);
}

test("sin llave no se avisa, y el envío se guarda", async () => {
  await enviar(); await espera(2000);
  assert.equal(llegado(), "");
});

test("con llave se avisa una vez por envío, con lo que pide GitHub", async () => {
  sql("select vault.create_secret(' llave_inventada ', 'github_armonizar')");
  await enviar(); await espera(3000);
  const t = llegado();
  assert.equal(t.match(/^POST /gm)?.length, 1);
  assert.match(t, /^POST \/repos\/djvgon\/armonizar\/actions\/workflows\/publicar-banco\.yml\/dispatches /m);
  assert.match(t, /authorization: Bearer llave_inventada\r?$/im);
  assert.match(t, /user-agent: \S+/i);
  assert.match(t, /content-length: 15\r?$/im);      // {"ref": "main"}
});

test("si no se puede avisar, el envío se guarda igual", async () => {
  sql(orden.replace("net.http_post", "net.no_existe"));
  await enviar();
});

test("nadie de fuera puede leer la llave ni dar la orden", () => {
  assert.equal(sql("select bool_or(has_table_privilege(r, 'vault.decrypted_secrets', 'select') or has_function_privilege(r, 'privado.lanzar_banco()', 'execute')) from unnest(array['anon', 'authenticated']) r"), "f");
});
