-- Lo que necesita el puente: el guion de Google que lleva cada ficha terminada a la hoja del profesor,
-- copia los listones y guarda la copia de seguridad. Se ejecuta una vez, después de 001, 002 y 003.
--
-- El guion no entra con una cuenta. Se presenta con una llave propia, en la cabecera «x-llave», y con
-- ella solo puede llamar a las órdenes de este archivo: ninguna borra ni cambia actividad. De la llave
-- se guarda la huella, no el texto: se ve una sola vez, al crearla, y si se pierde se crea otra.

begin;

create table privado.llaves (
  huella    bytea primary key,
  para      text not null check (para in ('puente', 'lectura')),
  profesor  uuid not null references privado.profesores,
  creada_en timestamptz not null default now(),
  unique (para, profesor)
);

-- Qué fichas están ya en la hoja. La marca va aparte: la actividad no se toca.
create table privado.pasadas_en_la_hoja (
  pasada_id uuid not null references public.pasadas,
  profesor  uuid not null references privado.profesores,
  marcada_en timestamptz not null default now(),
  primary key (pasada_id, profesor)
);

alter table privado.entradas_rechazadas add column avisada_en timestamptz;   -- vacío: aún no ha ido en un correo

-- Cuándo pasó por última vez y qué ha encontrado dudoso. Los avisos van sin nombres ni correos.
create table public.puente (
  profesor             uuid primary key references privado.profesores,
  ultima_vez           timestamptz not null,
  listones_copiados_en timestamptz,
  avisos               jsonb not null default '[]'
    check (jsonb_typeof(avisos) = 'array' and length(avisos::text) <= 20000 and privado.sin_correos(avisos::text))
);

alter table privado.llaves             enable row level security;
alter table privado.pasadas_en_la_hoja enable row level security;
alter table public.puente              enable row level security;
create policy "el profesor ve su puente" on public.puente
  for select to authenticated using (profesor = (select privado.profesor_actual()));


-- ============ Las llaves ============

-- Solo desde el panel de Supabase. Crear otra para lo mismo anula la anterior.
create function privado.crear_llave(p_para text, p_profesor uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_llave text := p_para || '_' || encode(extensions.gen_random_bytes(32), 'hex');
begin
  insert into privado.llaves (huella, para, profesor) values (extensions.digest(v_llave, 'sha256'), p_para, p_profesor)
    on conflict (para, profesor) do update set huella = excluded.huella, creada_en = now();
  return v_llave;
end $$;

-- De qué profesor es la llave con la que se llama. Si no vale para eso, no se sigue.
create function privado.exigir_llave(variadic p_para text[]) returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare v_profesor uuid;
begin
  select profesor into v_profesor from privado.llaves
    where huella = extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-llave', ''), 'sha256')
      and para = any (p_para);
  if v_profesor is null then
    raise sqlstate 'PT403' using message = 'La llave no vale para esto.', detail = 'llave_mal';
  end if;
  return v_profesor;
end $$;


-- ============ Las fichas ============

-- Fichas repartidas y terminadas que aún no están en la hoja, lleguen o no al mínimo. Los ejercicios
-- sueltos y la práctica libre no pasan. «sin_correo» cuenta las de quien ya no está en la lista de
-- personas: esas no se pueden escribir, y se avisa durante 30 días.
create function public.puente_pendientes(p_limite integer default 100) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with yo as materialized (
    select privado.exigir_llave('puente') as profesor
  ), faltan as (
    select p.*, x.correo, x.nombre
    from public.pasadas p left join privado.personas x on x.codigo = p.codigo
    where p.aplicacion = 'armonizar' and p.tipo = 'ficha' and p.repartida and p.terminada_en is not null
      and p.codigo in (select m.codigo from public.matriculas m join public.grupos g on g.id = m.grupo_id where g.profesor = (select profesor from yo))
      and not exists (select from privado.pasadas_en_la_hoja h where h.pasada_id = p.id and h.profesor = (select profesor from yo))
  ), tanda as (
    select * from faltan where correo is not null order by terminada_en, id limit least(greatest(p_limite, 1), 500)
  )
  select jsonb_build_object(
    'fichas', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'correo', correo, 'nombre', nombre, 'lecciones', lecciones, 'valores', valores,
        'terminada_en', least(terminada_en, now()),      -- un aparato con el reloj adelantado no escribe en el futuro
        'soluciones', (select count(distinct r.ejercicio) from public.registros r where r.pasada_id = tanda.id and r.tipo = 'solucion')
      ) order by terminada_en, id), '[]') from tanda),
    'quedan', (select count(*) from faltan where correo is not null) - (select count(*) from tanda),
    'sin_correo', (select count(*) from faltan where correo is null and recibida_en > now() - interval '30 days'))
  from yo
$$;

