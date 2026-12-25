-- Los cuestionarios de reglas de escritura. Se pega después de 006. No borra ni cambia nada guardado, y pegarlo dos
-- veces no hace nada. A la hoja no pasa nada de esto: el puente solo lleva las fichas de Armonizar.
begin;

insert into privado.aplicaciones values ('reglas', 'Reglas de escritura') on conflict do nothing;
insert into privado.modos values ('reglas', 'Reglas de escritura') on conflict do nothing;

-- Cada foto es un acorde, un enlace de dos o una melodía: cuál era, qué regla rompía y qué se contestó. Al abrir la práctica no se sabe qué acordes van
-- a salir (dependen de lo que se vaya fallando), así que los fragmentos son «1», «2»… y el acorde va aquí.
insert into privado.formatos (aplicacion, tipo, version, esquema) values
('reglas', 'foto', 1, $${
  "type": "object", "additionalProperties": false, "required": ["acorde", "tipo", "marcada"],
  "properties": {
    "acorde":  { "type": "string", "pattern": "^((Y|X[NS]·(piano|coro))·[A-Za-z]{3,5}(·[0-9]{2}(-[0-9]{2}){3}){1,2}|M·[A-Za-z]{3,5}·[124]{1,4}(-[124]{1,4}){1,3}·[0-9]{2}(-[0-9]{2}){5,11})$" },
    "tipo":    { "enum": ["correcto", "incompleto", "alienigena", "tesitura", "distancia", "cruce", "unisono", "quintas_seguidas", "octavas_seguidas", "quinta_directa", "octava_directa",
                           "comun_perdida", "salto", "bajo_directo", "sin_resolver", "duplicada",
                           "final", "cima", "sin_alterar", "segunda_aumentada", "salto_grande", "sin_compensar", "extremos"] },
    "marcada": { "enum": ["correcto", "incompleto", "alienigena", "tesitura", "distancia", "cruce", "unisono", "quintas_seguidas", "octavas_seguidas", "quinta_directa", "octava_directa",
                           "comun_perdida", "salto", "bajo_directo", "sin_resolver", "duplicada",
                           "final", "cima", "sin_alterar", "segunda_aumentada", "salto_grande", "sin_compensar", "extremos"] },
    "senaladas": { "type": "boolean" } } }$$),
('reglas', 'pasada', 1, $${
  "type": "object", "additionalProperties": false, "required": ["aciertos", "total"],
  "properties": { "aciertos": { "type": "integer", "minimum": 0, "maximum": 200 },
                  "total":    { "type": "integer", "minimum": 1, "maximum": 200 } } }$$)
on conflict do nothing;

-- Qué regla se practica en cada respuesta. Quintas y octavas van juntas, como en su candado (reglas/catalogo.js).
-- Ver un error donde no lo hay cuenta como fallo de la regla que se ha marcado. En un enlace correcto solo se señalan las
-- notas tendenciales: si se señalan mal, es un fallo de esa regla.
create or replace function privado.concepto_de(p_datos jsonb) returns text
language sql immutable set search_path = ''
as $$
  select case x when 'quintas_seguidas' then 'seguidas' when 'octavas_seguidas' then 'seguidas'
                when 'quinta_directa' then 'directas' when 'octava_directa' then 'directas'
                when 'comun_perdida' then 'comunes' when 'salto' then 'cercanas' when 'bajo_directo' then 'contrario'
                when 'sin_resolver' then 'tendenciales' when 'duplicada' then 'tendenciales'
                when 'final' then 'reposo' when 'cima' then 'culminante' when 'extremos' then 'extremas'
                when 'sin_alterar' then 'menor' when 'segunda_aumentada' then 'menor'
                when 'salto_grande' then 'saltos' when 'sin_compensar' then 'saltos' else x end
  from (select case when p_datos ->> 'tipo' = 'correcto' and p_datos ->> 'marcada' = 'correcto' and p_datos ->> 'senaladas' = 'false' then 'tendenciales'
                    when p_datos ->> 'tipo' = 'correcto' then p_datos ->> 'marcada' else p_datos ->> 'tipo' end) c(x)
