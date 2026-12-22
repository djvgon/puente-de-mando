-- El registro: tablas y permisos.
--
-- Se ejecuta una sola vez en un proyecto de Supabase recién creado. Va todo en una
-- transacción: si algo falla, no queda nada a medias.
--
-- Dos zonas:
--   privado  Personas, centros, formatos. La página no llega nunca hasta aquí.
--   public   Actividad, con código y sin nombres. La página llega, y cada fila tiene dueño.
--
-- La llave pública de la página está a la vista, así que lo que protege los datos es esto:
--   * Nadie sin entrar tiene permiso para nada.
--   * Quien ha entrado solo puede LEER tablas, y solo las filas suyas (o las de sus alumnos).
--   * Para ESCRIBIR no hay permiso sobre ninguna tabla: solo a través de las funciones del
--     final, que averiguan ellas mismas quién llama y no aceptan que se lo digan.

begin;

create extension if not exists pg_jsonschema with schema extensions;
create extension if not exists pg_cron;

create schema privado;


-- ============ Zona privada: quién es quién ============

create table privado.centros (
  id            bigint generated always as identity primary key,
  nombre        text not null unique,
  curso_vigente text not null check (curso_vigente ~ '^\d{4}-\d{2}$')
);

-- El código sobrevive a la persona: al borrar nombre y correo, su actividad sigue teniendo dueño.
create table privado.codigos (
  codigo    uuid primary key default gen_random_uuid(),
  creado_en timestamptz not null default now()
);

create table privado.personas (
  codigo        uuid primary key references privado.codigos,
  correo        text not null unique check (correo = lower(btrim(correo)) and correo like '%_@_%'),
  nombre        text not null check (btrim(nombre) <> ''),
  de_prueba     boolean not null default false,
  estudio_desde date            -- vacío: no participa en ningún estudio
);

create table privado.profesores (
  codigo    uuid primary key references privado.codigos,
  centro_id bigint not null references privado.centros
);

-- Quien entra sin estar en la lista: el correo y la fecha, nada más.
create table privado.entradas_rechazadas (
  correo text primary key,
  fecha  timestamptz not null default now()
);


-- ============ Zona privada: qué puede guardar cada aplicación ============

create table privado.aplicaciones (
  id     text primary key check (id ~ '^[a-z][a-z0-9-]*$'),
  nombre text not null
);

create table privado.modos (
  aplicacion text not null references privado.aplicaciones,
  modo       text not null,
  primary key (aplicacion, modo)
);

-- El formato declarado de cada bloque de datos propio de una aplicación (JSON Schema).
-- Cambiar un formato es añadir una versión, nunca tocar la que ya existe.
create table privado.formatos (
  aplicacion text not null references privado.aplicaciones,
  tipo       text not null check (tipo ~ '^[a-z][a-z_]*$'),
  version    integer not null check (version > 0),
  esquema    json not null,
  primary key (aplicacion, tipo, version)
);


-- ============ Zona pública: la matrícula y la actividad, sin nombres ============

create table public.grupos (
  id         bigint generated always as identity primary key,
  profesor   uuid not null references privado.profesores,
  curso      text not null check (curso ~ '^\d{4}-\d{2}$'),
  asignatura text not null,
  nombre     text not null,
  unique (profesor, curso, asignatura, nombre)
);

create table public.matriculas (
  codigo   uuid not null references privado.codigos,
  grupo_id bigint not null references public.grupos,
  activa   boolean not null default true,   -- no: dejó la lista, pero su historial se conserva
  primary key (codigo, grupo_id)
);
create index on public.matriculas (grupo_id);

create function privado.sin_correos(texto text) returns boolean
language sql immutable set search_path = ''
as $$ select coalesce(texto !~* '[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]', true) $$;

