-- Quién está trabajando de verdad ahora mismo: si toca la aplicación, si lleva un rato sin tocarla o si ha salido de la página (Diego).
-- De cada alumno hay UNA sola fila, que se sustituye con cada aviso: no queda historial de lo que ha hecho ni de cuándo salió, y se
-- borra sola cuando lleva una hora sin renovarse. Se pega después de 009. No cambia nada de lo guardado, y pegarlo dos veces no hace
-- nada. Da igual pegarlo antes o después de publicar la página: sin esto, la vista de profesor sigue como estaba.
begin;

create table if not exists privado.presencias (
  codigo uuid primary key references privado.codigos,
  aviso  timestamptz not null,      -- cuándo ha llegado el último aviso de su aparato
  toque  timestamptz not null,      -- cuándo tocó algo por última vez
  salida timestamptz,               -- desde cuándo no tiene la página delante; vacío: la tiene
  ayuda  boolean not null           -- salió nada más abrir una ayuda, que en Armonizar es otra ventana
);
alter table privado.presencias enable row level security;
revoke all on privado.presencias from public, anon, authenticated;

-- El aparato dice cuántos segundos hace de cada cosa, y la hora la pone la base de datos: un reloj mal puesto no estropea nada.
create or replace function public.estoy(p_quieto integer, p_fuera integer default null, p_ayuda boolean default false) returns void
language sql security definer set search_path = ''
as $$
  insert into privado.presencias (codigo, aviso, toque, salida, ayuda)
  values (privado.exigir_alumno(), now(), now() - make_interval(secs => least(greatest(coalesce(p_quieto, 0), 0), 86400)),
          case when p_fuera is not null then now() - make_interval(secs => least(greatest(p_fuera, 0), 86400)) end, coalesce(p_ayuda, false) and p_fuera is not null)
  on conflict (codigo) do update set aviso = excluded.aviso, toque = excluded.toque, salida = excluded.salida, ayuda = excluded.ayuda
$$;

-- Solo los alumnos de quien pregunta, y solo si es profesor: a cualquier otro no le sale nadie.
create or replace function privado.presencias_de_mis_alumnos() returns setof privado.presencias
language sql stable security definer set search_path = ''
as $$
  select * from privado.presencias
  where codigo in (select privado.mis_alumnos()) and greatest(aviso, toque) > now() - interval '10 minutes'
$$;

-- Como en 003, y además cómo está cada uno. Quien practica con una versión que no avisa sale como antes, sin `quieto`.
create or replace function public.practicando_ahora() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with presentes as materialized (
    select * from privado.presencias_de_mis_alumnos()
  ), recientes as (
    select distinct codigo from public.registros
    where recibido_en > now() - interval '10 minutes' and ocurrido_en > now() - interval '10 minutes'
      and codigo in (select privado.mis_alumnos())
  )
  select coalesce(jsonb_agg(to_jsonb(u) order by u.ultimo desc), '[]') from (
    select c.codigo, x.ultimo, x.ejercicio, cardinality(p.fragmentos) as de, p.id as pasada_id, p.modo, p.titulo,
           p.terminada_en is not null as terminada,
           floor(extract(epoch from now() - e.toque))::integer as quieto, floor(extract(epoch from now() - e.salida))::integer as fuera,
           floor(extract(epoch from now() - e.aviso))::integer as callado, e.ayuda
    from (select codigo from presentes union select codigo from recientes) c
    left join presentes e using (codigo)
    -- Lo último que ha hecho; o la ficha que acaba de abrir, si todavía no ha guardado nada en ella.
    cross join lateral (
      select * from (
        (select pasada_id, ejercicio, ocurrido_en as ultimo from public.registros
          where codigo = c.codigo and recibido_en > now() - interval '1 day' order by ocurrido_en desc limit 1)
        union all
        (select id, null, empezada_en from public.pasadas where codigo = c.codigo and empezada_en > now() - interval '1 day' order by empezada_en desc limit 1)
      ) t order by ultimo desc, ejercicio nulls last limit 1
    ) x
    join public.pasadas p on p.id = x.pasada_id
  ) u
$$;

revoke all on function public.estoy(integer, integer, boolean), privado.presencias_de_mis_alumnos() from public, anon, authenticated;
grant execute on function public.estoy(integer, integer, boolean), privado.presencias_de_mis_alumnos() to authenticated;

select cron.schedule('limpiar-presencias', '*/30 * * * *', $$delete from privado.presencias where aviso < now() - interval '1 hour'$$);

commit;
