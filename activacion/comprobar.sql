-- COMPROBAR EL PROYECTO REAL. Solo mira: no cambia nada, y se puede repetir cuando se quiera.
-- No enseña nombres ni correos: la respuesta se puede fotografiar.
with tablas as (
  select c.oid, n.nspname, c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'privado') and c.relkind = 'r'
), todo (orden, que, bien, cuanto) as (
  select 1, 'Tablas protegidas fila a fila', count(*) = 17 and bool_and(relrowsecurity),
         count(*) filter (where relrowsecurity) || ' de ' || count(*) from tablas
  union all
  select 2, 'Permisos de más sobre las tablas', count(*) = 0, count(*)::text
    from tablas t cross join unnest(array['anon', 'authenticated']) r cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) p
    where has_schema_privilege(r, t.nspname, 'USAGE') and has_table_privilege(r, t.oid, p)
      and not (t.nspname = 'public' and r = 'authenticated' and p = 'SELECT')
  union all
  select 3, 'Limpieza de cada noche', count(*) = 1, count(*)::text from cron.job where jobname = 'limpiar' and active
  union all
  select 4, 'Dominios de correo del centro', coalesce(bool_and(cardinality(dominios) = 2), false), coalesce(sum(cardinality(dominios)), 0)::text from privado.centros
  union all
  select 5, 'Profesores', count(*) = 1, count(*)::text from privado.profesores
  union all
  select 6, 'Modos de Armonizar', count(*) = 5, count(*)::text from privado.modos where aplicacion = 'armonizar'
  union all
  select 7, 'Cuentas inventadas de las pruebas', count(*) = 0, count(*)::text from auth.users where email like '%@example.com'
  union all
  select 8, 'Alumnos en la lista (además de ti)', null, count(*)::text from privado.personas p where not exists (select from privado.profesores f where f.codigo = p.codigo)
  union all
  select 9, 'Fichas terminadas, y cuántas están en la hoja', null,
         count(*) || ', ' || (select count(*) from privado.pasadas_en_la_hoja) from public.pasadas where tipo = 'ficha' and terminada_en is not null
  union all
  select 10, 'Último paso del puente (hora de Madrid)', null,
         coalesce((select to_char(max(ultima_vez) at time zone 'Europe/Madrid', 'DD/MM HH24:MI') from public.puente), 'todavía ninguno')
)
select que, case when bien then 'BIEN' when bien is null then 'dato' else 'MAL' end as resultado, cuanto from todo order by orden;
