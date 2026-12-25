-- Quién no tiene los cuestionarios de reglas de escritura: los grupos de Análisis, que no escriben (Diego). Se pega después
-- de 007. No borra ni cambia nada guardado, y pegarlo dos veces no hace nada. Solo añade una pregunta que la página hace al entrar.
begin;

-- La asignatura, tal como está en la lista: «Ana5», «Análisis»… Lo mismo mira SIN_REGLAS, en reglas/catalogo.js.
-- Quien está además en otra asignatura sí los tiene. A quien no es alumno (el profesor) tampoco se le quitan.
create or replace function public.tengo_reglas() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(bool_or(g.asignatura !~* U&'^ *an(a|\00E1)'), true)
  from public.matriculas m
  join public.grupos g on g.id = m.grupo_id
  join privado.profesores f on f.codigo = g.profesor
  join privado.centros c on c.id = f.centro_id
  where m.codigo = (select privado.alumno_actual()) and m.activa and g.curso = c.curso_vigente
$$;

revoke all on function public.tengo_reglas() from public, anon, authenticated;
grant execute on function public.tengo_reglas() to authenticated;

commit;
