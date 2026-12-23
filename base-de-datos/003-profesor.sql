-- Lo que necesita la vista de profesor. Se ejecuta una vez, después de 001 y 002.
--
-- Dos clases de órdenes:
--   * Los resúmenes NO tienen permisos propios (security invoker): quien los pide solo ve las filas
--     que ya podía ver. Contestan con un solo bloque de datos para que no los corte el tope de filas.
--   * Las que cambian la lista del curso sí los tienen, y por eso lo primero que hacen es comprobar
--     que llama el profesor, y solo tocan a sus alumnos.

begin;

-- Curso hasta el que se conserva a quien ya no está en la lista. Al cargar otro, se vuelve a preguntar.
alter table privado.personas add column conservado_para text check (conservado_para ~ '^\d{4}-\d{2}$');

create index on public.registros (recibido_en);


-- ============ Resúmenes ============

create function public.mi_curso() returns text
language sql stable security definer set search_path = ''
as $$
  select c.curso_vigente from privado.profesores f join privado.centros c on c.id = f.centro_id
  where f.codigo = (select privado.profesor_actual())
$$;

-- Cada anotación lleva el tiempo acumulado de su ficha. Lo trabajado entre una y la siguiente es la
-- resta, y se apunta al día y la hora (de Madrid) de la segunda.
create function public.practica(p_codigo uuid default null, p_desde date default null) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with tramos as (
    select codigo, ocurrido_en at time zone 'Europe/Madrid' as cuando,
           segundos - coalesce(max(segundos) over (partition by pasada_id order by ocurrido_en, segundos, id
                                                   rows between unbounded preceding and 1 preceding), 0) as segundos
    from public.registros
    where (p_codigo is null or codigo = p_codigo)
      and (p_desde is null or ocurrido_en >= p_desde - 2)   -- dos días de margen para la primera resta
  ), horas as (
    select codigo, cuando::date as dia, extract(hour from cuando)::int as hora, sum(segundos) as segundos
    from tramos
    where segundos > 0 and (p_desde is null or cuando >= p_desde)
    group by 1, 2, 3
  )
  select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'dia', dia, 'hora', hora, 'segundos', segundos)
                            order by dia, hora), '[]') from horas
$$;

-- En cuántos ejercicios se oye algo, qué, con qué instrumento, y qué ayudas se abren.
-- «de_entrada»: suena el instrumento que venía puesto, porque el alumno no ha elegido ninguno.
create function public.uso_de_la_escucha(p_desde date default null) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with todo as (
    select pasada_id, ejercicio, codigo, tipo, datos, ocurrido_en
    from public.registros
    where ejercicio is not null and tipo in ('foto', 'escucha', 'ayuda', 'ejercicio', 'control')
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

-- Las fichas y ejercicios sueltos de un alumno, también los que no terminó.
create function public.pasadas_de(p_codigo uuid) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'aplicacion', p.aplicacion, 'tipo', p.tipo, 'repartida', p.repartida, 'modo', p.modo, 'titulo', p.titulo,
      'lecciones', p.lecciones, 'fragmentos', p.fragmentos, 'empezada_en', p.empezada_en, 'terminada_en', p.terminada_en,
      'nota', p.valores ->> 'NOTA', 'nota_final', p.valores ->> 'NOTAFIN',
      'hechos', r.hechos, 'segundos', r.segundos, 'recargas', r.recargas, 'soluciones', r.soluciones) order by p.empezada_en desc), '[]')
  from public.pasadas p
  cross join lateral (
    select count(distinct ejercicio) filter (where tipo = 'foto') as hechos, coalesce(max(segundos), 0) as segundos,
           count(*) filter (where tipo = 'reanudacion') as recargas,
           count(distinct ejercicio) filter (where tipo = 'solucion') as soluciones
    from public.registros where pasada_id = p.id
  ) r
  where p.codigo = p_codigo
$$;

