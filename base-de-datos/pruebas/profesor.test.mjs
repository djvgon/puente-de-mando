// Lo que añade 003-profesor.sql: resúmenes que no enseñan nada de más, y la lista del curso.
//   ./levantar.sh base-de-datos/pruebas/profesor.test.mjs   (desde la raíz; solo en la copia local: borra personas)
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

const { ENTRADA, DATOS, CLAVE, PG } = process.env;
async function pedir(url, ficha, cuerpo) {
  const r = await fetch(url, { method: cuerpo === undefined ? "GET" : "POST", body: cuerpo && JSON.stringify(cuerpo),
    headers: { "content-type": "application/json", ...(ficha && { authorization: `Bearer ${ficha}` }) } });
  const t = await r.text();
  return { bien: r.ok, datos: t ? JSON.parse(t) : null };
}
const llamar = (ficha, f, cuerpo = {}) => pedir(`${DATOS}/rpc/${f}`, ficha, cuerpo);
const leer = (ficha, ruta) => pedir(`${DATOS}/${ruta}`, ficha);
const bien = async (p) => { const r = await p; assert.ok(r.bien, JSON.stringify(r)); return r.datos; };
const rechazado = async (p, motivo) => { const r = await p; assert.ok(!r.bien, `ha pasado: ${JSON.stringify(r)}`); if (motivo) assert.equal(r.datos.details, motivo, JSON.stringify(r)); };
const dentro = (sql) => execFileSync("docker", ["exec", "-i", "-e", `PGPASSWORD=${PG}`, "registro-bd", "psql", "-h", "localhost", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"], { input: sql }).toString().trim();
const entrar = async (correo) => (await bien(pedir(`${ENTRADA}/token?grant_type=password`, undefined, { email: correo, password: CLAVE }))).access_token;

const F = {};
for (const a of ["profesora", "profesor2", "ana", "blas", "dario", "elsa", "visitante"]) F[a] = await entrar(`${a}@example.com`);
F.docente = await entrar("docente@murciaeduca.es");
const RESUMENES = [["practica"], ["uso_de_la_escucha"], ["resumen_de_alumnos"], ["practicando_ahora"]];
const CAMBIOS = [["cargar_lista", { p_curso: "2026-27", p_filas: [{ nombre: "X", correo: "x@example.com", grupo: "G", asignatura: "A3" }] }],
  ["borrar_alumno", { p_codigo: randomUUID() }], ["dar_de_alta", { p_correo: "visitante@example.com", p_nombre: "X", p_grupo_id: 1 }], ["descartar_entrada", { p_correo: "visitante@example.com" }]];
const codigoDe = (alias) => dentro(`select codigo from privado.personas where correo = '${alias}@example.com'`);

// Una ficha con horas conocidas, en hora de Madrid: el 10 de diciembre, de 18:50 a 19:10.
async function practicar(ficha, { sonido = false } = {}) {
  const id = randomUUID();
  await bien(llamar(ficha, "abrir_pasada", { p_id: id, p_aplicacion: "armonizar", p_version_aplicacion: "p", p_tipo: "ficha", p_repartida: true, p_modo: "Análisis", p_titulo: "Tema 7 · x",
    p_lecciones: ["A-7"], p_filtro: null, p_fragmentos: ["A-7-01", "A-7-02", "A-7-03"], p_empezada_en: "2026-12-10T17:50:00Z" }));
  const apunta = (hora, segundos, tipo, ejercicio, datos, mas) => bien(llamar(ficha, "guardar_registro", { p_id: randomUUID(), p_pasada_id: id, p_version_aplicacion: "p", p_tipo: tipo,
    p_segundos: segundos, p_ocurrido_en: `2026-12-10T${hora}:00Z`, p_formato: 1, p_datos: datos, p_ejercicio: ejercicio, ...mas }));
  const foto = (hora, s, k) => apunta(hora, s, "foto", k, { notas: [{ bien: true, cifra: "6" }] }, { p_intento: 1, p_fragmento: `A-7-0${k}`, p_aciertos: 1, p_total: 1 });
  await apunta("17:51", 0, "ejercicio", 1, { controles: { instrumento: "piano", instrumento_de_entrada: true } });
  if (sonido) {
    await apunta("17:52", 40, "escucha", 1, { cual: "tono", instrumento: "piano" });
    await apunta("17:53", 60, "control", 1, { cual: "instrumento", valor: "coro" });
    await apunta("17:54", 70, "escucha", 1, { cual: "tono", instrumento: "coro" });
  }
  await foto("17:55", 100, 1);
  await foto("18:05", 160, 2);
  return id;
}

test("sin entrar no se llama a nada de lo nuevo", async () => {
  for (const [f, c] of [...RESUMENES, ...CAMBIOS, ["mi_curso"], ["pasadas_de", { p_codigo: randomUUID() }]]) await rechazado(llamar(undefined, f, c));
});

test("un alumno, un antiguo alumno o un visitante no cambian la lista ni la ven", async () => {
  await bien(llamar(F.visitante, "entrar"));
  for (const a of ["ana", "elsa", "visitante"]) for (const [f, c] of CAMBIOS) await rechazado(llamar(F[a], f, c), "no_es_profesor");
  for (const [f, c] of CAMBIOS) if (f === "cargar_lista") await rechazado(llamar(F.ana, f, { ...c, p_confirmar: true }), "no_es_profesor");
  assert.equal(await bien(llamar(F.ana, "mi_curso")), null);
});

test("los resúmenes no enseñan a nadie más de lo que ya podía leer", async () => {
  await practicar(F.ana); await practicar(F.blas); await practicar(F.dario);
  const ana = codigoDe("ana"), blas = codigoDe("blas"), dario = codigoDe("dario");
  for (const [f] of RESUMENES.slice(0, 3)) {
    const ve = async (quien) => new Set((await bien(llamar(F[quien], f))).map((x) => x.codigo));
    assert.deepEqual([...await ve("ana")], [ana], f);
    assert.equal((await ve("visitante")).size, 0, f);
    const suyos = await ve("profesora");
    assert.ok(suyos.has(ana) && suyos.has(blas) && !suyos.has(dario), f);
    assert.deepEqual([...await ve("profesor2")], [dario], f);
  }
  assert.deepEqual(await bien(llamar(F.ana, "pasadas_de", { p_codigo: blas })), []);
  assert.deepEqual(await bien(llamar(F.profesora, "pasadas_de", { p_codigo: dario })), []);
  assert.deepEqual(await bien(llamar(F.ana, "practica", { p_codigo: blas })), []);
  assert.ok((await bien(llamar(F.profesora, "pasadas_de", { p_codigo: blas }))).length > 0);
});

test("el tiempo se reparte por horas de Madrid, y la escucha separa el instrumento elegido", async () => {
  const cloe = await entrar("cloe@example.com"), codigo = codigoDe("cloe");
  const id = await practicar(cloe, { sonido: true });
  assert.deepEqual((await bien(llamar(F.profesora, "practica", { p_codigo: codigo }))).map((x) => [x.dia, x.hora, x.segundos]), [["2026-12-10", 18, 100], ["2026-12-10", 19, 60]]);
  assert.deepEqual(await bien(llamar(F.profesora, "practica", { p_codigo: codigo, p_desde: "2026-12-11" })), []);
  const uso = (await bien(llamar(F.profesora, "uso_de_la_escucha"))).filter((x) => x.codigo === codigo)
    .map((x) => [x.clase, x.cual, x.de_entrada, x.n].join()).sort();
  assert.deepEqual(uso, ["ejercicios,,false,2", "en_silencio,,false,1", "escucha,tono,false,1", "instrumento,coro,false,1", "instrumento,piano,true,1"].sort());
  const [p] = (await bien(llamar(F.profesora, "pasadas_de", { p_codigo: codigo }))).filter((x) => x.id === id);
  assert.deepEqual([p.hechos, p.fragmentos.length, p.terminada_en, p.segundos], [2, 3, null, 160]);
});

test("quién practica ahora: lo de hace un momento, y no lo que llega tarde", async () => {
  const ana = codigoDe("ana");
  assert.ok(!(await bien(llamar(F.profesora, "practicando_ahora"))).some((x) => x.codigo === ana));   // lo del día 10, recién llegado
  const id = await practicar(F.ana);
  await bien(llamar(F.ana, "guardar_registro", { p_id: randomUUID(), p_pasada_id: id, p_version_aplicacion: "p", p_tipo: "ayuda", p_segundos: 200,
    p_ocurrido_en: new Date().toISOString(), p_formato: 1, p_datos: { cual: "cifrados" }, p_ejercicio: 3 }));
  const [x] = (await bien(llamar(F.profesora, "practicando_ahora"))).filter((x) => x.codigo === ana);
  assert.deepEqual([x.ejercicio, x.de, x.modo], [3, 3, "Análisis"]);
  assert.deepEqual(await bien(llamar(F.profesor2, "practicando_ahora")), []);
});

test("cómo está cada uno: lo dice él, lo ve solo su profesor y no queda historial", async () => {
  const ana = codigoDe("ana"), ve = async (quien) => (await bien(llamar(F[quien], "practicando_ahora"))).find((x) => x.codigo === ana);
  const cerca = (x, n) => assert.ok(x >= n && x <= n + 5, `${x} y no ${n}`);
  await bien(llamar(F.ana, "estoy", { p_quieto: 70 }));
  let x = await ve("profesora");
  cerca(x.quieto, 70); cerca(x.callado, 0);
  assert.deepEqual([x.fuera, x.ayuda, x.terminada, x.modo], [null, false, false, "Análisis"]);
  await bien(llamar(F.ana, "estoy", { p_quieto: 30, p_fuera: 20, p_ayuda: true }));
  x = await ve("profesora");
  cerca(x.fuera, 20); assert.equal(x.ayuda, true);
  assert.equal(await ve("profesor2"), undefined);
  assert.equal(await ve("blas"), undefined);                          // un compañero
  assert.equal(await ve("ana"), undefined);
  assert.equal(dentro(`select count(*) from privado.presencias where codigo = '${ana}'`), "1");
  await rechazado(llamar(F.visitante, "estoy", { p_quieto: 0 }), "no_es_alumno");
  await bien(llamar(F.ana, "estoy", { p_quieto: -5, p_fuera: 2000000000 }));     // disparates: se recortan
  assert.equal(dentro(`select toque <= now() and salida > now() - interval '25 hours' from privado.presencias where codigo = '${ana}'`), "t");
  dentro(`update privado.presencias set aviso = now() - interval '61 minutes'`);
  assert.equal(dentro("select count(*) from cron.job where jobname = 'limpiar-presencias' and active"), "1");
  dentro(dentro("select command from cron.job where jobname = 'limpiar-presencias'"));
  assert.equal(dentro("select count(*) from privado.presencias"), "0");
});

const fila = (nombre, alias, grupo = "A3-1", asignatura = "A3") => ({ nombre, correo: `${alias}@example.com`, grupo, asignatura });
const cargar = (filas, mas = {}) => llamar(F.profesora, "cargar_lista", { p_curso: "2026-27", p_filas: filas, ...mas });

test("cargar la lista: primero dice qué pasaría, sin cambiar nada", async () => {
  const antes = dentro("select count(*), string_agg(activa::text, '') from public.matriculas; select count(*) from privado.personas");
  const r = await bien(cargar([fila("Ana Inventada", "ana"), fila("Blas Inventado", "blas", "A3-9"), fila("Nueva Persona", "nueva"), fila("Nueva Persona", "nueva", "A4-1", "A4")]));
  assert.deepEqual([r.nuevos.map((x) => x.nombre), r.siguen, r.cambian.map((x) => [x.nombre, x.antes, x.grupos]), r.dos_asignaturas, r.curso_nuevo],
    [["Nueva Persona"], 1, [["Blas Inventado", ["A3 · A3-1"], ["A3 · A3-9"]]], ["Nueva Persona"], false]);
  // La profesora está en su grupo de pruebas y no sale entre quienes faltan; tampoco el alumno del otro profesor.
  assert.deepEqual(r.faltan.map((x) => x.nombre), ["Cloe Inventada", "Elsa Inventada", "Fidel Inventado"]);
  assert.equal(dentro("select count(*), string_agg(activa::text, '') from public.matriculas; select count(*) from privado.personas"), antes);
});

test("una lista con fallos se rechaza entera", async () => {
  for (const f of [[], [fila("", "ana")], [{ ...fila("Ana", "ana"), correo: "sin arroba" }], [fila("Ana", "ana", "")], [fila("Ana", "ana"), fila("Otra", "ana", "A3-2")]])
    await rechazado(cargar(f), "lista_mal");
  await rechazado(cargar([fila("Ana", "ana")], { p_curso: "2030-31" }), "curso_mal");
});

test("nadie se borra sin una decisión, y cada decisión se cumple", async () => {
  const lista = [fila("Ana Inventada", "ana"), fila("Blas Inventado", "blas"), fila("Cloe Inventada", "cloe.nueva", "A4-1", "A4")];
  await rechazado(cargar(lista, { p_confirmar: true }), "revisar_otra_vez");
  const { faltan } = await bien(cargar(lista));
  const de = (n) => faltan.find((x) => x.nombre.startsWith(n)).codigo;
  const [cloe, elsa, fidel] = ["Cloe", "Elsa", "Fidel"].map(de);
  await rechazado(cargar(lista, { p_confirmar: true, p_decisiones: [{ codigo: cloe, que: "borrar" }] }), "revisar_otra_vez");
  await rechazado(cargar(lista, { p_confirmar: true, p_decisiones: [...[cloe, elsa, fidel].map((codigo) => ({ codigo, que: "borrar" })), { codigo: codigoDe("dario"), que: "borrar" }] }), "revisar_otra_vez");
  await rechazado(cargar(lista, { p_confirmar: true, p_decisiones: [{ codigo: cloe, que: "cambiar_correo", correo: "ana@example.com" }, { codigo: elsa, que: "conservar" }, { codigo: fidel, que: "borrar" }] }), "decision_mal");
  assert.equal(dentro(`select count(*) from privado.personas where codigo in ('${cloe}', '${elsa}', '${fidel}')`), "3");   // no queda a medias
  const actividad = dentro(`select count(*) from public.registros where codigo = '${cloe}'`);
  await bien(cargar(lista, { p_confirmar: true, p_decisiones: [{ codigo: cloe, que: "cambiar_correo", correo: "cloe.nueva@example.com" }, { codigo: elsa, que: "conservar" }, { codigo: fidel, que: "borrar" }] }));
  assert.equal(dentro(`select codigo from privado.personas where correo = 'cloe.nueva@example.com'`), cloe);
  assert.equal(dentro(`select count(*) from public.registros where codigo = '${cloe}'`), actividad);
  assert.equal(dentro(`select count(*) from privado.personas where codigo = '${fidel}'`), "0");
  assert.equal(dentro(`select count(*) from public.pasadas where codigo = '${fidel}'`), "1");
  // La conservada sigue sin poder entrar, y no se vuelve a preguntar por ella este curso.
  assert.equal((await bien(llamar(F.elsa, "entrar"))).alumno, false);
  assert.deepEqual((await bien(cargar(lista))).faltan, []);
  // La profesora sigue en su grupo de pruebas aunque no venga en la lista.
  assert.equal((await bien(llamar(F.profesora, "entrar"))).alumno, true);
});

test("el curso siguiente: cambia el curso y se vuelve a preguntar por quien se conservó", async () => {
  const r = await bien(cargar([fila("Ana Inventada", "ana", "A4-1", "A4")], { p_curso: "2027-28" }));
  assert.equal(r.curso_nuevo, true);
  assert.deepEqual(r.faltan.map((x) => x.nombre), ["Blas Inventado", "Cloe Inventada", "Elsa Inventada"]);
  await bien(cargar([fila("Ana Inventada", "ana", "A4-1", "A4")], { p_curso: "2027-28", p_confirmar: true, p_decisiones: r.faltan.map(({ codigo }) => ({ codigo, que: "conservar" })) }));
  assert.equal(await bien(llamar(F.profesora, "mi_curso")), "2027-28");
  assert.equal((await bien(llamar(F.blas, "entrar"))).alumno, false);
  assert.equal((await bien(llamar(F.ana, "entrar"))).alumno, true);
  assert.ok((await bien(leer(F.ana, "pasadas"))).length > 0);   // su código, y su historial, son los mismos
  dentro("update privado.centros set curso_vigente = '2026-27'");
});

test("dar de alta o descartar a quien intentó entrar", async () => {
  await bien(llamar(F.visitante, "entrar"));
  const [mio] = await bien(leer(F.profesora, "grupos?curso=eq.2026-27&nombre=eq.A3-1")), [ajeno] = await bien(leer(F.profesor2, "grupos"));
  const alta = (mas) => llamar(F.profesora, "dar_de_alta", { p_correo: "visitante@example.com", p_nombre: "Vera Inventada", p_grupo_id: mio.id, ...mas });
  await rechazado(alta({ p_grupo_id: ajeno.id }), "alta_mal");
  await rechazado(alta({ p_correo: "otra@example.com" }), "alta_mal");
  await rechazado(alta({ p_nombre: " " }), "alta_mal");
  await bien(llamar(F.profesora, "descartar_entrada", { p_correo: "visitante@example.com" }));
  await rechazado(alta(), "alta_mal");
  await bien(llamar(F.visitante, "entrar"));
  await bien(alta());
  assert.deepEqual(await bien(llamar(F.visitante, "entrar")), { alumno: true, profesor: false, nombre: "Vera Inventada" });
});

test("anotar en clase: solo el profesor, en su grupo; la nota la calcula la base de datos, y repetir un envío no lo duplica", async () => {
  const ana = codigoDe("ana"), dario = codigoDe("dario");
  const grupo = (alias, quien) => Number(dentro(`select g.id from public.matriculas m join public.grupos g on g.id = m.grupo_id join privado.personas p on p.codigo = g.profesor where m.codigo = '${codigoDe(alias)}' and m.activa and p.correo = '${quien}@example.com' limit 1`));
  const g = grupo("ana", "profesora"), ahora = new Date().toISOString();
  const envio = (mas) => ({ p_id: randomUUID(), p_codigo: ana, p_grupo_id: g, p_temas: ["A-7", "A-9"], p_marcas: { "Paralelas y directas": 2, "Cifrado barroco": 1, Cadencias: 1 }, p_leccion: "", p_anotada_en: ahora, ...mas });
  const suyas = (quien) => bien(leer(F[quien], "anotaciones?select=codigo,temas,marcas,leccion,nota,quitada_en&order=recibida_en"));
  await rechazado(llamar(undefined, "anotar", envio())); await rechazado(leer(undefined, "anotaciones"));
  for (const a of ["ana", "elsa", "visitante"]) for (const [f, c] of [["anotar", envio()], ["quitar_anotacion", { p_id: randomUUID() }]]) await rechazado(llamar(F[a], f, c), "no_es_profesor");
  await rechazado(llamar(F.profesor2, "anotar", envio()), "no_es_de_ese_grupo");
  await rechazado(llamar(F.profesora, "anotar", envio({ p_codigo: dario })), "no_es_de_ese_grupo");
  await rechazado(llamar(F.profesora, "anotar", envio({ p_codigo: dario, p_grupo_id: grupo("dario", "profesor2") })), "no_es_de_ese_grupo");
  for (const mal of [{ p_temas: null }, { p_temas: ["7"] }, { p_temas: ["A-7", null] }, { p_marcas: [] }, { p_marcas: null }, { p_marcas: { Inventado: 1 } }, { p_marcas: { Cadencias: 4 } }, { p_marcas: { Cadencias: "1" } }, { p_leccion: "otra" }, { p_leccion: null }, { p_anotada_en: null }, { p_id: null }])
    await rechazado(llamar(F.profesora, "anotar", envio(mal)), "anotacion_mal");
  assert.deepEqual(await suyas("profesora"), []);                       // lo rechazado no deja nada a medias

  // Las mismas cuentas que la pantalla de la hoja: el peor de cada eje y, después, el tope.
  const nota = (p_marcas, p_leccion = "") => Number(dentro(`select privado.nota_de_anotacion('${JSON.stringify(p_marcas)}', '${p_leccion}')`));
  assert.deepEqual([nota({}), nota({}, "medias"), nota({}, "no"), nota({ Cadencias: 3, "Saltos y extremos": 3, Duplicaciones: 3 }), nota({ Cadencias: 3, "Saltos y extremos": 3 }, "medias"), nota({ "Saltos y extremos": 3 }, "no"), nota({ Modulación: 1 })], [10, 6, 4, 2, 2, 4, 9]);

  const uno = envio({ p_anotada_en: "2099-01-01T00:00:00Z" });
  for (let i = 0; i < 2; i++) assert.equal(await bien(llamar(F.profesora, "anotar", uno)), 6.5);
  await bien(llamar(F.profesora, "quitar_anotacion", { p_id: randomUUID() }));       // aún no había llegado: no pasa nada
  await bien(llamar(F.profesor2, "quitar_anotacion", { p_id: uno.p_id }));           // ni es suya, ni la quita
  assert.deepEqual(await suyas("profesora"), [{ codigo: ana, temas: ["A-7", "A-9"], marcas: uno.p_marcas, leccion: "", nota: 6.5, quitada_en: null }]);
  assert.equal(dentro("select count(*) from public.anotaciones where anotada_en > now()"), "0");
  await bien(llamar(F.profesora, "quitar_anotacion", { p_id: uno.p_id }));
  await bien(llamar(F.profesora, "anotar", uno));                                    // un envío rezagado no la devuelve
  assert.ok((await suyas("profesora"))[0].quitada_en);
  for (const a of ["ana", "blas", "profesor2", "visitante"]) assert.deepEqual(await suyas(a), []);
  for (const method of ["POST", "PATCH", "DELETE"]) {
    const r = await fetch(`${DATOS}/anotaciones?id=eq.${uno.p_id}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${F.profesora}` }, body: method === "DELETE" ? undefined : JSON.stringify({ nota: 1 }) });
    assert.ok(!r.ok, method);
  }
});

