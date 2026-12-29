// Intenta saltarse los permisos como lo haría alguien que ignora la página: hablando
// directamente con el servicio, con la llave pública y con cuentas inventadas.
//
// Aquí mismo:              ./levantar.sh   (hace también las comprobaciones que piden mirar dentro)
// En el proyecto de pruebas: ENTRADA=…/auth/v1 DATOS=…/rest/v1 LLAVE=sb_publishable_… CLAVE=… node --test permisos.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";

const { ENTRADA, DATOS, LLAVE = "", CLAVE, SECRETO, PG } = process.env;
const dentro = { skip: PG ? false : "solo en la copia local: hay que mirar dentro de la base de datos" };
const TABLAS = ["grupos", "matriculas", "pasadas", "registros", "errores", "listones", "notas_que_no_cuadran", "puente"];
const PRIVADAS = ["centros", "codigos", "personas", "profesores", "entradas_rechazadas", "llaves", "pasadas_en_la_hoja", "aplicaciones", "modos", "formatos", "presencias"];

async function pedir(url, { ficha, metodo = "GET", cuerpo, cabeceras = {} } = {}) {
  const r = await fetch(url, {
    method: metodo,
    headers: { "content-type": "application/json", ...(LLAVE && { apikey: LLAVE }), ...(ficha && { authorization: `Bearer ${ficha}` }), ...cabeceras },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  let datos; try { datos = JSON.parse(texto); } catch { datos = texto; }
  return { estado: r.status, datos, bien: r.ok };
}
const leer = (ficha, ruta, cabeceras) => pedir(`${DATOS}/${ruta}`, { ficha, cabeceras });
const llamar = (ficha, funcion, cuerpo = {}) => pedir(`${DATOS}/rpc/${funcion}`, { ficha, metodo: "POST", cuerpo });
const dentroSql = (sql) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd",
  "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"], { input: sql }).toString().trim();

async function entrarComo(alias) {
  const r = await pedir(`${ENTRADA}/token?grant_type=password`, { metodo: "POST", cuerpo: { email: `${alias}@example.com`, password: CLAVE } });
  assert.ok(r.datos.access_token, `no entra ${alias}: ${JSON.stringify(r.datos)}`);
  return r.datos.access_token;
}
const F = {};
for (const a of ["profesora", "profesor2", "ana", "blas", "cloe", "dario", "elsa", "fidel", "visitante"]) F[a] = await entrarComo(a);

const ahora = () => new Date().toISOString();
const pasada = (cambios = {}) => ({
  p_id: randomUUID(), p_aplicacion: "armonizar", p_version_aplicacion: "20261222-0900", p_tipo: "ficha", p_repartida: true,
  p_modo: "Análisis", p_titulo: "Tema 7 · V7 en inversión", p_lecciones: ["A-7"], p_filtro: { modo: "cifrar", n: 2 },
  p_fragmentos: ["A-7-01", "A-7-04"], p_empezada_en: ahora(), ...cambios,
});
const foto = (pasada_id, ejercicio, intento, aciertos, cambios = {}) => ({
  p_id: randomUUID(), p_pasada_id: pasada_id, p_version_aplicacion: "20261222-0900", p_tipo: "foto", p_segundos: 40, p_ocurrido_en: ahora(),
  p_formato: 1, p_datos: { notas: [0, 1, 2, 3].map((i) => ({ bien: i < aciertos, cifra: "65", romano: "V", falla: i < aciertos ? [] : ["cifrado"] })) },
  p_ejercicio: ejercicio, p_intento: intento, p_fragmento: ["A-7-01", "A-7-04"][ejercicio - 1], p_aciertos: aciertos, p_total: 4, ...cambios,
});
const suceso = (pasada_id, tipo, datos, cambios = {}) => ({
  p_id: randomUUID(), p_pasada_id: pasada_id, p_version_aplicacion: "20261222-0900", p_tipo: tipo, p_segundos: 5,
  p_ocurrido_en: ahora(), p_formato: 1, p_datos: datos, p_ejercicio: 1, ...cambios,
});
const valores = (cambios = {}) => ({
  ALUMNO: "", PRACTICA: "Tema 7 · V7 en inversión", MODO: "Análisis", FECHA: "2026-12-22 09:00", NOTA: "6,3", NOTAFIN: "8,8",
  HECHOS: 2, PREVISTOS: 2, COMPLETA: "sí", TOTAL: 8, ACPRI: 5, ACFIN: 7, REINT: 1, SEGUNDOS: 80, CONTENIDOS: "V 6/5=3/8", CURSO: "Séptima de dominante=3/8",
  CODIGO: ";Tema 7 · V7 en inversión;2026-12-22 09:00;2;2;si;6,3;8,8;8;5;63;7;88;1;80", ...cambios,
});
const terminar = (id, cambios) => ({ p_id: id, p_terminada_en: ahora(), p_formato: 1, p_valores: valores(cambios) });
async function bien(promesa) { const r = await promesa; assert.ok(r.bien, JSON.stringify(r)); return r.datos; }
async function rechazado(promesa, motivo) {
  const r = await promesa;
  assert.ok(!r.bien, `debía rechazarse y ha pasado: ${JSON.stringify(r)}`);
  if (motivo) assert.equal(r.datos.details, motivo, JSON.stringify(r));
}
// Rechazado por falta de permiso, y no por cualquier otro motivo.
async function sinPermiso(promesa) {
  const r = await promesa;
  assert.ok(!r.bien && r.datos.code === "42501", `debía faltar el permiso: ${JSON.stringify(r)}`);
}
// Ficha entera: 3/4 y 2/4 al primer intento; el segundo ejercicio se repite y sale 4/4.
async function fichaEntera(ficha, cambios) {
  const p = pasada();
  await bien(llamar(ficha, "abrir_pasada", p));
  await bien(llamar(ficha, "guardar_registro", foto(p.p_id, 1, 1, 3)));
  await bien(llamar(ficha, "guardar_registro", foto(p.p_id, 2, 1, 2)));
  await bien(llamar(ficha, "guardar_registro", foto(p.p_id, 2, 2, 4)));
  await bien(llamar(ficha, "terminar_pasada", terminar(p.p_id, cambios)));
  return p.p_id;
}