create table public.pasadas (
  id                 uuid primary key,       -- lo inventa el aparato: repetir un envío no duplica
  codigo             uuid not null references privado.codigos,
  aplicacion         text not null,
  version_aplicacion text not null check (length(version_aplicacion) between 1 and 40),
  tipo               text not null check (tipo in ('ficha', 'ejercicio')),
  repartida          boolean not null,       -- no: práctica libre
  modo               text not null,
  titulo             text not null check (length(titulo) <= 300 and privado.sin_correos(titulo)),
  lecciones          text[] not null,        -- como texto completo: A-7, Co-1. Casi siempre, una
  filtro             jsonb check (length(filtro::text) <= 10000 and privado.sin_correos(filtro::text)),
  fragmentos         text[] not null,        -- los que le tocaron, en orden
  empezada_en        timestamptz not null,   -- reloj del aparato
  recibida_en        timestamptz not null default now(),
  terminada_en       timestamptz,
  formato            integer,
  valores            jsonb check (length(valores::text) <= 20000 and privado.sin_correos(valores::text)),
  foreign key (aplicacion, modo) references privado.modos,
  unique (id, codigo, aplicacion),
  check (cardinality(fragmentos) between 1 and 200
         and array_position(fragmentos, null) is null
         and length(array_to_string(fragmentos, '')) <= 10000
         and privado.sin_correos(array_to_string(fragmentos, ' '))),
  check (array_position(lecciones, null) is null
         and array_to_string(lecciones, ' ') ~ '^([A-Z][A-Za-z]{0,3}\d?-\d{1,2}( |$))*$'),
  check (tipo <> 'ficha' or (cardinality(lecciones) >= 1 and btrim(titulo) <> '')),
  check ((terminada_en is null) = (valores is null) and (valores is null) = (formato is null))
);
create index on public.pasadas (codigo, empezada_en);

-- Fotos (cada «Comprobar») y sucesos sueltos: mismas columnas, distinto tipo.
create table public.registros (
  id                 uuid primary key,
  pasada_id          uuid not null,
  codigo             uuid not null,
  aplicacion         text not null,
  version_aplicacion text not null check (length(version_aplicacion) between 1 and 40),
  tipo               text not null check (tipo <> 'pasada'),   -- eso va en la pasada
  ejercicio          integer check (ejercicio >= 1),
  intento            integer check (intento >= 1),
  fragmento          text check (length(fragmento) <= 200),
  segundos           integer not null check (segundos >= 0),   -- tiempo de trabajo acumulado
  aciertos           integer check (aciertos >= 0),
  total              integer check (total >= 1),
  ocurrido_en        timestamptz not null,   -- reloj del aparato
  recibido_en        timestamptz not null default now(),
  formato            integer not null,
  datos              jsonb not null check (length(datos::text) <= 30000 and privado.sin_correos(datos::text)),
  foreign key (pasada_id, codigo, aplicacion) references public.pasadas (id, codigo, aplicacion),
  foreign key (aplicacion, tipo, formato) references privado.formatos,
  check (aciertos <= total),
  check (tipo <> 'foto' or num_nulls(ejercicio, intento, fragmento, aciertos, total) = 0)
);
create unique index un_intento_una_foto on public.registros (pasada_id, ejercicio, intento) where tipo = 'foto';
create index on public.registros (pasada_id);
create index on public.registros (codigo, ocurrido_en);

create table public.errores (
  id                 bigint generated always as identity primary key,
  codigo             uuid not null references privado.codigos,
  aplicacion         text not null references privado.aplicaciones,
  version_aplicacion text not null check (length(version_aplicacion) between 1 and 40),
  que                text not null check (length(que) <= 500 and privado.sin_correos(que)),
  ocurrido_en        timestamptz not null,
  recibido_en        timestamptz not null default now()
);

-- Copia de la pestaña «Ponderación». Se sustituye entera en cada copia.
create table public.listones (
  profesor   uuid not null references privado.profesores,
  asignatura text not null,
  aplicacion text not null,
  modo       text not null,
  leccion    text,                           -- vacío: el general de esa asignatura y modo
  minimo     numeric(4, 2) not null check (minimo > 0 and minimo <= 10),
  copiado_en timestamptz not null default now(),
  foreign key (aplicacion, modo) references privado.modos,
  unique nulls not distinct (profesor, asignatura, aplicacion, modo, leccion)
);


