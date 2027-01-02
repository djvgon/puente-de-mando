-- El camino de los alumnos: en qué grupos está abierto, en qué tema empieza y por cuál va la clase. Lo pone el profesor en su vista.
-- Un grupo sin fila no tiene camino, y sus alumnos siguen entrando en los cuestionarios de siempre: pegarlo no cambia nada a nadie.
-- Se pega después de 018. No borra ni cambia nada guardado, y pegarlo dos veces no hace nada.
begin;

create table if not exists public.caminos (
  grupo_id  bigint primary key references public.grupos on delete cascade,
  empieza   integer not null check (empieza between 1 and 99),
  va        integer not null check (va between 1 and 99),
  puesto_en timestamptz not null default now(),
  check (empieza <= va)
);
alter table public.caminos enable row level security;
revoke all on public.caminos from public, anon, authenticated;
grant select on public.caminos to authenticated;
drop policy if exists "el profesor ve los caminos de sus grupos" on public.caminos;
create policy "el profesor ve los caminos de sus grupos" on public.caminos
  for select to authenticated using (grupo_id in (select id from public.grupos where profesor = (select privado.profesor_actual())));

-- Lo abre, lo mueve o, sin temas, lo cierra. Solo en un grupo suyo de este curso.
create or replace function public.poner_camino(p_grupo_id bigint, p_empieza integer default null, p_va integer default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_profesor();
begin
  if not exists (select from public.grupos where id = p_grupo_id and profesor = v_yo and curso = public.mi_curso()) then
    raise sqlstate 'PT403' using message = 'Ese grupo no es tuyo o no es de este curso.', detail = 'grupo_ajeno';
  end if;
  if p_va is null then
    delete from public.caminos where grupo_id = p_grupo_id;
  else
    insert into public.caminos (grupo_id, empieza, va) values (p_grupo_id, coalesce(p_empieza, p_va), p_va)
      on conflict (grupo_id) do update set empieza = excluded.empieza, va = excluded.va, puesto_en = now();
  end if;
end $$;

-- El del alumno que pregunta: { empieza, va }, o nada si su grupo no lo tiene abierto. Si está en dos grupos, el que va más adelante.
create or replace function public.mi_camino() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('empieza', k.empieza, 'va', k.va)
  from public.matriculas m
  join public.grupos g on g.id = m.grupo_id
  join public.caminos k on k.grupo_id = g.id
  join privado.profesores f on f.codigo = g.profesor
  join privado.centros c on c.id = f.centro_id
  where m.codigo = (select privado.alumno_actual()) and m.activa and g.curso = c.curso_vigente
  order by k.va desc, k.empieza limit 1
$$;

revoke all on function public.poner_camino(bigint, integer, integer), public.mi_camino() from public, anon, authenticated;
grant execute on function public.poner_camino(bigint, integer, integer), public.mi_camino() to authenticated;

commit;