create function public.puente_marcar(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo uuid := privado.exigir_llave('puente');
  v_n  integer;
begin
  insert into privado.pasadas_en_la_hoja (pasada_id, profesor)
    select p.id, v_yo from public.pasadas p
    where p.id = any (p_ids) and p.terminada_en is not null
      and p.codigo in (select m.codigo from public.matriculas m join public.grupos g on g.id = m.grupo_id where g.profesor = v_yo)
    on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;


-- ============ Los listones y los avisos ============

-- El final de cada pasada. Con p_listones, la tabla se sustituye entera; con null (no se ha podido leer
-- la pestaña), se queda la copia anterior. leccion null: el general.
create function public.puente_anotar(p_listones jsonb, p_avisos jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_llave('puente');
begin
  if p_listones is not null then
    delete from public.listones where profesor = v_yo;
    insert into public.listones (profesor, asignatura, aplicacion, modo, leccion, minimo)
      select v_yo, asignatura, 'armonizar', modo, leccion, minimo
      from jsonb_to_recordset(p_listones) as x (asignatura text, modo text, leccion text, minimo numeric);
  end if;
  insert into public.puente (profesor, ultima_vez, listones_copiados_en, avisos)
    values (v_yo, now(), case when p_listones is not null then now() end, coalesce(p_avisos, '[]'))
    on conflict (profesor) do update set ultima_vez = excluded.ultima_vez, avisos = excluded.avisos,
      listones_copiados_en = coalesce(excluded.listones_copiados_en, public.puente.listones_copiados_en);
end $$;


-- «A-5: 0» en «Listón por tema» deja ese tema sin mínimo aunque haya uno general. Se guarda como 0, y a quien
-- pregunta se le contesta que no hay.
alter table public.listones drop constraint listones_minimo_check, add constraint listones_minimo_check check (minimo between 0 and 10);
create or replace function public.mi_liston(p_aplicacion text, p_modo text, p_leccion text) returns numeric
language sql stable security definer set search_path = ''
as $$
  with suyos as (
    select (select nullif(l.minimo, 0) from public.listones l
            where l.profesor = g.profesor and l.asignatura = g.asignatura
              and l.aplicacion = p_aplicacion and l.modo = p_modo
              and (l.leccion = p_leccion or l.leccion is null)
            order by l.leccion nulls last limit 1) as minimo
    from public.matriculas m
    join public.grupos g on g.id = m.grupo_id
    join privado.profesores f on f.codigo = g.profesor
    join privado.centros c on c.id = f.centro_id
    where m.codigo = privado.alumno_actual() and m.activa and g.curso = c.curso_vigente
  )
  select min(minimo) from suyos having min(minimo) = max(minimo) and count(*) = count(minimo)
$$;


-- ============ La noche: copia de seguridad y correo de resumen ============

-- Una tabla, por trozos. «sigue» es lo que hay que pasar en p_tras para el trozo siguiente; null, no hay más.
-- La llave de lectura, para diagnosticar averías, no alcanza a las tablas que dicen quién es quién.
create function public.leer_tabla(p_tabla text, p_tras uuid default null, p_limite integer default 3000) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_abiertas constant text[] := array['grupos', 'matriculas', 'pasadas', 'registros', 'errores', 'listones'];
  v_cerradas constant text[] := array['centros', 'codigos', 'personas', 'profesores', 'pasadas_en_la_hoja'];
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
      case when p_tabla = any (v_abiertas) then 'public' else 'privado' end, p_tabla) into v_filas;
  else
    raise sqlstate 'PT404' using message = 'Esa tabla no se puede pedir.', detail = 'tabla_desconocida';
  end if;
  return jsonb_build_object('filas', v_filas, 'sigue', v_sigue);
end $$;

create function public.puente_entradas_nuevas() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with yo as materialized (select privado.exigir_llave('puente') as profesor)
  select coalesce((select jsonb_agg(jsonb_build_object('correo', correo, 'fecha', fecha) order by fecha)
                   from privado.entradas_rechazadas where avisada_en is null and fecha > now() - interval '30 days'), '[]') from yo
$$;

create function public.puente_entradas_avisadas(p_correos text[]) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform privado.exigir_llave('puente');
  update privado.entradas_rechazadas set avisada_en = now() where correo = any (p_correos);
end $$;


-- ============ Permisos: primero se quita todo, luego se da lo justo ============

revoke all on privado.llaves, privado.pasadas_en_la_hoja, public.puente from public, anon, authenticated;
revoke all on function privado.crear_llave(text, uuid), privado.exigir_llave(text[]),
  public.puente_pendientes(integer), public.puente_marcar(uuid[]), public.puente_anotar(jsonb, jsonb),
  public.leer_tabla(text, uuid, integer), public.puente_entradas_nuevas(), public.puente_entradas_avisadas(text[])
from public, anon, authenticated;
grant select on public.puente to authenticated;
-- Llamarlas puede cualquiera; sin una llave válida, contestan que no y nada más.
grant execute on function
  public.puente_pendientes(integer), public.puente_marcar(uuid[]), public.puente_anotar(jsonb, jsonb),
  public.leer_tabla(text, uuid, integer), public.puente_entradas_nuevas(), public.puente_entradas_avisadas(text[])
to anon;

commit;
