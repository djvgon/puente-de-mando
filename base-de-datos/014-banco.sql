-- Los fragmentos del banco de Armonizar que el profesor corrige en el Configurador y envía para que se publiquen.
-- Aquí solo esperan: los alumnos siguen leyendo el banco publicado, y nada de esto llega a ellos por sí solo.
-- Enviar puede solo el profesor. Leer puede cualquiera, porque son ejercicios que se van a publicar: no hay nada de los alumnos.
-- Se pega después de 003; da igual si están o no las demás. No cambia nada de lo guardado, y pegarlo dos veces no hace nada.
begin;

create table if not exists privado.banco_enviado (
  envio      uuid not null,                        -- lo pone el aparato: repetir un envío que se cortó no lo duplica
  fragmento  text not null check (fragmento ~ '^[A-Z][A-Za-z]?-[0-9]{1,2}-[0-9]{1,3}$'),
  profesor   uuid not null references privado.profesores,
  contenido  json,                                 -- vacío: pide quitarlo del banco. json y no jsonb, que cambia el orden de los datos y rompería el sello de los cerrados
  base       text check (length(base) <= 32),      -- la huella de lo publicado cuando se envió; vacía: no estaba publicado
  a_ciegas   boolean not null default false,       -- el Configurador no sabía de qué versión partía: hay que mirarlo con más cuidado
  enviado_en timestamptz not null default clock_timestamp(),
  primary key (envio, fragmento)
);
create index if not exists banco_enviado_por_fragmento on privado.banco_enviado (fragmento, enviado_en desc);
alter table privado.banco_enviado enable row level security;
revoke all on privado.banco_enviado from public, anon, authenticated;

-- p_fragmentos: [{ id, contenido, base, a_ciegas }]. Entra todo o no entra nada. Devuelve p_id: es la prueba de que está guardado.
create or replace function public.enviar_banco(p_id uuid, p_fragmentos json) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_profesor();
begin
  if p_id is null or json_typeof(p_fragmentos) is distinct from 'array' then
    raise sqlstate 'PT422' using message = 'El envío está mal formado.', detail = 'banco_mal';
  end if;
  if json_array_length(p_fragmentos) not between 1 and 500 or length(p_fragmentos::text) > 4000000 then
    raise sqlstate 'PT422' using message = 'El envío está vacío o es demasiado grande.', detail = 'banco_mal';
  end if;
  if exists (select from json_array_elements(p_fragmentos) f
             where json_typeof(f) <> 'object' or coalesce(f ->> 'id', '') !~ '^[A-Z][A-Za-z]?-[0-9]{1,2}-[0-9]{1,3}$'
                or f -> 'contenido' is null or length(f ->> 'base') > 32
                or (json_typeof(f -> 'contenido') <> 'null' and (f -> 'contenido' ->> 'id') is distinct from (f ->> 'id'))) then
    raise sqlstate 'PT422' using message = 'Hay un fragmento mal formado.', detail = 'banco_mal';
  end if;
  insert into privado.banco_enviado (envio, fragmento, profesor, contenido, base, a_ciegas)
    select p_id, f ->> 'id', v_yo, case when json_typeof(f -> 'contenido') = 'object' then f -> 'contenido' end, nullif(f ->> 'base', ''), coalesce((f ->> 'a_ciegas') = 'true', false)
    from json_array_elements(p_fragmentos) f
    on conflict do nothing;
  return p_id;
end $$;

-- Lo último enviado de cada fragmento. Si ya está publicado o no, lo sabe quien compara con el banco publicado.
create or replace function public.banco_enviado() returns json
language sql stable security definer set search_path = ''
as $$
  select coalesce(json_agg(json_build_object('id', fragmento, 'contenido', contenido, 'base', base, 'a_ciegas', a_ciegas, 'enviado_en', enviado_en) order by fragmento), '[]')
  from (select distinct on (fragmento) * from privado.banco_enviado order by fragmento, enviado_en desc, envio) x
$$;

revoke all on function public.enviar_banco(uuid, json), public.banco_enviado() from public, anon, authenticated;
grant execute on function public.enviar_banco(uuid, json) to authenticated;
grant execute on function public.banco_enviado() to anon, authenticated;

commit;
