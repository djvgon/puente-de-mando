// Graba lo que contesta la copia local a cada pantalla, para poder enseñar la vista sin entrar ni conexión.
// Con la copia en marcha (SEGUIR=1) y llena (actividad-inventada.mjs):
//   ENTRADA=… DATOS=… CLAVE=… node profesor/pruebas/grabar-ejemplo.mjs carpeta-de-salida
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { leerPegado } from "../lista.js";

const { ENTRADA, DATOS, CLAVE } = process.env, salida = process.argv[2];
const { access_token } = await (await fetch(`${ENTRADA}/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "docente@murciaeduca.es", password: CLAVE }) })).json();
const respuestas = {};
async function pedir(ruta, cuerpo) {
  const r = await fetch(`${DATOS}/${ruta}`, { method: cuerpo ? "POST" : "GET", body: cuerpo && JSON.stringify(cuerpo), headers: { "content-type": "application/json", authorization: `Bearer ${access_token}` } });
  if (!r.ok) throw new Error(`${ruta} ${await r.text()}`);
  return (respuestas[cuerpo ? `${ruta} ${JSON.stringify(cuerpo)}` : ruta] = JSON.parse((await r.text()).replaceAll("docente@murciaeduca.es", "tu.cuenta@murciaeduca.es")));
}
const rpc = (f, c = {}) => pedir(`rpc/${f}`, c);

// Las mismas peticiones que hace vista.js. Si allí cambia una, el ejemplo dirá que no la tiene.
const ahora = new Date(), hoy = ahora.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const [curso, personas] = await Promise.all([rpc("mi_curso"), rpc("nombres_de_mis_alumnos"), rpc("practicando_ahora"), rpc("resumen_de_alumnos"), rpc("entradas_rechazadas"),
  ...["grupos?select=id,curso,asignatura,nombre", "matriculas?select=codigo,grupo_id,activa", "listones?select=asignatura,modo,leccion,minimo",
    "notas_que_no_cuadran?order=terminada_en.desc", "errores?order=ocurrido_en.desc&limit=50", "puente?select=ultima_vez,listones_copiados_en,avisos"].map((r) => pedir(r))]);
const haceDias = (n) => new Date(Date.parse(`${hoy}T12:00Z`) - n * 86400000).toISOString().slice(0, 10);
for (const p_desde of [haceDias(6), haceDias(29), `${curso.slice(0, 4)}-09-01`]) await Promise.all([rpc("practica", { p_desde }), rpc("uso_de_la_escucha", { p_desde })]);
await Promise.all(personas.map(async ({ codigo }) => {
  const [pasadas] = await Promise.all([rpc("pasadas_de", { p_codigo: codigo }), rpc("practica", { p_codigo: codigo })]);
  for (const { id } of pasadas) await Promise.all([pedir(`pasadas?id=eq.${id}&select=codigo`),
    pedir(`registros?pasada_id=eq.${id}&select=ejercicio,tipo,intento,segundos,aciertos,total,datos,ocurrido_en&order=ocurrido_en,segundos,id&limit=1000&offset=0`)]);
}));
// Una lista del curso con de todo: uno que cambia de grupo, una nueva, uno con otro correo y dos que faltan.
const clase = personas.filter((p) => p.correo.startsWith("clase.")).sort((a, b) => a.correo.localeCompare(b.correo));
const grupos = respuestas["grupos?select=id,curso,asignatura,nombre"], matriculas = respuestas["matriculas?select=codigo,grupo_id,activa"];
const lista = ["Nombre\tCorreo\tGrupo\tAsignatura", ...clase.filter((p) => !/emma|saul/.test(p.correo)).map((p) => {
  const g = grupos.find((x) => x.id === matriculas.find((m) => m.codigo === p.codigo).grupo_id);
  return [p.nombre, p.correo.replace("hector", "hector.nuevo"), p.correo.includes("bruno") ? "A3-2" : g.nombre, g.asignatura].join("\t");
}), "Nuria de Mentira\tclase.nuria@example.com\tA3-1\tA3"].join("\n");
for (const c of [curso, "2027-28"]) await rpc("cargar_lista", { p_curso: c, p_filas: leerPegado(lista).filas });

// Todo en una sola carpeta, para poder publicarla en cualquier sitio.
mkdirSync(salida, { recursive: true });
for (const f of ["estilo.css", "vista.js", "piezas.js", "graficos.js", "lista.js", "ejemplo/index.html", "ejemplo/ejemplo.js", "ejemplo/ejemplo.css"])
  writeFileSync(`${salida}/${f.replace("ejemplo/", "")}`, readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replaceAll('"../', '"./'));
writeFileSync(`${salida}/grabado.json`, JSON.stringify({ ahora, lista, respuestas }));