-- ============ Quién llama ============
-- Se mira el correo CONFIRMADO en la lista de cuentas de Supabase, no lo que diga la página.
-- Da igual cómo haya entrado: con Google o de cualquier otra forma que confirme el correo.

create function privado.quien_llama() returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.codigo
  from auth.users u
  join privado.personas p on p.correo = lower(u.email)
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null
$$;

-- Su código, si está en una lista del curso vigente. Si no, nada.
create function privado.alumno_actual() returns uuid
language sql stable security definer set search_path = ''
as $$
  select m.codigo
  from public.matriculas m
  join public.grupos g on g.id = m.grupo_id
  join privado.profesores f on f.codigo = g.profesor
  join privado.centros c on c.id = f.centro_id
  where m.codigo = (select privado.quien_llama()) and m.activa and g.curso = c.curso_vigente
  limit 1
$$;

create function privado.profesor_actual() returns uuid
language sql stable security definer set search_path = ''
as $$ select codigo from privado.profesores where codigo = (select privado.quien_llama()) $$;

-- Todos los que están o han estado en un grupo del profesor que llama.
create function privado.mis_alumnos() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select distinct m.codigo
  from public.matriculas m
  join public.grupos g on g.id = m.grupo_id
  where g.profesor = (select privado.profesor_actual())
$$;


-- ============ Reglas por fila ============

alter table privado.centros             enable row level security;
alter table privado.codigos             enable row level security;
alter table privado.personas            enable row level security;
alter table privado.profesores          enable row level security;
alter table privado.entradas_rechazadas enable row level security;
alter table privado.aplicaciones        enable row level security;
alter table privado.modos               enable row level security;
alter table privado.formatos            enable row level security;
alter table public.grupos               enable row level security;
alter table public.matriculas           enable row level security;
alter table public.pasadas              enable row level security;
alter table public.registros            enable row level security;
alter table public.errores              enable row level security;
alter table public.listones             enable row level security;

create policy "el alumno ve lo suyo" on public.pasadas
  for select to authenticated using (codigo = (select privado.alumno_actual()));
create policy "el alumno ve lo suyo" on public.registros
  for select to authenticated using (codigo = (select privado.alumno_actual()));

create policy "el profesor ve lo de sus alumnos" on public.pasadas
  for select to authenticated using (codigo in (select privado.mis_alumnos()));
create policy "el profesor ve lo de sus alumnos" on public.registros
  for select to authenticated using (codigo in (select privado.mis_alumnos()));
create policy "el profesor ve lo de sus alumnos" on public.errores
  for select to authenticated using (codigo in (select privado.mis_alumnos()));
create policy "el profesor ve sus grupos" on public.grupos
  for select to authenticated using (profesor = (select privado.profesor_actual()));
create policy "el profesor ve sus matriculas" on public.matriculas
  for select to authenticated using (
    grupo_id in (select id from public.grupos where profesor = (select privado.profesor_actual())));
create policy "el profesor ve sus listones" on public.listones
  for select to authenticated using (profesor = (select privado.profesor_actual()));


-- ============ Aviso: notas que no cuadran con los intentos guardados ============
-- La nota la calcula el aparato del alumno. Aquí se rehace con sus fotos y se comparan.
-- Solo avisa: no corrige ni descarta nada. Solo lo ve el profesor.

