-- Los candados se abren con 9 de las 10 últimas respuestas, y los monstruos caen con 14 de 15 (Diego, 26-XII-2026); antes, 14 de 15 y 18 de 20.
-- Se pega después de 013 y ANTES de publicar la página que lo usa. No borra ni cambia nada guardado, y pegarlo dos veces no hace nada.
begin;

-- Cuántas respuestas seguidas se miran.
create or replace function privado.tramo_de(p_practica text) returns integer
language sql immutable set search_path = ''
as $$ select case when p_practica like 'jefe%' then 15 else 10 end $$;

-- Como en 009, salvo las marcas: lo que se consiguió con las cuentas de antes sigue conseguido.
create or replace function public.mi_progreso() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with mias as (
    select r.pasada_id, r.ocurrido_en, r.ejercicio, r.datos, r.aciertos
    from public.registros r
    where r.codigo = (select privado.alumno_actual()) and r.aplicacion = 'reglas' and r.tipo = 'foto'
  ), hechas as (
    select * from (
      select p.filtro ->> 'practica' as practica, p.terminada_en, x.total, x.ahora, privado.mejor_tramo(p.id, x.total) as aciertos
      from public.pasadas p, lateral (
        select privado.tramo_de(p.filtro ->> 'practica'), true
        union all select case when p.filtro ->> 'practica' like 'jefe%' then 20 else 15 end, false where p.filtro ->> 'practica' <> 'repaso') x(total, ahora)
      where p.codigo = (select privado.alumno_actual()) and p.aplicacion = 'reglas') t
    where aciertos >= 0.9 * total or (ahora and terminada_en is not null)      -- si ya lo había logrado, da igual que se cortara al terminar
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
                     where practica is not null order by practica, aciertos >= 0.9 * total desc, ahora desc, aciertos desc) m),
    'fichas', (select coalesce(jsonb_agg(jsonb_build_object('leccion', leccion, 'modo', modo, 'nota', nota,
                 'minimo', nullif(public.mi_liston('armonizar', modo, leccion), 0)) order by leccion, modo), '[]') from fichas))
$$;

commit;