test("sin entrar no se lee ni se llama a nada", async () => {
  for (const t of TABLAS) await sinPermiso(leer(undefined, t));
  await sinPermiso(llamar(undefined, "entrar"));
  await sinPermiso(llamar(undefined, "abrir_pasada", pasada()));
  await sinPermiso(llamar(undefined, "guardar_registro", foto(randomUUID(), 1, 1, 1)));
  await sinPermiso(llamar(undefined, "terminar_pasada", terminar(randomUUID())));
  await sinPermiso(llamar(undefined, "apuntar_error", { p_aplicacion: "armonizar", p_version_aplicacion: "1", p_que: "x", p_ocurrido_en: ahora() }));
  await sinPermiso(llamar(undefined, "mi_liston", { p_aplicacion: "armonizar", p_modo: "Análisis", p_leccion: "A-7" }));
  for (const f of ["nombres_de_mis_alumnos", "entradas_rechazadas", "practicando_ahora"]) await sinPermiso(llamar(undefined, f));
  await sinPermiso(llamar(undefined, "estoy", { p_quieto: 0 }));
});

test("una acreditación manipulada no vale", async () => {
  const [a, b, c] = F.ana.split(".");
  const cuerpo = JSON.parse(Buffer.from(b, "base64url"));
  const otra = JSON.parse(Buffer.from(F.blas.split(".")[1], "base64url"));
  const falsa = Buffer.from(JSON.stringify({ ...cuerpo, sub: otra.sub, email: otra.email })).toString("base64url");
  await rechazado(leer(`${a}.${falsa}.${c}`, "pasadas"));
  const sinFirma = Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url");
  await rechazado(leer(`${sinFirma}.${falsa}.`, "pasadas"));
});

test("cada uno es quien dice la lista", async () => {
  assert.deepEqual(await bien(llamar(F.ana, "entrar")), { alumno: true, profesor: false, nombre: "Ana Inventada" });
  assert.deepEqual(await bien(llamar(F.profesora, "entrar")), { alumno: true, profesor: true, nombre: "Profesora Inventada" });
  for (const a of ["visitante", "elsa", "fidel"])
    assert.deepEqual(await bien(llamar(F[a], "entrar")), { alumno: false, profesor: false, nombre: null });
});