$$;
revoke all on function privado.concepto_de(jsonb) from public, anon;
grant execute on function privado.concepto_de(jsonb) to authenticated;

-- Lo que necesita la página del estudiante: sus respuestas en orden, para saber qué le toca repasar; sus mejores marcas;
-- y, de cada tema y modo de Armonizar, su mejor nota (la del primer intento, como en la hoja) y el mínimo que tiene. Quien es a la vez profesor y alumno
-- recibe solo lo suyo. Las marcas se cuentan de las respuestas, no de lo que diga la página.
create or replace function public.mi_progreso() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with mias as (
    select r.pasada_id, r.ocurrido_en, r.ejercicio, r.datos, r.aciertos
    from public.registros r
    where r.codigo = (select privado.alumno_actual()) and r.aplicacion = 'reglas' and r.tipo = 'foto'
  ), hechas as (
    select p.filtro ->> 'practica' as practica, (select sum(m.aciertos) from mias m where m.pasada_id = p.id) as aciertos,
           cardinality(p.fragmentos) as total
    from public.pasadas p
    where p.codigo = (select privado.alumno_actual()) and p.aplicacion = 'reglas' and p.terminada_en is not null
  ), fichas as (
    select lecciones[1] as leccion, modo, max(replace(valores ->> 'NOTA', ',', '.')::numeric) as nota
    from public.pasadas
    where codigo = (select privado.alumno_actual()) and aplicacion = 'armonizar' and tipo = 'ficha' and terminada_en is not null
      and cardinality(lecciones) = 1 group by 1, 2
  )
  select jsonb_build_object(
    'respuestas', (select coalesce(jsonb_agg(datos - 'acorde' || jsonb_build_object('cuando', ocurrido_en)
                                             order by ocurrido_en, ejercicio), '[]') from mias),
    'marcas', (select coalesce(jsonb_object_agg(practica, jsonb_build_object('mejor', mejor, 'total', total)), '{}')
               from (select distinct on (practica) practica, aciertos as mejor, total from hechas
                     where practica is not null order by practica, aciertos desc) m),
    'fichas', (select coalesce(jsonb_agg(jsonb_build_object('leccion', leccion, 'modo', modo, 'nota', nota,
                 'minimo', nullif(public.mi_liston('armonizar', modo, leccion), 0)) order by leccion, modo), '[]') from fichas))
$$;

-- El semáforo del profesor: cómo lleva cada alumno cada concepto, de 0 a 10. Un concepto es una regla de escritura o un tema de
-- Armonizar. Lo reciente pesa más: la última respuesta cuenta 1, y cada una hacia atrás, un 10 % menos que la siguiente.
--   * De Armonizar cuenta el primer intento de cada ejercicio, si la ficha es de un solo tema.
create or replace function public.dominio_por_concepto() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with respuestas as (
    select codigo, privado.concepto_de(datos) as concepto,
           aciertos::numeric / total as parte, ocurrido_en, id
    from public.registros
    where aplicacion = 'reglas' and tipo = 'foto' and privado.concepto_de(datos) <> 'correcto'
    union all
    select r.codigo, p.lecciones[1], r.aciertos::numeric / r.total, r.ocurrido_en, r.id
    from public.registros r join public.pasadas p on p.id = r.pasada_id
    where r.aplicacion = 'armonizar' and r.tipo = 'foto' and r.intento = 1 and cardinality(p.lecciones) = 1
  ), pesadas as (
    select *, power(0.9, row_number() over (partition by codigo, concepto order by ocurrido_en desc, id) - 1) as peso from respuestas
  )
  select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
    select codigo, concepto, round(10 * sum(parte * peso) / sum(peso), 1) as nota, count(*) as respuestas from pesadas group by 1, 2
  ) x
$$;

