-- SOLO para el proyecto de pruebas: da de alta como profesor a la única cuenta docente que haya
-- entrado (@murciaeduca.es) y le pone una clase de personas inventadas para ver la página con datos.
-- Su dirección no se escribe aquí: se busca en la lista de cuentas de Supabase.
-- __CLAVE__ se sustituye al usarlo: la contraseña de las cuentas inventadas no va en el repositorio.

begin;

do $$
declare
  v_correo text;
  v_yo     uuid := gen_random_uuid();
  v_grupo  bigint;
  v_codigo uuid;
  p        record;
begin
  begin
    select lower(email) into strict v_correo from auth.users where email ilike '%@murciaeduca.es' and email_confirmed_at is not null;
  exception
    when no_data_found then raise exception 'Todavía no ha entrado ninguna cuenta @murciaeduca.es. No se ha cambiado nada.';
    when too_many_rows then raise exception 'Hay más de una cuenta @murciaeduca.es. No se ha cambiado nada: avísame.';
  end;
  insert into privado.codigos (codigo) values (v_yo);
  insert into privado.personas (codigo, correo, nombre, de_prueba) values (v_yo, v_correo, 'Diego', true);
  insert into privado.profesores select v_yo, id from privado.centros where nombre = 'Centro inventado';
  insert into public.grupos (profesor, curso, asignatura, nombre) values (v_yo, '2026-27', 'A3', 'Pruebas') returning id into v_grupo;
  insert into public.matriculas values (v_yo, v_grupo);

  for p in select * from (values
      ('alba', 'Alba', 'A3', 'A3-1'), ('bruno', 'Bruno', 'A3', 'A3-1'), ('celia', 'Celia', 'A3', 'A3-1'),
      ('david', 'David', 'A3', 'A3-1'), ('emma', 'Emma', 'A3', 'A3-1'), ('felix', 'Félix', 'A3', 'A3-1'),
      ('gala', 'Gala', 'A3', 'A3-2'), ('hector', 'Héctor', 'A3', 'A3-2'), ('ines', 'Inés', 'A3', 'A3-2'), ('jaime', 'Jaime', 'A3', 'A3-2'),
      ('karen', 'Karen', 'A4', 'A4-1'), ('lucas', 'Lucas', 'A4', 'A4-1'), ('marta', 'Marta', 'A4', 'A4-1'), ('nestor', 'Néstor', 'A4', 'A4-1'),
      ('olga', 'Olga', 'A4', 'A4-1'), ('pablo', 'Pablo', 'A4', 'A4-1'), ('rita', 'Rita', 'A4', 'A4-1'), ('saul', 'Saúl', 'A4', 'A4-1')
    ) as x (alias, nombre, asignatura, grupo) loop
    insert into privado.codigos default values returning codigo into v_codigo;
    insert into privado.personas (codigo, correo, nombre, de_prueba)
      values (v_codigo, 'clase.' || p.alias || '@example.com', p.nombre || ' de Mentira', true);
    insert into public.grupos (profesor, curso, asignatura, nombre) values (v_yo, '2026-27', p.asignatura, p.grupo) on conflict do nothing;
    insert into public.matriculas select v_codigo, id from public.grupos
      where profesor = v_yo and asignatura = p.asignatura and nombre = p.grupo;
  end loop;

  -- A3: 6 hasta el tema 6 y 9 desde el 7. A4: 9.
  insert into public.listones (profesor, asignatura, aplicacion, modo, leccion, minimo)
    select v_yo, 'A3', 'armonizar', m, l, case when l is null then 6 else 9 end
    from unnest(array['Análisis', 'Armonización de bajo', 'Armonización de soprano']) m,
         unnest(array[null, 'A-7', 'A-8', 'A-9', 'A-10']) l
    union all select v_yo, 'A4', 'armonizar', m, null, 9 from unnest(array['Análisis', 'Armonización de bajo']) m;

  insert into privado.entradas_rechazadas values ('clase.nuria@example.com', now() - interval '1 day');
end $$;

with cuentas as (
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at, last_sign_in_at,
                          confirmation_token, recovery_token, email_change, email_change_token_new)
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
         correo, extensions.crypt('__CLAVE__', extensions.gen_salt('bf')), now(),
         '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), now(), '', '', '', ''
  from privado.personas where correo like 'clase.%@example.com'
  returning id, email
)
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), 'email', now(), now(), now()
  from cuentas;

commit;

select 'LISTO' as resultado, (select count(*) from privado.profesores) as profesores,
       (select count(*) from privado.personas where correo like 'clase.%') as alumnado_inventado;