test("un alumno no lee nada de otro, ni pidiéndolo por su código", async () => {
  await fichaEntera(F.ana);
  await fichaEntera(F.blas);
  const deTodos = await bien(leer(F.profesora, "pasadas?select=id,codigo"));
  const mias = await bien(leer(F.ana, "pasadas?select=id,codigo"));
  const [yo] = new Set(mias.map((p) => p.codigo));
  assert.equal(new Set(mias.map((p) => p.codigo)).size, 1);
  const ajena = deTodos.find((p) => p.codigo !== yo);
  assert.ok(ajena);
  assert.deepEqual(await bien(leer(F.ana, `pasadas?id=eq.${ajena.id}`)), []);
  assert.deepEqual(await bien(leer(F.ana, `pasadas?codigo=neq.${yo}`)), []);
  assert.deepEqual(await bien(leer(F.ana, `registros?codigo=neq.${yo}`)), []);
  assert.deepEqual(await bien(leer(F.ana, `pasadas?select=id,registros(*)&codigo=neq.${yo}`)), []);
  assert.ok((await bien(leer(F.ana, "registros"))).length >= 3);
  for (const t of ["grupos", "matriculas", "errores", "listones", "notas_que_no_cuadran"]) assert.deepEqual(await bien(leer(F.ana, t)), [], t);
});

test("un alumno no obtiene nombres ni alcanza la zona privada", async () => {
  assert.deepEqual(await bien(llamar(F.ana, "nombres_de_mis_alumnos")), []);
  assert.deepEqual(await bien(llamar(F.ana, "entradas_rechazadas")), []);
  for (const quien of [F.ana, F.profesora, F.visitante]) {
    for (const t of PRIVADAS) {
      await rechazado(leer(quien, t));
      await rechazado(leer(quien, t, { "accept-profile": "privado" }));
    }
    await rechazado(leer(quien, "users", { "accept-profile": "auth" }));
    for (const f of ["quien_llama", "exigir_alumno", "limpiar", "mis_alumnos"])
      await rechazado(pedir(`${DATOS}/rpc/${f}`, { ficha: quien, metodo: "POST", cuerpo: {}, cabeceras: { "content-profile": "privado" } }));
  }
});

test("nadie escribe, cambia ni borra directamente en ninguna tabla, tampoco lo suyo", async () => {
  const [mia] = await bien(leer(F.ana, "pasadas?limit=1"));
  for (const quien of [undefined, F.ana, F.visitante, F.profesora]) for (const t of TABLAS) {
    const col = { grupos: "nombre", errores: "que", pasadas: "id", registros: "id", matriculas: "codigo", listones: "modo", notas_que_no_cuadran: "codigo", puente: "profesor" }[t];
    const sinPoder = t === "notas_que_no_cuadran" ? rechazado : sinPermiso;   // una consulta calculada no admite cambios de nadie
    await sinPoder(pedir(`${DATOS}/${t}`, { ficha: quien, metodo: "POST", cuerpo: t === "pasadas" ? mia : { [col]: mia.id } }));
    await sinPoder(pedir(`${DATOS}/${t}?${col}=not.is.null`, { ficha: quien, metodo: "PATCH", cuerpo: { [col]: mia.id } }));
    await sinPoder(pedir(`${DATOS}/${t}?${col}=not.is.null`, { ficha: quien, metodo: "DELETE" }));
  }
});

test("un alumno no escribe en la ficha de otro ni a su nombre", async () => {
  const p = pasada();
  await bien(llamar(F.blas, "abrir_pasada", p));
  await rechazado(llamar(F.ana, "guardar_registro", foto(p.p_id, 1, 1, 4)), "pasada_desconocida");
  await rechazado(llamar(F.ana, "terminar_pasada", terminar(p.p_id)), "pasada_desconocida");
  await rechazado(llamar(F.ana, "abrir_pasada", p), "identificador_usado");
  await rechazado(llamar(F.ana, "abrir_pasada", { ...pasada(), p_codigo: randomUUID() }));
  // El profesor lee, pero tampoco toca lo de sus alumnos.
  await rechazado(llamar(F.profesora, "guardar_registro", foto(p.p_id, 1, 1, 4)), "pasada_desconocida");
  const f = foto(p.p_id, 1, 1, 2);
  await bien(llamar(F.blas, "guardar_registro", f));
  const mia = pasada();
  await bien(llamar(F.ana, "abrir_pasada", mia));
  await rechazado(llamar(F.ana, "guardar_registro", foto(mia.p_id, 1, 1, 4, { p_id: f.p_id })), "intento_repetido");
});