-- Para que el profesor vea a quién le toca repasar. La cuenta del repaso la hace la página, la misma que ve el estudiante
-- (reglas/repaso.js); aquí van las reglas que tiene superadas (14 de 15; en los enlaces, con piano o con coro) y sus respuestas. Un fallo devuelve al principio, así
-- que de cada regla basta con lo que hay desde el último.
create or replace function public.repasos_de_la_clase() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with respuestas as (
    select codigo, pasada_id, privado.concepto_de(datos) as regla,
           aciertos, ocurrido_en, ejercicio
    from public.registros where aplicacion = 'reglas' and tipo = 'foto'
  ), superadas as (
    select distinct p.codigo, split_part(p.filtro ->> 'practica', '-', 1) as regla
    from public.pasadas p
    where p.aplicacion = 'reglas' and p.terminada_en is not null and p.filtro ->> 'practica' not in ('jefe', 'repaso')
      and (select sum(r.aciertos) from respuestas r where r.pasada_id = p.id) >= 0.9 * cardinality(p.fragmentos)
  ), utiles as (
    select r.*, max(ocurrido_en) filter (where aciertos = 0) over (partition by codigo, regla) as ultimo_fallo
    from respuestas r join superadas using (codigo, regla)
  )
  select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'superadas', superadas, 'respuestas', suyas)), '[]') from (
    select codigo, jsonb_agg(distinct regla) as superadas,
           jsonb_agg(jsonb_build_object('tipo', regla, 'marcada', case when aciertos = 0 then 'correcto' else regla end, 'cuando', ocurrido_en)
                     order by ocurrido_en, ejercicio) as suyas
    from utiles where ultimo_fallo is null or ocurrido_en >= ultimo_fallo group by codigo
  ) x
$$;

-- «En conjunto» mide la escucha de Armonizar. Aquí no se escucha igual: sin esto, bajaría sin motivo.
create or replace function public.uso_de_la_escucha(p_desde date default null) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with todo as (
    select pasada_id, ejercicio, codigo, tipo, datos, ocurrido_en
    from public.registros
    where aplicacion = 'armonizar' and ejercicio is not null and tipo in ('foto', 'escucha', 'ayuda', 'ejercicio', 'control')
      and (p_desde is null or ocurrido_en >= p_desde::timestamp at time zone 'Europe/Madrid')
  ), ejercicios as (
    select pasada_id, ejercicio, codigo, bool_or(tipo = 'escucha') as suena,
           coalesce(bool_or((datos -> 'controles' ->> 'instrumento_de_entrada')::boolean) filter (where tipo = 'ejercicio'), false) as de_entrada,
           min(ocurrido_en) filter (where tipo = 'control' and datos ->> 'cual' = 'instrumento') as elige_en
    from todo group by 1, 2, 3 having bool_or(tipo = 'foto')
  ), cuentas as (
    select codigo, 'ejercicios' as clase, null as cual, false as de_entrada, count(*) as n from ejercicios group by 1
    union all
    select codigo, 'en_silencio', null, false, count(*) from ejercicios where not suena group by 1
    union all
    select codigo, 'escucha', datos ->> 'cual', false, count(distinct (pasada_id, ejercicio))
      from todo join ejercicios using (pasada_id, ejercicio, codigo) where tipo = 'escucha' group by 1, 3
    union all
    select codigo, 'instrumento', datos ->> 'instrumento', e.de_entrada and (elige_en is null or elige_en > ocurrido_en),
           count(distinct (pasada_id, ejercicio))
      from todo join ejercicios e using (pasada_id, ejercicio, codigo)
      where tipo = 'escucha' and datos ? 'instrumento' group by 1, 3, 4
    union all
    select codigo, 'ayuda', datos ->> 'cual', false, count(distinct (pasada_id, ejercicio)) from todo where tipo = 'ayuda' group by 1, 3
  )
  select coalesce(jsonb_agg(to_jsonb(cuentas)), '[]') from cuentas
$$;

revoke all on function public.mi_progreso(), public.dominio_por_concepto(), public.repasos_de_la_clase() from public, anon, authenticated;
grant execute on function public.mi_progreso(), public.dominio_por_concepto(), public.repasos_de_la_clase() to authenticated;

commit;
