-- Personas inventadas para las comprobaciones. SOLO para el proyecto de pruebas.
-- __CLAVE__ se sustituye al usarlo: la contraseña de estas cuentas no va en el repositorio.

begin;

insert into privado.centros (nombre, curso_vigente, dominios) values ('Centro inventado', '2026-27', '{example.com}');

create temporary table inventadas (alias text primary key, nombre text, codigo uuid default gen_random_uuid()) on commit drop;
insert into inventadas (alias, nombre) values
  ('profesora',  'Profesora Inventada'),   -- también alumna de su grupo «Pruebas»
  ('profesor2',  'Otro Profesor Inventado'),
  ('ana',        'Ana Inventada'),
  ('blas',       'Blas Inventado'),
  ('cloe',       'Cloe Inventada'),        -- 2.º curso
  ('dario',      'Darío Inventado'),       -- alumno del otro profesor
  ('elsa',       'Elsa Inventada'),        -- dejó el grupo a mitad de curso
  ('fidel',      'Fidel Inventado');       -- solo estuvo el curso pasado

insert into privado.codigos (codigo) select codigo from inventadas;
insert into privado.personas (codigo, correo, nombre, de_prueba)
  select codigo, alias || '@example.com', nombre, true from inventadas;
insert into privado.profesores
  select i.codigo, c.id from inventadas i, privado.centros c
  where i.alias in ('profesora', 'profesor2') and c.nombre = 'Centro inventado';

insert into public.grupos (profesor, curso, asignatura, nombre)
  select i.codigo, g.curso, g.asignatura, g.nombre
  from (values ('profesora', '2026-27', 'A3', 'A3-1'), ('profesora', '2026-27', 'A4', 'A4-1'),
               ('profesora', '2026-27', 'A3', 'Pruebas'), ('profesora', '2025-26', 'A3', 'A3-1'),
               ('profesor2', '2026-27', 'A3', 'A3-1')) as g (alias, curso, asignatura, nombre)
  join inventadas i using (alias);

insert into public.matriculas (codigo, grupo_id, activa)
  select a.codigo, g.id, m.activa
  from (values ('ana', 'profesora', '2026-27', 'A3-1', true), ('blas', 'profesora', '2026-27', 'A3-1', true),
               ('cloe', 'profesora', '2026-27', 'A4-1', true), ('profesora', 'profesora', '2026-27', 'Pruebas', true),
               ('dario', 'profesor2', '2026-27', 'A3-1', true), ('elsa', 'profesora', '2026-27', 'A3-1', false),
               ('fidel', 'profesora', '2025-26', 'A3-1', true)) as m (alias, profesor, curso, grupo, activa)
  join inventadas a on a.alias = m.alias
  join inventadas p on p.alias = m.profesor
  join public.grupos g on g.profesor = p.codigo and g.curso = m.curso and g.nombre = m.grupo;

-- A3: 6 hasta el tema 6 y 9 desde el 7. A4: 9 en todos.
insert into public.listones (profesor, asignatura, aplicacion, modo, leccion, minimo)
  select i.codigo, l.asignatura, 'armonizar', 'Análisis', l.leccion, l.minimo
  from inventadas i, (values ('A3', null, 6), ('A3', 'A-7', 9), ('A4', null, 9)) as l (asignatura, leccion, minimo)
  where i.alias = 'profesora';

-- Una pasada ajena ya guardada en cada alumno que las comprobaciones intentarán alcanzar.
insert into public.pasadas (id, codigo, aplicacion, version_aplicacion, tipo, repartida, modo, titulo, lecciones, fragmentos, empezada_en)
  select gen_random_uuid(), codigo, 'armonizar', 'inventada', 'ficha', true, 'Análisis', 'Tema 5 · inventada', '{A-5}', '{A-5-01}', now()
  from inventadas where alias in ('blas', 'dario', 'elsa', 'fidel');

-- Las cuentas con las que entrar: las de arriba y una visitante que no está en ninguna lista.
with cuentas as (
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at, last_sign_in_at,
                          confirmation_token, recovery_token, email_change, email_change_token_new)
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
         alias || '@example.com', extensions.crypt('__CLAVE__', extensions.gen_salt('bf')), now(),
         '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), now(), '', '', '', ''
  from (select alias from inventadas union all select 'visitante') todas
  returning id, email
)
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), 'email', now(), now(), now()
  from cuentas;

commit;