test("cambiar los datos de la propia cuenta no da la identidad de otro", async () => {
  await bien(pedir(`${ENTRADA}/user`, { ficha: F.visitante, metodo: "PUT",
    cuerpo: { data: { email: "blas@example.com", full_name: "Blas Inventado", role: "service_role", profesor: true } } }));
  const nueva = await entrarComo("visitante");
  assert.equal((await bien(llamar(nueva, "entrar"))).alumno, false);
  assert.deepEqual(await bien(leer(nueva, "pasadas")), []);
});

test("quien no está en la lista de este curso no lee ni guarda", async () => {
  for (const a of ["visitante", "elsa", "fidel"]) {
    await rechazado(llamar(F[a], "abrir_pasada", pasada()), "no_es_alumno");
    await rechazado(llamar(F[a], "apuntar_error", { p_aplicacion: "armonizar", p_version_aplicacion: "1", p_que: "x", p_ocurrido_en: ahora() }), "no_es_alumno");
    for (const t of TABLAS) assert.deepEqual(await bien(leer(F[a], t)), [], `${a} ${t}`);
    assert.equal(await bien(llamar(F[a], "mi_liston", { p_aplicacion: "armonizar", p_modo: "Análisis", p_leccion: "A-7" })), null);
  }
});

test("cada profesor ve a sus alumnos, también a los que se fueron, y solo a ellos", async () => {
  const nombres = async (f) => (await bien(llamar(f, "nombres_de_mis_alumnos"))).map((p) => p.nombre.split(" ")[0]).sort();
  assert.deepEqual(await nombres(F.profesora), ["Ana", "Blas", "Cloe", "Elsa", "Fidel", "Profesora"]);
  assert.deepEqual(await nombres(F.profesor2), ["Darío"]);
  const vistos = async (f) => new Set((await bien(leer(f, "pasadas?select=codigo"))).map((p) => p.codigo));
  const deA = await vistos(F.profesora), deB = await vistos(F.profesor2);
  assert.ok(deA.size >= 4);
  assert.equal(deB.size, 1);
  assert.ok(![...deB].some((c) => deA.has(c)));
  assert.equal((await bien(leer(F.profesor2, "grupos"))).length, 1);
  assert.equal((await bien(leer(F.profesor2, "matriculas"))).length, 1);
  assert.deepEqual(await bien(leer(F.profesor2, "listones")), []);
});

test("el profesor se entera de quien entra sin estar en la lista", async () => {
  await bien(llamar(F.visitante, "entrar"));
  await bien(llamar(F.visitante, "entrar"));
  const r = await bien(llamar(F.profesora, "entradas_rechazadas"));
  assert.equal(r.filter((x) => x.correo === "visitante@example.com").length, 1);
  assert.deepEqual(Object.keys(r[0]).sort(), ["correo", "fecha"]);
});

test("repetir un envío no duplica, y el primer intento no se sustituye", async () => {
  const p = pasada(), f = foto(p.p_id, 1, 1, 2);
  for (let i = 0; i < 2; i++) await bien(llamar(F.ana, "abrir_pasada", p));
  await Promise.all([1, 2, 3, 4].map(() => bien(llamar(F.ana, "guardar_registro", f))));
  await rechazado(llamar(F.ana, "guardar_registro", foto(p.p_id, 1, 1, 4)), "intento_repetido");
  const guardado = await bien(leer(F.ana, `registros?pasada_id=eq.${p.p_id}`));
  assert.equal(guardado.length, 1);
  assert.equal(guardado[0].aciertos, 2);
});

test("una ficha solo termina con todos los ejercicios comprobados, y luego no cambia", async () => {
  const p = pasada();
  await bien(llamar(F.ana, "abrir_pasada", p));
  await bien(llamar(F.ana, "guardar_registro", foto(p.p_id, 1, 1, 3)));
  await bien(llamar(F.ana, "guardar_registro", foto(p.p_id, 1, 2, 4)));
  await rechazado(llamar(F.ana, "terminar_pasada", terminar(p.p_id)), "faltan_ejercicios");
  await bien(llamar(F.ana, "guardar_registro", foto(p.p_id, 2, 1, 2)));
  await bien(llamar(F.ana, "terminar_pasada", terminar(p.p_id)));
  await bien(llamar(F.ana, "terminar_pasada", terminar(p.p_id, { NOTA: "10" })));
  assert.equal((await bien(leer(F.ana, `pasadas?id=eq.${p.p_id}`)))[0].valores.NOTA, "6,3");
  await rechazado(llamar(F.ana, "guardar_registro", foto(p.p_id, 2, 2, 4)), "pasada_terminada");
});