create view public.notas_que_no_cuadran with (security_invoker = true) as
with ejercicios as (
  select pasada_id, ejercicio,
         max(total)                                            as total,
         max(aciertos) filter (where intento = 1)              as primero,
         (array_agg(aciertos order by intento desc))[1]        as ultimo,
         max(intento) - 1                                      as reintentos
  from public.registros
  where tipo = 'foto'
  group by pasada_id, ejercicio
), rehechas as (
  select pasada_id, count(*) as hechos, sum(total) as total, sum(primero) as primero,
         sum(ultimo) as ultimo, sum(reintentos) as reintentos,
         floor(100.0 * sum(primero) / sum(total) + 0.5) / 10 as nota,
         floor(100.0 * sum(ultimo) / sum(total) + 0.5) / 10  as nota_final
  from ejercicios group by pasada_id
)
select p.id as pasada_id, p.codigo, p.titulo, p.terminada_en,
       replace(p.valores ->> 'NOTA', ',', '.')::numeric as nota_enviada,
       r.nota                                           as nota_segun_intentos
from public.pasadas p
left join rehechas r on r.pasada_id = p.id
where p.aplicacion = 'armonizar' and p.terminada_en is not null
  and (select privado.profesor_actual()) is not null
  and (p.modo, p.titulo, r.hechos, r.total, r.primero, r.ultimo, r.reintentos, r.nota, r.nota_final) is distinct from (
        p.valores ->> 'MODO', p.valores ->> 'PRACTICA',
        (p.valores ->> 'HECHOS')::bigint, (p.valores ->> 'TOTAL')::bigint,
        (p.valores ->> 'ACPRI')::bigint, (p.valores ->> 'ACFIN')::bigint,
        (p.valores ->> 'REINT')::bigint,
        replace(p.valores ->> 'NOTA', ',', '.')::numeric,
        replace(p.valores ->> 'NOTAFIN', ',', '.')::numeric);


-- ============ Lo que puede pedir la página ============

-- Lo primero tras iniciar sesión. Si el correo no está en la lista, lo apunta y dice «visitante».
create function public.entrar() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_alumno   boolean := privado.alumno_actual() is not null;
  v_profesor boolean := privado.profesor_actual() is not null;
begin
  if v_alumno or v_profesor then
    return jsonb_build_object('alumno', v_alumno, 'profesor', v_profesor,
      'nombre', (select nombre from privado.personas where codigo = privado.quien_llama()));
  end if;
  insert into privado.entradas_rechazadas (correo)
    select lower(email) from auth.users
    where id = auth.uid() and email_confirmed_at is not null and email <> ''
    on conflict (correo) do update set fecha = now();
  return jsonb_build_object('alumno', false, 'profesor', false, 'nombre', null);
end $$;

create function privado.exigir_alumno() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare v_codigo uuid := privado.alumno_actual();
begin
  if v_codigo is null then
    raise sqlstate 'PT403' using message = 'Esa cuenta no está en la lista de este curso: no se guarda nada.',
      detail = 'no_es_alumno';
  end if;
  return v_codigo;
end $$;

create function privado.exigir_formato(p_aplicacion text, p_tipo text, p_formato integer, p_datos jsonb) returns void
language plpgsql stable security definer set search_path = ''
as $$
declare v_esquema json;
begin
  select esquema into v_esquema from privado.formatos
    where aplicacion = p_aplicacion and tipo = p_tipo and version = p_formato;
  if v_esquema is null then
    raise sqlstate 'PT422' using message = format('Formato desconocido: %s, %s, versión %s. Recarga la aplicación.',
      p_aplicacion, p_tipo, p_formato), detail = 'formato_desconocido';
  end if;
  if p_datos is null or not extensions.jsonb_matches_schema(v_esquema, p_datos) then
    raise sqlstate 'PT422' using message = format('Los datos no cumplen el formato declarado: %s, %s, versión %s.',
      p_aplicacion, p_tipo, p_formato), detail = 'formato_incumplido';
  end if;
end $$;