test("borrar a un alumno: solo a los suyos, y su actividad queda con el código", async () => {
  const blas = codigoDe("blas");
  await rechazado(llamar(F.profesora, "borrar_alumno", { p_codigo: codigoDe("dario") }), "no_se_puede_borrar");
  await rechazado(llamar(F.profesora, "borrar_alumno", { p_codigo: codigoDe("profesora") }), "no_se_puede_borrar");
  await rechazado(llamar(F.profesora, "borrar_alumno", { p_codigo: null }), "no_se_puede_borrar");
  await bien(llamar(F.profesora, "borrar_alumno", { p_codigo: blas }));
  assert.equal(dentro(`select count(*) from auth.users where email = 'blas@example.com'`), "0");
  assert.ok((await bien(llamar(F.profesora, "pasadas_de", { p_codigo: blas }))).length > 0);
  assert.ok(!(await bien(llamar(F.profesora, "nombres_de_mis_alumnos"))).some((x) => x.codigo === blas));
});

test("la clase inventada: la cuenta docente es profesora, y su alumnado, solo suyo", async () => {
  assert.deepEqual(await bien(llamar(F.docente, "entrar")), { alumno: true, profesor: true, nombre: "Diego" });
  assert.equal((await bien(llamar(F.docente, "nombres_de_mis_alumnos"))).length, 19);
  assert.ok(!(await bien(llamar(F.profesora, "nombres_de_mis_alumnos"))).some((x) => x.correo.startsWith("clase.")));
});

test("lo nuevo no abre permisos: nada para quien no ha entrado, y ninguna orden sin camino fijo", () => {
  assert.equal(dentro(`select count(*) from pg_proc p join pg_namespace n on n.oid = pronamespace
    where nspname in ('public', 'privado') and (has_function_privilege('anon', p.oid, 'execute') and prosrc not like '%privado.exigir_llave(%' and proname <> 'banco_enviado' or not coalesce(proconfig::text like '%search_path=%', false))`), "0");
  assert.equal(dentro(`select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid = pronamespace
    where nspname = 'privado' and has_function_privilege('authenticated', p.oid, 'execute')`), "alumno_actual,concepto_de,mejor_tramo,mis_alumnos,presencias_de_mis_alumnos,profesor_actual,tramo_de");
});