test("no se guarda lo que no cumple el formato declarado", async () => {
  const p = pasada();
  await bien(llamar(F.ana, "abrir_pasada", p));
  const con = (c) => llamar(F.ana, "guardar_registro", foto(p.p_id, 1, 1, 3, c));
  await rechazado(con({ p_formato: 99 }), "formato_desconocido");
  await rechazado(con({ p_datos: { notas: [{ bien: true, cifra: "7", nombre: "Ana" }] } }), "formato_incumplido");
  await rechazado(con({ p_datos: null }), "formato_incumplido");
  await rechazado(con({ p_tipo: "inventado" }), "formato_desconocido");
  await rechazado(con({ p_tipo: "pasada", p_datos: valores() }));
  await rechazado(con({ p_ejercicio: 3, p_fragmento: null }), "ejercicio_ajeno");
  await rechazado(con({ p_fragmento: "A-9-01" }), "ejercicio_ajeno");
  await rechazado(con({ p_aciertos: 5 }));
  await rechazado(con({ p_aciertos: null }));
  for (const [tipo, datos] of [["ejercicio", { controles: { instrumento: "piano", sonar: true } }], ["control", { cual: "instrumento", valor: "coro" }],
    ["ayuda", { cual: "cifrados" }], ["escucha", { cual: "grabacion" }], ["solucion", {}], ["reanudacion", {}]])
    await bien(llamar(F.ana, "guardar_registro", suceso(p.p_id, tipo, datos)));
  await rechazado(llamar(F.ana, "guardar_registro", suceso(p.p_id, "escucha", { cual: "radio" })), "formato_incumplido");
});

test("toda ficha lleva título y tema, y el tema se guarda entero", async () => {
  await rechazado(llamar(F.ana, "abrir_pasada", pasada({ p_lecciones: [] })));
  await rechazado(llamar(F.ana, "abrir_pasada", pasada({ p_lecciones: ["7"] })));
  await rechazado(llamar(F.ana, "abrir_pasada", pasada({ p_titulo: " " })));
  await rechazado(llamar(F.ana, "abrir_pasada", pasada({ p_modo: "Dictado" })));
  await bien(llamar(F.ana, "abrir_pasada", pasada({ p_tipo: "ejercicio", p_lecciones: [], p_titulo: "", p_fragmentos: ["x"] })));
  await bien(llamar(F.ana, "abrir_pasada", pasada({ p_lecciones: ["A-7", "A-8"] })));
  const co = pasada({ p_modo: "Contrapunto", p_titulo: "Co-1 · Retardos", p_lecciones: ["Co-1"], p_fragmentos: ["celula-1"] });
  await bien(llamar(F.ana, "abrir_pasada", co));
  await bien(llamar(F.ana, "guardar_registro", foto(co.p_id, 1, 1, 1, { p_fragmento: "celula-1", p_total: 1,
    p_datos: { bien: true, momentos: [{ alta: "C5", baja: "A3" }], ligaduras: [{ voz: "alta", desde: 0 }], barras: [1], falla: [] } })));
  assert.deepEqual((await bien(leer(F.ana, `pasadas?id=eq.${co.p_id}`)))[0].lecciones, ["Co-1"]);
});

test("la foto de Contrapunto dice qué nota se daba, el nivel y la voz, y las demás no cambian", async () => {
  const p = pasada({ p_modo: "Contrapunto", p_titulo: "Co-2 · Retardos", p_lecciones: ["Co-2"], p_fragmentos: ["celula-1"] });
  await bien(llamar(F.ana, "abrir_pasada", p));
  const escrito = { bien: true, momentos: [{ alta: "C5", baja: "A3" }] };
  const con = (intento, datos, p_formato = 2) => llamar(F.ana, "guardar_registro",
    foto(p.p_id, 1, intento, 1, { p_fragmento: "celula-1", p_total: 1, p_formato, p_datos: datos }));
  await bien(con(1, { ...escrito, nota_dada: "real", nivel: "dificil", voz_dada: "baja" }));
  await bien(con(2, { ...escrito, voz_dada: "alta" }));                      // la cadena
  await bien(con(3, escrito, 1));
  await rechazado(con(4, escrito), "formato_incumplido");
  await rechazado(con(4, { ...escrito, voz_dada: "alta", nota_dada: "Ana" }), "formato_incumplido");
  await rechazado(con(4, { ...escrito, voz_dada: "alta", nivel: null }), "formato_incumplido");
  await rechazado(con(4, { ...escrito, voz_dada: "alta", otra: 1 }), "formato_incumplido");
  await rechazado(con(4, { ...escrito, voz_dada: "alta" }, 1), "formato_incumplido");
  const a = pasada();
  await bien(llamar(F.ana, "abrir_pasada", a));
  await bien(llamar(F.ana, "guardar_registro", foto(a.p_id, 1, 1, 3, { p_formato: 2 })));
});