-- Por alumno: cuándo practicó por última vez y qué ha hecho en los últimos siete días.
create function public.resumen_de_alumnos() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with ultimas as (
    select codigo, max(ocurrido_en) as ultima from public.registros group by 1
  ), fichas as (
    select codigo, count(*) as total, count(*) filter (where terminada_en > now() - interval '7 days') as semana
    from public.pasadas where tipo = 'ficha' and terminada_en is not null group by 1
  ), tiempo as (
    select (x ->> 'codigo')::uuid as codigo, sum((x ->> 'segundos')::int) as segundos
    from jsonb_array_elements(public.practica(null, (now() at time zone 'Europe/Madrid')::date - 6)) x group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'ultima', ultima, 'segundos_semana', coalesce(segundos, 0),
                            'fichas', coalesce(total, 0), 'fichas_semana', coalesce(semana, 0))), '[]')
  from ultimas left join fichas using (codigo) left join tiempo using (codigo)
$$;

-- Con algo guardado en los últimos diez minutos. Lo que llega tarde, tras estar sin conexión, no cuenta.
create function public.practicando_ahora() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(u) order by u.ultimo desc), '[]') from (
    select distinct on (r.codigo) r.codigo, r.ocurrido_en as ultimo, r.ejercicio, cardinality(p.fragmentos) as de,
           p.id as pasada_id, p.modo, p.titulo
    from public.registros r join public.pasadas p on p.id = r.pasada_id
    where r.recibido_en > now() - interval '10 minutes' and r.ocurrido_en > now() - interval '10 minutes'
    order by r.codigo, r.ocurrido_en desc
  ) u
$$;


-- ============ La lista del curso ============

create function privado.exigir_profesor() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare v_yo uuid := privado.profesor_actual();
begin
  if v_yo is null then
    raise sqlstate 'PT403' using message = 'Solo el profesor puede hacer esto.', detail = 'no_es_profesor';
  end if;
  return v_yo;
end $$;

