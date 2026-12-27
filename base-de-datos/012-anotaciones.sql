-- Los ejercicios escritos que el profesor corrige en clase. Una fila por entrega: los temas, qué ha fallado y cuánto, y una sola nota,
-- que se calcula aquí con la misma cuenta que su pantalla de diciembre. Solo las ve y las cambia el profesor que las pone.
-- Se pega después de 010; da igual si está o no 011. No cambia nada de lo guardado, y pegarlo dos veces no hace nada.
begin;

create table if not exists public.anotaciones (
  id          uuid primary key,                    -- lo pone el aparato: repetir un envío que se cortó no lo duplica
  profesor    uuid not null references privado.profesores,
  codigo      uuid not null,
  grupo_id    bigint not null,
  temas       text[] not null check (cardinality(temas) <= 60),                      -- vacío: no lo ha dicho
  marcas      jsonb not null check (jsonb_typeof(marcas) = 'object'),                -- { "Paralelas y directas": 2 }
  leccion     text not null check (leccion in ('', 'medias', 'no')),                 -- vacío: hace lo que pedía la lección
  nota        numeric(4, 2) not null check (nota between 0 and 10),
  anotada_en  timestamptz not null,
  recibida_en timestamptz not null default now(),
  quitada_en  timestamptz,                         -- con fecha, no cuenta: la ha deshecho
  foreign key (codigo, grupo_id) references public.matriculas (codigo, grupo_id)
);
create index if not exists anotaciones_de_un_grupo on public.anotaciones (grupo_id, anotada_en);
create index if not exists anotaciones_de_un_alumno on public.anotaciones (codigo);
alter table public.anotaciones enable row level security;
revoke all on public.anotaciones from public, anon, authenticated;
grant select on public.anotaciones to authenticated;
drop policy if exists "el profesor ve lo que anota" on public.anotaciones;
create policy "el profesor ve lo que anota" on public.anotaciones
  for select to authenticated using (profesor = (select privado.profesor_actual()));

-- Qué anotaciones están ya en la hoja, y de cuáles se ha quitado allí la nota.
create table if not exists privado.anotaciones_en_la_hoja (
  anotacion_id uuid primary key references public.anotaciones,
  pasada_en    timestamptz,
  quitada_en   timestamptz
);
alter table privado.anotaciones_en_la_hoja enable row level security;


-- ============ La nota ============

-- Los errores que se pueden marcar, en el orden de la pantalla. Los mismos están en profesor/anotar.js: se cambian en los dos sitios.
create or replace function privado.errores_de_anotar() returns table (orden bigint, eje text, error text)
language sql immutable set search_path = ''
as $$
  select row_number() over (order by e.n, x.i), e.eje, x.error from (values
    (1, 'escritura', array['Notas del acorde', 'Duplicaciones', 'Tesitura y distancias', 'Paralelas y directas', 'Notas tendenciales', 'Movimiento y notas comunes',
      'Cifrado barroco', 'Cifrado funcional', 'No se corresponden', 'Perfil melódico', 'Escala menor melódica', 'Saltos y extremos']),
    (2, 'sintaxis', array['Cadencias', 'Prolongaciones armónicas', 'Síncopa armónica', 'Marchas progresivas', 'Préstamos tonales', 'Préstamos modales', 'Modulación'])
  ) e (n, eje, errores), unnest(e.errores) with ordinality x (error, i) order by e.n, x.i
$$;

-- 10 menos el peor error de escritura y menos el peor de sintaxis (leve 1, medio 2,5, grave 4), y sin pasar del tope de la lección.
create or replace function privado.nota_de_anotacion(p_marcas jsonb, p_leccion text) returns numeric
language sql immutable set search_path = ''
as $$
  select least(10 - sum(peor), case p_leccion when 'medias' then 6 when 'no' then 4 else 10 end)
  from (select max((array[0, 1, 2.5, 4])[1 + coalesce((p_marcas ->> error)::integer, 0)]) as peor from privado.errores_de_anotar() group by eje) x
$$;


-- ============ Anotar y deshacer ============

create or replace function public.anotar(p_id uuid, p_codigo uuid, p_grupo_id bigint, p_temas text[], p_marcas jsonb, p_leccion text, p_anotada_en timestamptz) returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo   uuid := privado.exigir_profesor();
  v_nota numeric;
begin
  select nota into v_nota from public.anotaciones where id = p_id and profesor = v_yo;
  if found then return v_nota; end if;             -- ya había llegado
  if not exists (select from public.matriculas m join public.grupos g on g.id = m.grupo_id
                 where m.codigo = p_codigo and m.grupo_id = p_grupo_id and m.activa and g.profesor = v_yo) then
    raise sqlstate 'PT404' using message = 'Esa persona no está en ese grupo tuyo.', detail = 'no_es_de_ese_grupo';
  end if;
  if p_id is null or p_anotada_en is null or p_temas is null or array_position(p_temas, null) is not null
     or exists (select from unnest(p_temas) t where t !~ '^(A|Co)-[1-9][0-9]?$')
     or coalesce(p_leccion, '?') not in ('', 'medias', 'no') or jsonb_typeof(p_marcas) is distinct from 'object' then
    raise sqlstate 'PT422' using message = 'La anotación está mal formada.', detail = 'anotacion_mal';
  end if;
  if exists (select from jsonb_each(p_marcas) m where m.value not in ('1', '2', '3') or m.key not in (select error from privado.errores_de_anotar())) then
    raise sqlstate 'PT422' using message = 'Hay un error marcado que no conozco.', detail = 'anotacion_mal';
  end if;
  v_nota := privado.nota_de_anotacion(p_marcas, p_leccion);
  insert into public.anotaciones (id, profesor, codigo, grupo_id, temas, marcas, leccion, nota, anotada_en)
    values (p_id, v_yo, p_codigo, p_grupo_id, p_temas, p_marcas, p_leccion, v_nota, least(p_anotada_en, now()))    -- un reloj adelantado no escribe en el futuro
    on conflict (id) do nothing;
  return v_nota;
