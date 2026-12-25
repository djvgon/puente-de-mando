-- El candado de una regla se abre con lo último que se ha contestado, no con la práctica entera: 14 bien de 15 seguidas, o
-- 18 de 20 con los monstruos (Diego). Se pega después de 008 y ANTES de publicar la página que lo usa. No borra ni cambia nada guardado, y pegarlo dos
-- veces no hace nada. A Armonizar no le afecta: sus fichas siguen sin poder terminarse a medias.
begin;

-- Cuántas respuestas seguidas se miran.
create or replace function privado.tramo_de(p_practica text) returns integer
language sql immutable set search_path = ''
as $$ select case when p_practica like 'jefe%' then 20 when p_practica = 'repaso' then 10 else 15 end $$;

-- De esas, cuántas están bien en el mejor momento de la práctica. Lo cuenta de las respuestas guardadas, con los permisos de quien pregunta.
create or replace function privado.mejor_tramo(p_pasada uuid, p_tramo integer) returns integer
language sql stable security invoker set search_path = ''
as $$
  select coalesce(max(bien), 0)::integer from (
    select sum(aciertos) over (order by ejercicio rows between p_tramo - 1 preceding and current row) as bien
    from public.registros where pasada_id = p_pasada and aplicacion = 'reglas' and tipo = 'foto') x
$$;
revoke all on function privado.tramo_de(text), privado.mejor_tramo(uuid, integer) from public, anon;
grant execute on function privado.tramo_de(text), privado.mejor_tramo(uuid, integer) to authenticated;

-- Como en 001, salvo lo que se dice de las reglas.
create or replace function public.terminar_pasada(
  p_id uuid, p_terminada_en timestamptz, p_formato integer, p_valores jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_codigo uuid := privado.exigir_alumno();
  v_pasada public.pasadas;
  v_hechos integer;
begin
  select * into v_pasada from public.pasadas where id = p_id and codigo = v_codigo for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Esa ficha no existe o no es tuya.', detail = 'pasada_desconocida';
  end if;
  if v_pasada.terminada_en is not null then
    return p_id;    -- ya estaba terminada: no se cambia nada
  end if;
  if p_terminada_en is null then
    raise sqlstate 'PT422' using message = 'Falta la hora de terminar.', detail = 'falta_hora';
  end if;
  select count(distinct ejercicio) into v_hechos from public.registros where pasada_id = p_id and tipo = 'foto';
  -- En las reglas no se sabe de antemano cuántas preguntas harán falta: la práctica se abre con sitio de sobra, y al
  -- terminar se queda con las que se han contestado, si van seguidas desde la primera.
  if v_pasada.aplicacion = 'reglas' and v_hechos between 10 and cardinality(v_pasada.fragmentos)
     and v_hechos = (select max(ejercicio) from public.registros where pasada_id = p_id and tipo = 'foto') then
    v_pasada.fragmentos := v_pasada.fragmentos[1:v_hechos];
  end if;
  if v_hechos < cardinality(v_pasada.fragmentos) then
    raise sqlstate 'PT409' using message = 'Faltan ejercicios por comprobar.', detail = 'faltan_ejercicios';
  end if;
  perform privado.exigir_formato(v_pasada.aplicacion, 'pasada', p_formato, p_valores);
  update public.pasadas set terminada_en = p_terminada_en, formato = p_formato, valores = p_valores, fragmentos = v_pasada.fragmentos where id = p_id;
  return p_id;
end $$;

-- Como en 007, salvo las marcas.
create or replace function public.mi_progreso() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with mias as (
    select r.pasada_id, r.ocurrido_en, r.ejercicio, r.datos, r.aciertos
    from public.registros r
    where r.codigo = (select privado.alumno_actual()) and r.aplicacion = 'reglas' and r.tipo = 'foto'
  ), hechas as (
    select * from (
      select p.filtro ->> 'practica' as practica, p.terminada_en, x.total, privado.mejor_tramo(p.id, x.total) as aciertos
      from public.pasadas p, lateral (select privado.tramo_de(p.filtro ->> 'practica')) x(total)
      where p.codigo = (select privado.alumno_actual()) and p.aplicacion = 'reglas') t
    where terminada_en is not null or aciertos >= 0.9 * total      -- si ya lo había logrado, da igual que se cortara al terminar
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

-- Como en 007, salvo cuándo está superada una regla.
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
    where p.aplicacion = 'reglas' and p.filtro ->> 'practica' not like 'jefe%' and p.filtro ->> 'practica' <> 'repaso'
      and privado.mejor_tramo(p.id, privado.tramo_de(p.filtro ->> 'practica')) >= 0.9 * privado.tramo_de(p.filtro ->> 'practica')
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

commit;