-- A quién puede borrar: a un alumno suyo que no sea profesor ni esté ahora en la lista de otro.
create function privado.puede_borrar(p_codigo uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_codigo in (select privado.mis_alumnos())
    and not exists (select from privado.profesores where codigo = p_codigo)
    and not exists (select from public.matriculas m join public.grupos g on g.id = m.grupo_id
                    where m.codigo = p_codigo and m.activa and g.profesor <> privado.profesor_actual())
$$;

-- Carga la lista de un curso. Con p_confirmar = false no cambia nada: dice qué pasaría.
--   p_filas       [{ nombre, correo, grupo, asignatura }]
--   p_decisiones  [{ codigo, que: 'borrar' | 'conservar' | 'cambiar_correo', correo }], una por cada
--                 alumno que ya no está. Si falta o sobra alguna, no se hace nada: nadie se borra sin verlo.
create function public.cargar_lista(p_curso text, p_filas jsonb, p_decisiones jsonb default '[]', p_confirmar boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo      uuid := privado.exigir_profesor();
  v_vigente text;
  v_filas   jsonb;
  v_faltan  uuid[];
  v_dice    jsonb;
  f         record;
  v_codigo  uuid;
begin
  perform from privado.profesores where codigo = v_yo for update;   -- dos cargas a la vez, de una en una
  v_vigente := public.mi_curso();
  if p_curso is null or p_curso not in (v_vigente, (left(v_vigente, 4)::int + 1) || '-' || lpad(((left(v_vigente, 4)::int + 2) % 100)::text, 2, '0')) then
    raise sqlstate 'PT422' using message = 'El curso ha de ser el de ahora o el siguiente.', detail = 'curso_mal';
  end if;

  select jsonb_agg(distinct jsonb_build_object('nombre', btrim(nombre), 'correo', lower(btrim(correo)),
                                               'grupo', btrim(grupo), 'asignatura', btrim(asignatura)))
    into v_filas from jsonb_to_recordset(p_filas) as x (nombre text, correo text, grupo text, asignatura text);
  if v_filas is null or jsonb_array_length(v_filas) > 500 or exists (
       select from jsonb_to_recordset(v_filas) as x (nombre text, correo text, grupo text, asignatura text)
       where coalesce(nombre, '') = '' or coalesce(grupo, '') = '' or coalesce(asignatura, '') = ''
          or correo is null or correo !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')
     or exists (select from jsonb_to_recordset(v_filas) as x (nombre text, correo text) group by correo having count(distinct nombre) > 1) then
    raise sqlstate 'PT422' using message = 'La lista tiene alguna fila incompleta, o un correo con dos nombres.', detail = 'lista_mal';
  end if;

  select coalesce(array_agg(p.codigo), '{}') into v_faltan from privado.personas p
    where privado.puede_borrar(p.codigo) and p.conservado_para is distinct from p_curso
      and p.correo not in (select x ->> 'correo' from jsonb_array_elements(v_filas) x);

  if not p_confirmar then
    with lista as (
      select x.correo, min(x.nombre) as nombre, array_agg(x.asignatura || ' · ' || x.grupo order by x.asignatura || ' · ' || x.grupo) as grupos,
             count(distinct x.asignatura) as asignaturas
      from jsonb_to_recordset(v_filas) as x (nombre text, correo text, grupo text, asignatura text) group by 1
    ), comparada as (
      select l.*, p.codigo, (
          select coalesce(array_agg(g.asignatura || ' · ' || g.nombre order by g.asignatura || ' · ' || g.nombre), '{}') from public.matriculas m join public.grupos g on g.id = m.grupo_id
          where m.codigo = p.codigo and m.activa and g.profesor = v_yo and g.curso = p_curso) as antes
      from lista l left join privado.personas p using (correo)
    )
    select jsonb_build_object(
      'nuevos',  coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'correo', correo, 'grupos', grupos) order by nombre) filter (where codigo is null), '[]'),
      'cambian', coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'antes', antes, 'grupos', grupos) order by nombre)
                          filter (where codigo is not null and antes <> grupos), '[]'),
      'siguen',  count(*) filter (where codigo is not null and antes = grupos),
      'dos_asignaturas', coalesce(jsonb_agg(nombre order by nombre) filter (where asignaturas > 1), '[]'),
      'curso_nuevo', p_curso <> v_vigente,
      'faltan', (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'nombre', nombre, 'correo', correo) order by nombre), '[]')
                 from privado.personas where codigo = any (v_faltan)))
      into v_dice from comparada;
    return v_dice;
  end if;

  if (select coalesce(array_agg((x ->> 'codigo')::uuid order by (x ->> 'codigo')::uuid), '{}') from jsonb_array_elements(p_decisiones) x)
     is distinct from (select coalesce(array_agg(c order by c), '{}') from unnest(v_faltan) c) then
    raise sqlstate 'PT409' using message = 'La lista ha cambiado desde que la revisaste. Revísala otra vez.', detail = 'revisar_otra_vez';
  end if;

  for f in select * from jsonb_to_recordset(p_decisiones) as x (codigo uuid, que text, correo text) loop
    if f.que = 'borrar' then
      delete from privado.personas where codigo = f.codigo;
    elsif f.que = 'conservar' then
      update privado.personas set conservado_para = p_curso where codigo = f.codigo;
    elsif f.que = 'cambiar_correo' and lower(btrim(f.correo)) in (select x ->> 'correo' from jsonb_array_elements(v_filas) x)
          and not exists (select from privado.personas where correo = lower(btrim(f.correo))) then
      update privado.personas set correo = lower(btrim(f.correo)) where codigo = f.codigo;
    else
      raise sqlstate 'PT422' using message = 'Hay una decisión que no se entiende.', detail = 'decision_mal';
    end if;
  end loop;

  for f in select distinct x.correo, x.nombre from jsonb_to_recordset(v_filas) as x (correo text, nombre text) loop
    select codigo into v_codigo from privado.personas where correo = f.correo;
    if v_codigo is null then
      insert into privado.codigos default values returning codigo into v_codigo;
      insert into privado.personas (codigo, correo, nombre) values (v_codigo, f.correo, f.nombre);
    else
      -- El nombre lo pone la lista, salvo a un profesor o a quien solo conoce otro profesor.
      update privado.personas set nombre = f.nombre, conservado_para = null
        where codigo = v_codigo and privado.puede_borrar(v_codigo);
    end if;
  end loop;

  insert into public.grupos (profesor, curso, asignatura, nombre)
    select distinct v_yo, p_curso, x.asignatura, x.grupo from jsonb_to_recordset(v_filas) as x (asignatura text, grupo text)
    on conflict do nothing;

  -- Quien ya no figura en un grupo deja de estar activo en él. El propio profesor se queda en el suyo.
  update public.matriculas m set activa = false
    from public.grupos g
    where g.id = m.grupo_id and g.profesor = v_yo and g.curso = p_curso and m.activa
      and not exists (select from privado.profesores where codigo = m.codigo)
      and not exists (select from jsonb_to_recordset(v_filas) as x (correo text, asignatura text, grupo text)
                      join privado.personas p on p.correo = x.correo
                      where p.codigo = m.codigo and x.asignatura = g.asignatura and x.grupo = g.nombre);
  insert into public.matriculas (codigo, grupo_id)
    select distinct p.codigo, g.id
    from jsonb_to_recordset(v_filas) as x (correo text, asignatura text, grupo text)
    join privado.personas p on p.correo = x.correo
    join public.grupos g on g.profesor = v_yo and g.curso = p_curso and g.asignatura = x.asignatura and g.nombre = x.grupo
    on conflict (codigo, grupo_id) do update set activa = true;

  delete from privado.entradas_rechazadas where correo in (select x ->> 'correo' from jsonb_array_elements(v_filas) x);
  update privado.centros c set curso_vigente = p_curso from privado.profesores p where p.codigo = v_yo and c.id = p.centro_id;
  return jsonb_build_object('hecho', true);