end $$;

-- Deshacer. Si aún no había llegado, no hay nada que quitar.
create or replace function public.quitar_anotacion(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_profesor();
begin
  update public.anotaciones set quitada_en = now() where id = p_id and profesor = v_yo and quitada_en is null;
end $$;


-- ============ El paso a la hoja, para el puente ============

-- nuevas: las que faltan en la hoja. quitar: las deshechas; se piden aunque no conste que llegaron, por si la pasada se cortó tras escribirlas.
create or replace function public.puente_anotaciones(p_limite integer default 100) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with yo as materialized (
    select privado.exigir_llave('puente') as profesor
  ), todas as (
    select a.*, h.pasada_en, h.quitada_en as quitada_alli, x.correo, x.nombre, g.nombre as grupo, g.asignatura
    from public.anotaciones a join public.grupos g on g.id = a.grupo_id
      left join privado.personas x on x.codigo = a.codigo left join privado.anotaciones_en_la_hoja h on h.anotacion_id = a.id
    where a.profesor = (select profesor from yo)
  ), faltan as (
    select * from todas where quitada_en is null and pasada_en is null
  ), tanda as (
    select * from faltan where correo is not null order by anotada_en, id limit least(greatest(p_limite, 1), 500)
  )
  select jsonb_build_object(
    'nuevas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'anotada_en', anotada_en, 'correo', correo, 'nombre', nombre, 'grupo', grupo, 'asignatura', asignatura,
        'nota', nota, 'temas', temas, 'leccion', leccion,
        'escritura', (select coalesce(string_agg(e.error || ':' || (marcas ->> e.error), ' · ' order by e.orden), '') from privado.errores_de_anotar() e where e.eje = 'escritura' and marcas ? e.error),
        'sintaxis', (select coalesce(string_agg(e.error || ':' || (marcas ->> e.error), ' · ' order by e.orden), '') from privado.errores_de_anotar() e where e.eje = 'sintaxis' and marcas ? e.error)
      ) order by anotada_en, id), '[]') from tanda),
    'quitar', (select coalesce(jsonb_agg(id), '[]') from todas where quitada_en is not null and quitada_alli is null),
    'sin_correo', (select count(*) from faltan where correo is null and recibida_en > now() - interval '30 days'))
  from yo
$$;

create or replace function public.puente_anotaciones_hechas(p_pasadas uuid[], p_quitadas uuid[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_llave('puente');
begin
  insert into privado.anotaciones_en_la_hoja (anotacion_id, pasada_en)
    select id, now() from public.anotaciones where id = any (p_pasadas) and profesor = v_yo
    on conflict (anotacion_id) do update set pasada_en = coalesce(privado.anotaciones_en_la_hoja.pasada_en, now());
  insert into privado.anotaciones_en_la_hoja (anotacion_id, quitada_en)
    select id, now() from public.anotaciones where id = any (p_quitadas) and profesor = v_yo and quitada_en is not null
    on conflict (anotacion_id) do update set quitada_en = now();
end $$;

-- La de 004, con las dos tablas nuevas, para que entren en la copia de seguridad.
create or replace function public.leer_tabla(p_tabla text, p_tras uuid default null, p_limite integer default 3000) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_abiertas constant text[] := array['grupos', 'matriculas', 'pasadas', 'registros', 'errores', 'listones'];
  v_cerradas constant text[] := array['centros', 'codigos', 'personas', 'profesores', 'pasadas_en_la_hoja', 'anotaciones', 'anotaciones_en_la_hoja'];
  v_filas jsonb;
  v_sigue uuid;
begin
  if p_tabla = any (v_abiertas) then perform privado.exigir_llave('puente', 'lectura');
  else perform privado.exigir_llave('puente'); end if;
  if p_tabla in ('pasadas', 'registros') then
    execute format('select coalesce(jsonb_agg(to_jsonb(t) order by t.id), ''[]''), case when count(*) = $2 then (array_agg(t.id order by t.id desc))[1] end
                    from (select * from public.%I where $1 is null or id > $1 order by id limit $2) t', p_tabla)
      into v_filas, v_sigue using p_tras, least(greatest(p_limite, 1), 5000);
  elsif p_tabla = any (v_abiertas || v_cerradas) then
    execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from %I.%I t',
      case when p_tabla = any (v_abiertas || 'anotaciones'::text) then 'public' else 'privado' end, p_tabla) into v_filas;
  else
    raise sqlstate 'PT404' using message = 'Esa tabla no se puede pedir.', detail = 'tabla_desconocida';
  end if;
  return jsonb_build_object('filas', v_filas, 'sigue', v_sigue);
end $$;

revoke all on function privado.errores_de_anotar(), privado.nota_de_anotacion(jsonb, text), public.anotar(uuid, uuid, bigint, text[], jsonb, text, timestamptz),
  public.quitar_anotacion(uuid), public.puente_anotaciones(integer), public.puente_anotaciones_hechas(uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.anotar(uuid, uuid, bigint, text[], jsonb, text, timestamptz), public.quitar_anotacion(uuid) to authenticated;
grant execute on function public.puente_anotaciones(integer), public.puente_anotaciones_hechas(uuid[], uuid[]) to anon;

commit;
