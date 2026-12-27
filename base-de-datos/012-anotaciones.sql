-- Lo que el profesor anota en clase: ejercicios de casa, pruebas escritas y monstruos hechos en papel (Diego).
-- Se pega después de 010; da igual si está o no 011. No cambia nada de lo guardado, y pegarlo dos veces no hace nada.
-- Solo las ve y las cambia el profesor que las pone. El alumno todavía no las ve.
begin;

create table if not exists public.anotaciones (
  profesor    uuid not null references privado.profesores,
  codigo      uuid not null,
  grupo_id    bigint not null,
  dia         date not null,
  clase       text not null check (clase in ('casa', 'prueba', 'monstruo')),
  tema        text not null check (length(tema) <= 60 and tema = btrim(tema)),   -- vacío: no lo ha dicho
  modo        text not null check (modo in ('Análisis', 'Bajo cifrado', 'Armonización de bajo', 'Armonización de soprano', 'Contrapunto')),
  nota        numeric(4, 2) not null check (nota between 0 and 10),
  anotada_en  timestamptz not null default now(),
  cambiada_en timestamptz,                         -- vacío: está como se anotó la primera vez
  primary key (codigo, grupo_id, dia, clase, tema, modo),
  foreign key (codigo, grupo_id) references public.matriculas (codigo, grupo_id)
);
create index if not exists anotaciones_de_un_grupo on public.anotaciones (grupo_id, dia);
alter table public.anotaciones enable row level security;
revoke all on public.anotaciones from public, anon, authenticated;
grant select on public.anotaciones to authenticated;
drop policy if exists "el profesor ve lo que anota" on public.anotaciones;
create policy "el profesor ve lo que anota" on public.anotaciones
  for select to authenticated using (profesor = (select privado.profesor_actual()));

-- Todo lo que trae un alumno, de una vez: p_notas = { "Bajo cifrado": 7, "Armonización de bajo": 8.5 }. Un modo con null se borra, y
-- de los que no vengan no se toca nada. Repetir el mismo envío, porque se cortó la conexión, deja lo mismo.
create or replace function public.anotar(p_codigo uuid, p_grupo_id bigint, p_dia date, p_clase text, p_tema text, p_notas jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo   uuid := privado.exigir_profesor();
  v_tema text := btrim(coalesce(p_tema, ''));
  n      record;
begin
  if not exists (select from public.matriculas m join public.grupos g on g.id = m.grupo_id
                 where m.codigo = p_codigo and m.grupo_id = p_grupo_id and m.activa and g.profesor = v_yo and g.curso = public.mi_curso()) then
    raise sqlstate 'PT404' using message = 'Esa persona no está en ese grupo tuyo.', detail = 'no_es_de_ese_grupo';
  end if;
  if p_dia is null or p_dia > (now() at time zone 'Europe/Madrid')::date or p_dia < (left(public.mi_curso(), 4) || '-09-01')::date then
    raise sqlstate 'PT422' using message = 'El día ha de ser de este curso, y no puede ser posterior a hoy.', detail = 'dia_mal';
  end if;
  if jsonb_typeof(p_notas) is distinct from 'object' or p_notas = '{}' then
    raise sqlstate 'PT422' using message = 'No hay ninguna nota que guardar.', detail = 'notas_mal';
  end if;
  for n in select key as modo, value as nota from jsonb_each(p_notas) loop
    if jsonb_typeof(n.nota) = 'null' then
      delete from public.anotaciones
        where codigo = p_codigo and grupo_id = p_grupo_id and dia = p_dia and clase = p_clase and tema = v_tema and modo = n.modo;
      continue;
    end if;
    if jsonb_typeof(n.nota) <> 'number' or n.nota::numeric not between 0 and 10 then
      raise sqlstate 'PT422' using message = 'Una nota ha de ser un número de 0 a 10.', detail = 'notas_mal';
    end if;
    insert into public.anotaciones as a (profesor, codigo, grupo_id, dia, clase, tema, modo, nota)
      values (v_yo, p_codigo, p_grupo_id, p_dia, p_clase, v_tema, n.modo, n.nota::numeric)
      on conflict (codigo, grupo_id, dia, clase, tema, modo) do update set nota = excluded.nota, cambiada_en = now()
        where a.nota <> excluded.nota;
  end loop;
end $$;
revoke all on function public.anotar(uuid, bigint, date, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.anotar(uuid, bigint, date, text, text, jsonb) to authenticated;

commit;
