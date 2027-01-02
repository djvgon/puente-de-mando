// Compone los archivos que se pegan en el proyecto REAL a partir de los de este repositorio, para que sean siempre
// los últimos. No se conecta a nada.
//   node activacion/preparar.mjs CARPETA                          los de Supabase
//   node activacion/preparar.mjs CARPETA DIRECCION LLAVE_PUBLICA  además, el puente, y pone los dos datos en pieza/configuracion.js
// Los dos datos son públicos. Una llave secreta aquí se rechaza.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const raiz = new URL("../", import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, raiz), "utf8");
const [carpeta, direccion, llave] = process.argv.slice(2);
if (!carpeta || (direccion && !llave)) { console.error("Uso: preparar.mjs CARPETA [DIRECCION LLAVE_PUBLICA]"); process.exit(1); }
mkdirSync(carpeta, { recursive: true });
const dejar = (nombre, texto) => { writeFileSync(`${carpeta}/${nombre}`, texto); console.log(nombre); };

// Todo en una sola transacción: o queda entero, o no queda nada.
const partes = ["001-registro", "002-armonizar", "003-profesor", "004-puente", "005-entrada", "006-contrapunto", "007-reglas", "008-sin-reglas", "009-ultimas-respuestas", "010-presencia", "012-anotaciones", "013-melodia", "014-banco", "018-menos-preguntas", "020-cruces-y-unisonos"].map((n) => {
  const t = leer(`base-de-datos/${n}.sql`), sin = t.replace(/^(begin|commit);[ \t]*$/gm, "");
  if ((t.match(/^(begin|commit);[ \t]*$/gm) ?? []).length !== 2) throw new Error(`${n}: se esperaba un begin y un commit.`);
  return `-- ######## ${n} ########\n${sin.trim()}\n`;
});
dejar("1-tablas-REAL.txt", `set registro.correo = 'ESCRIBE AQUÍ TU CORREO DEL CENTRO';

-- PARA EL PROYECTO REAL. Crea las tablas vacías, los permisos y tu alta como profesor. Se pega una sola vez, en un
-- proyecto recién creado. Si algo falla no queda nada a medias. En el proyecto de pruebas se niega y no cambia nada.
begin;

${partes.join("\n")}
${leer("activacion/alta.sql")}
commit;

select 'LISTO' as resultado, (select count(*) from privado.profesores) as profesores, (select count(*) from public.grupos) as grupos;
`);
dejar("2-comprobar-REAL.txt", leer("activacion/comprobar.sql"));
dejar("3-llave-del-puente-REAL.txt", leer("activacion/llave.sql"));

// Para el proyecto que ya tenía las tablas antes de que existiera 006.
dejar("6-contrapunto-REAL.txt", `${leer("base-de-datos/006-contrapunto.sql")}
select case when exists (select from privado.formatos where aplicacion = 'armonizar' and tipo = 'foto' and version = 2)
  then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 007.
dejar("7-reglas-REAL.txt", `${leer("base-de-datos/007-reglas.sql")}
select case when (select count(*) from privado.formatos where aplicacion = 'reglas') = 2 then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 008. Contesta qué grupos se quedan sin los cuestionarios, para comprobarlo.
dejar("8-sin-reglas-REAL.txt", `${leer("base-de-datos/008-sin-reglas.sql")}
select 'LISTO' as resultado, coalesce(string_agg(distinct asignatura || ' · ' || nombre, ', ') filter (where asignatura ~* U&'^ *an(a|\\00E1)'), 'ninguno') as sin_cuestionarios,
       coalesce(string_agg(distinct asignatura || ' · ' || nombre, ', ') filter (where asignatura !~* U&'^ *an(a|\\00E1)'), 'ninguno') as con_cuestionarios
from public.grupos;
`);

// Para el proyecto que ya las tenía antes de que existiera 009.
dejar("9-ultimas-respuestas-REAL.txt", `${leer("base-de-datos/009-ultimas-respuestas.sql")}
select case when privado.tramo_de('cruce') = 15 and privado.tramo_de('jefe') = 20 then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 010.
dejar("10-presencia-REAL.txt", `${leer("base-de-datos/010-presencia.sql")}
select case when to_regprocedure('public.estoy(integer, integer, boolean)') is not null and exists (select from cron.job where jobname = 'limpiar-presencias') then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 012.
dejar("12-anotaciones-REAL.txt", `${leer("base-de-datos/012-anotaciones.sql")}
select case when to_regclass('public.anotaciones') is not null then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 013.
dejar("13-melodia-REAL.txt", `${leer("base-de-datos/013-melodia.sql")}
select case when exists (select from privado.formatos where aplicacion = 'reglas' and tipo = 'foto' and version = 2 and esquema::jsonb #> '{properties,tipo,enum}' ? 'fin_tonica')
             and privado.concepto_de('{"tipo":"fin_otra","marcada":"fin_tonica"}') = 'reposo' then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 014.
dejar("14-banco-REAL.txt", `${leer("base-de-datos/014-banco.sql")}
select case when to_regclass('privado.banco_enviado') is not null and to_regprocedure('public.enviar_banco(uuid, json)') is not null then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 018.
dejar("18-menos-preguntas-REAL.txt", `${leer("base-de-datos/018-menos-preguntas.sql")}
select case when privado.tramo_de('cruce') = 10 and privado.tramo_de('jefe') = 15 then 'LISTO' else 'FALTA' end as resultado;
`);

// Para el proyecto que ya las tenía antes de que existiera 020.
dejar("20-cruces-y-unisonos-REAL.txt", `${leer("base-de-datos/020-cruces-y-unisonos.sql")}
select case when exists (select from privado.formatos where aplicacion = 'reglas' and tipo = 'foto' and version = 3 and esquema::jsonb #> '{properties,tipo,enum}' ? 'unisono_sale')
             and privado.concepto_de('{"tipo":"unisono_llega","marcada":"correcto"}') = 'unisonos' then 'LISTO' else 'FALTA' end as resultado;
`);

if (direccion) {
  const pruebas = /llapweupzsvwlvfslvpj/, limpia = direccion.replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(limpia)) throw new Error("La dirección ha de ser como https://….supabase.co");
  if (pruebas.test(limpia)) throw new Error("Esa es la dirección del proyecto de PRUEBAS.");
  if (!/^sb_publishable_[\w-]+$/.test(llave)) throw new Error("Esa no es la llave pública: ha de empezar por sb_publishable_");
  const poner = (texto) => {
    const nuevo = texto.replace(/https:\/\/[a-z0-9]{20}\.supabase\.co/, limpia).replace(/sb_publishable_[\w-]+/, llave).replace("del proyecto de PRUEBAS", "del proyecto REAL");
    if (!nuevo.includes(limpia) || !nuevo.includes(llave)) throw new Error("No encuentro dónde poner los dos datos.");
    return nuevo;
  };
  dejar("4-puente-REAL.txt", poner(leer("puente/puente.gs")));
  writeFileSync(new URL("pieza/configuracion.js", raiz), poner(leer("pieza/configuracion.js")));
  console.log("pieza/configuracion.js");
}