create function public.abrir_pasada(
  p_id uuid, p_aplicacion text, p_version_aplicacion text, p_tipo text, p_repartida boolean,
  p_modo text, p_titulo text, p_lecciones text[], p_filtro jsonb, p_fragmentos text[],
  p_empezada_en timestamptz
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_codigo uuid := privado.exigir_alumno();
begin
  insert into public.pasadas (id, codigo, aplicacion, version_aplicacion, tipo, repartida, modo,
                              titulo, lecciones, filtro, fragmentos, empezada_en)
    values (p_id, v_codigo, p_aplicacion, p_version_aplicacion, p_tipo, p_repartida, p_modo,
            p_titulo, p_lecciones, p_filtro, p_fragmentos, p_empezada_en)
    on conflict (id) do nothing;
  -- El mismo envío dos veces es normal (se cortó la conexión). El identificador de otro, no.
  if not found and not exists (select from public.pasadas where id = p_id and codigo = v_codigo) then
    raise sqlstate 'PT409' using message = 'Ese identificador ya está usado.', detail = 'identificador_usado';
  end if;
  return p_id;
end $$;

-- Una foto (p_tipo = 'foto') o un suceso suelto.
create function public.guardar_registro(
  p_id uuid, p_pasada_id uuid, p_version_aplicacion text, p_tipo text, p_segundos integer,
  p_ocurrido_en timestamptz, p_formato integer, p_datos jsonb,
  p_ejercicio integer default null, p_intento integer default null, p_fragmento text default null,
  p_aciertos integer default null, p_total integer default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_codigo uuid := privado.exigir_alumno();
  v_pasada public.pasadas;
begin
  select * into v_pasada from public.pasadas where id = p_pasada_id and codigo = v_codigo for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Esa ficha no existe o no es tuya.', detail = 'pasada_desconocida';
  end if;
  if exists (select from public.registros where id = p_id and pasada_id = p_pasada_id) then
    return p_id;    -- ya estaba guardado
  end if;
  if p_ejercicio > cardinality(v_pasada.fragmentos)
     or p_fragmento is distinct from v_pasada.fragmentos[p_ejercicio] and p_fragmento is not null then
    raise sqlstate 'PT422' using message = 'Ese ejercicio no es de esta ficha.', detail = 'ejercicio_ajeno';
  end if;
  if p_tipo = 'foto' and v_pasada.terminada_en is not null then
    raise sqlstate 'PT409' using message = 'Esa ficha ya está terminada.', detail = 'pasada_terminada';
  end if;
  perform privado.exigir_formato(v_pasada.aplicacion, p_tipo, p_formato, p_datos);
  begin
    insert into public.registros (id, pasada_id, codigo, aplicacion, version_aplicacion, tipo, ejercicio,
                                  intento, fragmento, segundos, aciertos, total, ocurrido_en, formato, datos)
      values (p_id, p_pasada_id, v_codigo, v_pasada.aplicacion, p_version_aplicacion, p_tipo, p_ejercicio,
              p_intento, p_fragmento, p_segundos, p_aciertos, p_total, p_ocurrido_en, p_formato, p_datos);
  exception when unique_violation then
    -- El primer intento que llegó se queda: nada lo sustituye.
    raise sqlstate 'PT409' using message = 'Ese intento, o ese identificador, ya está guardado.',
      detail = 'intento_repetido';
  end;
  return p_id;
end $$;

create function public.terminar_pasada(
  p_id uuid, p_terminada_en timestamptz, p_formato integer, p_valores jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_codigo uuid := privado.exigir_alumno();
  v_pasada public.pasadas;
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
  if (select count(distinct ejercicio) from public.registros where pasada_id = p_id and tipo = 'foto')
     < cardinality(v_pasada.fragmentos) then
    raise sqlstate 'PT409' using message = 'Faltan ejercicios por comprobar.', detail = 'faltan_ejercicios';
  end if;
  perform privado.exigir_formato(v_pasada.aplicacion, 'pasada', p_formato, p_valores);
  update public.pasadas set terminada_en = p_terminada_en, formato = p_formato, valores = p_valores where id = p_id;
  return p_id;
end $$;

create function public.apuntar_error(
  p_aplicacion text, p_version_aplicacion text, p_que text, p_ocurrido_en timestamptz
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.errores (codigo, aplicacion, version_aplicacion, que, ocurrido_en)
    values (privado.exigir_alumno(), p_aplicacion, p_version_aplicacion, p_que, p_ocurrido_en)
$$;

-- El listón de quien pregunta. Nada si no hay, o si por estar en dos asignaturas saldrían dos distintos.
create function public.mi_liston(p_aplicacion text, p_modo text, p_leccion text) returns numeric
language sql stable security definer set search_path = ''
as $$
  with suyos as (
    select (select l.minimo from public.listones l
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

-- Los nombres: solo para el profesor, y solo los de sus alumnos.
create function public.nombres_de_mis_alumnos()
returns table (codigo uuid, nombre text, correo text, de_prueba boolean, estudio_desde date)
language sql stable security definer set search_path = ''
as $$
  select p.codigo, p.nombre, p.correo, p.de_prueba, p.estudio_desde
  from privado.personas p where p.codigo in (select privado.mis_alumnos())
$$;

create function public.entradas_rechazadas()
returns table (correo text, fecha timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.correo, r.fecha from privado.entradas_rechazadas r
  where (select privado.profesor_actual()) is not null and r.fecha > now() - interval '30 days'
$$;


-- ============ Lo que se borra solo ============

-- Supabase guarda por su cuenta el correo de quien entra. Al borrar a una persona, también ahí.
create function privado.borrar_su_cuenta() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from auth.users where lower(email) = old.correo;
  return old;
end $$;
create trigger borrar_su_cuenta after delete on privado.personas
  for each row execute function privado.borrar_su_cuenta();

create function privado.limpiar() returns void
language sql security definer set search_path = ''
as $$
  delete from privado.entradas_rechazadas where fecha <= now() - interval '30 days';
  delete from auth.users u
    where coalesce(u.last_sign_in_at, u.created_at) <= now() - interval '30 days'
      and not exists (select from privado.personas p where p.correo = lower(u.email));
$$;
select cron.schedule('limpiar', '17 3 * * *', 'select privado.limpiar()');


-- ============ Permisos: primero se quita todo, luego se da lo justo ============

revoke all on schema privado from public, anon, authenticated;
revoke all on all tables    in schema privado from public, anon, authenticated;
revoke all on all functions in schema privado from public, anon, authenticated;
revoke all on public.grupos, public.matriculas, public.pasadas, public.registros, public.errores,
              public.listones, public.notas_que_no_cuadran from public, anon, authenticated;
revoke all on function
  public.entrar(),
  public.abrir_pasada(uuid, text, text, text, boolean, text, text, text[], jsonb, text[], timestamptz),
  public.guardar_registro(uuid, uuid, text, text, integer, timestamptz, integer, jsonb, integer, integer, text, integer, integer),
  public.terminar_pasada(uuid, timestamptz, integer, jsonb),
  public.apuntar_error(text, text, text, timestamptz),
  public.mi_liston(text, text, text),
  public.nombres_de_mis_alumnos(),
  public.entradas_rechazadas()
from public, anon, authenticated;

-- Las reglas por fila necesitan estas tres. No dan acceso a ninguna tabla de la zona privada.
grant usage on schema privado to authenticated;
grant execute on function privado.alumno_actual(), privado.profesor_actual(), privado.mis_alumnos() to authenticated;

grant select on public.grupos, public.matriculas, public.pasadas, public.registros, public.errores,
                public.listones, public.notas_que_no_cuadran to authenticated;
grant execute on function
  public.entrar(),
  public.abrir_pasada(uuid, text, text, text, boolean, text, text, text[], jsonb, text[], timestamptz),
  public.guardar_registro(uuid, uuid, text, text, integer, timestamptz, integer, jsonb, integer, integer, text, integer, integer),
  public.terminar_pasada(uuid, timestamptz, integer, jsonb),
  public.apuntar_error(text, text, text, timestamptz),
  public.mi_liston(text, text, text),
  public.nombres_de_mis_alumnos(),
  public.entradas_rechazadas()
to authenticated;

commit;
