-- ============ Tu centro, tú como profesor y tu grupo «Pruebas» ============
-- Lo que solo vale para el proyecto real. Tu correo sale de la primera línea del archivo.

do $$
declare
  v_correo text := lower(btrim(current_setting('registro.correo', true)));
  v_yo     uuid := gen_random_uuid();
  v_centro bigint;
  v_grupo  bigint;
begin
  if v_correo is null or v_correo !~ '^[^@[:space:]]+@murciaeduca\.es$' then
    raise exception 'Falta tu correo del centro en la primera línea, entre las comillas. No se ha cambiado nada.';
  end if;
  insert into privado.centros (nombre, curso_vigente, dominios)
    values ('Conservatorio', '2026-27', '{alu.murciaeduca.es,murciaeduca.es}') returning id into v_centro;
  insert into privado.codigos (codigo) values (v_yo);
  insert into privado.personas (codigo, correo, nombre, de_prueba) values (v_yo, v_correo, 'Diego', true);
  insert into privado.profesores (codigo, centro_id) values (v_yo, v_centro);
  insert into public.grupos (profesor, curso, asignatura, nombre) values (v_yo, '2026-27', 'A3', 'Pruebas') returning id into v_grupo;
  insert into public.matriculas (codigo, grupo_id) values (v_yo, v_grupo);
end $$;