test("la actividad no admite nombres ni correos", async () => {
  await rechazado(llamar(F.ana, "abrir_pasada", pasada({ p_titulo: "Ficha de ana@example.com" })));
  await rechazado(llamar(F.ana, "abrir_pasada", pasada({ p_filtro: { de: "ana@example.com" } })));
  await rechazado(llamar(F.ana, "apuntar_error", { p_aplicacion: "armonizar", p_version_aplicacion: "1", p_que: "falla ana@example.com", p_ocurrido_en: ahora() }));
  const p = pasada();
  await bien(llamar(F.ana, "abrir_pasada", p));
  await bien(llamar(F.ana, "guardar_registro", foto(p.p_id, 1, 1, 3)));
  await bien(llamar(F.ana, "guardar_registro", foto(p.p_id, 2, 1, 2)));
  await rechazado(llamar(F.ana, "terminar_pasada", terminar(p.p_id, { ALUMNO: "Ana Inventada" })), "formato_incumplido");
  await rechazado(llamar(F.ana, "terminar_pasada", terminar(p.p_id, { CODIGO: "Ana Inventada;Tema 7" })), "formato_incumplido");
  await bien(llamar(F.ana, "apuntar_error", { p_aplicacion: "armonizar", p_version_aplicacion: "1", p_que: "sin conexión", p_ocurrido_en: ahora() }));
  for (const t of TABLAS) {
    const todo = JSON.stringify(await bien(leer(F.profesora, t)));
    assert.doesNotMatch(todo, /Inventad|example\.com/, t);
  }
});

test("el listón es el del curso de cada uno, con sus excepciones por tema", async () => {
  const liston = (f, tema, modo = "Análisis") => bien(llamar(f, "mi_liston", { p_aplicacion: "armonizar", p_modo: modo, p_leccion: tema }));
  assert.equal(await liston(F.ana, "A-5"), 6);
  assert.equal(await liston(F.ana, "A-7"), 9);
  assert.equal(await liston(F.cloe, "A-5"), 9);
  assert.equal(await liston(F.ana, "A-5", "Audición"), null);
  assert.equal(await liston(F.dario, "A-5"), null);
});

test("el profesor recibe aviso si la nota no cuadra con los intentos", async () => {
  const buena = await fichaEntera(F.cloe);
  const nota = await fichaEntera(F.cloe, { NOTA: "10" });
  const aciertos = await fichaEntera(F.cloe, { ACPRI: 8 });
  const avisos = (await bien(leer(F.profesora, "notas_que_no_cuadran"))).filter((a) => [buena, nota, aciertos].includes(a.pasada_id));
  assert.deepEqual(avisos.map((a) => a.pasada_id).sort(), [nota, aciertos].sort());
  const a = avisos.find((x) => x.pasada_id === nota);
  assert.deepEqual([a.nota_enviada, a.nota_segun_intentos], [10, 6.3]);
  assert.deepEqual(await bien(leer(F.cloe, "notas_que_no_cuadran")), []);
});

// ---------- Solo en la copia local ----------