end $$;

-- Borra nombre, correo y cuenta. Su actividad queda, con el código.
create function public.borrar_alumno(p_codigo uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform privado.exigir_profesor();
  if not coalesce(privado.puede_borrar(p_codigo), false) then
    raise sqlstate 'PT404' using message = 'Esa persona no es alumno tuyo, o no se puede borrar.', detail = 'no_se_puede_borrar';
  end if;
  update public.matriculas set activa = false where codigo = p_codigo;
  delete from privado.personas where codigo = p_codigo;
end $$;

-- Quien intentó entrar sin estar en la lista: se da de alta en un grupo de este curso, o se descarta.
create function public.dar_de_alta(p_correo text, p_nombre text, p_grupo_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo     uuid := privado.exigir_profesor();
  v_codigo uuid;
begin
  if not exists (select from privado.entradas_rechazadas where correo = p_correo)
     or not exists (select from public.grupos where id = p_grupo_id and profesor = v_yo and curso = public.mi_curso())
     or coalesce(btrim(p_nombre), '') = '' then
    raise sqlstate 'PT422' using message = 'Falta el nombre o el grupo, o ese correo ya no está pendiente.', detail = 'alta_mal';
  end if;
  select codigo into v_codigo from privado.personas where correo = p_correo;
  if v_codigo is null then
    insert into privado.codigos default values returning codigo into v_codigo;
    insert into privado.personas (codigo, correo, nombre) values (v_codigo, p_correo, btrim(p_nombre));
  end if;
  update privado.personas set conservado_para = null where codigo = v_codigo;
  insert into public.matriculas (codigo, grupo_id) values (v_codigo, p_grupo_id)
    on conflict (codigo, grupo_id) do update set activa = true;
  delete from privado.entradas_rechazadas where correo = p_correo;
end $$;

create function public.descartar_entrada(p_correo text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform privado.exigir_profesor();
  delete from privado.entradas_rechazadas where correo = p_correo;
end $$;


-- ============ Permisos: primero se quita todo, luego se da lo justo ============

revoke all on function privado.exigir_profesor(), privado.puede_borrar(uuid),
  public.mi_curso(), public.practica(uuid, date), public.uso_de_la_escucha(date), public.pasadas_de(uuid),
  public.resumen_de_alumnos(), public.practicando_ahora(), public.cargar_lista(text, jsonb, jsonb, boolean),
  public.borrar_alumno(uuid), public.dar_de_alta(text, text, bigint), public.descartar_entrada(text)
from public, anon, authenticated;
grant execute on function
  public.mi_curso(), public.practica(uuid, date), public.uso_de_la_escucha(date), public.pasadas_de(uuid),
  public.resumen_de_alumnos(), public.practicando_ahora(), public.cargar_lista(text, jsonb, jsonb, boolean),
  public.borrar_alumno(uuid), public.dar_de_alta(text, text, bigint), public.descartar_entrada(text)
to authenticated;

commit;