test("un correo sin confirmar no vale, aunque esté en la lista", dentro, async () => {
  const id = randomUUID();
  dentroSql(`insert into privado.codigos values ('${id}'); insert into privado.personas values ('${id}', 'sin@example.com', 'Sin Confirmar');
    insert into public.matriculas select '${id}', id from public.grupos where nombre = 'A4-1';
    insert into auth.users (id, aud, role, email) values ('${id}', 'authenticated', 'authenticated', 'sin@example.com');`);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const cuerpo = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, role: "authenticated", aud: "authenticated", email: "sin@example.com", exp: Date.now() / 1000 + 600 | 0 })}`;
  const ficha = `${cuerpo}.${createHmac("sha256", SECRETO).update(cuerpo).digest("base64url")}`;
  await rechazado(llamar(ficha, "abrir_pasada", pasada()), "no_es_alumno");
  dentroSql(`update auth.users set email_confirmed_at = now() where id = '${id}'`);
  await bien(llamar(ficha, "abrir_pasada", pasada()));
});

test("todas las tablas llevan reglas por fila y los permisos son los justos", dentro, () => {
  assert.equal(dentroSql(`select count(*) from pg_class c join pg_namespace n on n.oid = relnamespace
    where nspname in ('public', 'privado') and relkind in ('r', 'p') and not relrowsecurity`), "0");
  assert.equal(dentroSql(`select string_agg(distinct grantee || ' ' || privilege_type || ' ' || table_schema, ',') from information_schema.role_table_grants
    where table_schema in ('public', 'privado') and grantee in ('anon', 'authenticated', 'PUBLIC')`), "authenticated SELECT public");
  // Sin entrar solo se puede llamar a las órdenes del puente, que piden su propia llave, y a banco_enviado (014), a propósito:
  // enseña ejercicios que se van a publicar, y solo lee esa tabla.
  assert.equal(dentroSql(`select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid = pronamespace
    where nspname in ('public', 'privado') and has_function_privilege('anon', p.oid, 'execute')`), "apuntes_del_material,banco_enviado,contestar_material,leer_tabla,material_cargado,poner_material,puente_anotaciones,puente_anotaciones_hechas,puente_anotar,puente_entradas_avisadas,puente_entradas_nuevas,puente_marcar,puente_pendientes,quitar_material");
  assert.equal(dentroSql(`select count(*) from pg_proc p join pg_namespace n on n.oid = pronamespace
    where nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') and prosrc not like '%privado.exigir_llave(%' and proname <> 'banco_enviado'`), "0");
  assert.equal(dentroSql(`select string_agg(distinct x[1], ',') from pg_proc, regexp_matches(prosrc, '(?:from|join)\\s+([a-z_]+\\.[a-z_]+)', 'g') x where proname = 'banco_enviado'`), "privado.banco_enviado");
  assert.equal(dentroSql(`select count(*) from pg_proc p join pg_namespace n on n.oid = pronamespace
    where nspname in ('public', 'privado') and prosecdef and not coalesce(proconfig::text like '%search_path=%', false)`), "0");
});

test("a los 30 días se borran los apuntes y las cuentas de quien no está en la lista", dentro, () => {
  dentroSql(`insert into privado.entradas_rechazadas values ('viejo@example.com', now() - interval '31 days'), ('nuevo@example.com', now() - interval '29 days');
    insert into auth.users (id, email, created_at) values (gen_random_uuid(), 'viejo@example.com', now() - interval '31 days'), (gen_random_uuid(), 'nuevo@example.com', now() - interval '29 days');
    update auth.users set last_sign_in_at = now() - interval '90 days' where email = 'dario@example.com';
    select privado.limpiar();`);
  assert.equal(dentroSql(`select string_agg(correo, ',') from privado.entradas_rechazadas where correo like '%o@example.com'`), "nuevo@example.com");
  assert.equal(dentroSql(`select string_agg(email, ',' order by email) from auth.users where email in ('viejo@example.com', 'nuevo@example.com', 'dario@example.com')`), "dario@example.com,nuevo@example.com");
  assert.equal(dentroSql(`select count(*) from cron.job where jobname = 'limpiar' and active`), "1");
});

test("al borrar a una persona desaparecen nombre, correo y cuenta, y queda su actividad", dentro, async () => {
  const codigo = dentroSql(`select codigo from privado.personas where correo = 'blas@example.com'`);
  const antes = (await bien(leer(F.profesora, `registros?codigo=eq.${codigo}`))).length;
  assert.ok(antes > 0);
  dentroSql(`delete from privado.personas where codigo = '${codigo}'`);
  assert.equal(dentroSql(`select count(*) from auth.users where email = 'blas@example.com'`), "0");
  assert.equal(dentroSql(`select count(*) from auth.identities where identity_data::text like '%blas@%'`), "0");
  assert.equal((await bien(leer(F.profesora, `registros?codigo=eq.${codigo}`))).length, antes);
  // Su sesión seguía abierta: deja de valer en el acto.
  assert.deepEqual(await bien(leer(F.blas, "pasadas")), []);
  await rechazado(llamar(F.blas, "abrir_pasada", pasada()), "no_es_alumno");
});
