-- La precisión en directo: de lo contestado en la última hora, cuánto se ha acertado a la primera, y qué se falla más (Diego).
-- Solo cuenta lo que ya estaba guardado: no guarda nada nuevo, no cambia nada, y pegarlo dos veces no hace nada. Se pega después de 009.
-- Da igual pegarlo antes o después de publicar la página: sin esto, la vista de profesor no enseña la precisión.
begin;

-- Por alumno: aciertos y total del primer intento (en Armonizar, notas; en las reglas, preguntas), y cada cosa que ha fallado, con cuántas
-- veces la ha tenido delante. `leccion` va vacía en las reglas, porque la regla ya dice de qué se trata.
create or replace function public.precision_ahora() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with primeras as materialized (
    select r.id, r.codigo, r.aplicacion, r.aciertos, r.total, r.datos, p.modo, case when cardinality(p.lecciones) = 1 then p.lecciones[1] end as leccion
    from public.registros r join public.pasadas p on p.id = r.pasada_id
    where r.tipo = 'foto' and r.intento = 1 and r.codigo in (select privado.mis_alumnos())
      and r.ocurrido_en > now() - interval '1 hour' and r.recibido_en > now() - interval '1 hour'
  ), cosas as (
    select codigo, privado.concepto_de(datos) as que, null as modo, null as leccion, aciertos = 0 as mal
    from primeras where aplicacion = 'reglas' and privado.concepto_de(datos) <> 'correcto'
    union all
    -- De Armonizar, nota a nota: solo lo que se pedía en esa ficha. La función no se pide siempre, por ejemplo.
    select f.codigo, c.que, f.modo, f.leccion, coalesce(n.nota -> 'falla' ? c.que, false)
    from primeras f, lateral jsonb_array_elements(f.datos -> 'notas') n(nota),
         (values ('cifrado', 'cifra'), ('fundamental', 'romano'), ('función', 'funcion'), ('tonalidad', 'tonalidad'), ('enlace', 'cifra')) c(que, casilla)
    where f.aplicacion = 'armonizar' and f.datos ? 'notas' and (n.nota ? c.casilla or n.nota -> 'falla' ? c.que)
    union all
    -- De Contrapunto, ejercicio a ejercicio: cada regla rota, sobre los ejercicios hechos.
    select f.codigo, x.que, f.modo, f.leccion, coalesce(f.datos -> 'falla' ? x.que, false)
    from primeras f, lateral (select distinct jsonb_array_elements_text(o.datos -> 'falla') as que from primeras o
                              where o.codigo = f.codigo and o.aplicacion = 'armonizar' and o.datos ? 'momentos' and o.leccion is not distinct from f.leccion) x
    where f.aplicacion = 'armonizar' and f.datos ? 'momentos'
  ), falladas as (
    select codigo, jsonb_agg(jsonb_build_object('que', que, 'modo', modo, 'leccion', leccion, 'fallos', fallos, 'veces', veces) order by fallos desc, que) as fallos
    from (select codigo, que, modo, leccion, count(*) filter (where mal) as fallos, count(*) as veces from cosas group by 1, 2, 3, 4) t
    group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'aciertos', aciertos, 'total', total, 'cosas', coalesce(fallos, '[]'))), '[]')
  from (select codigo, sum(aciertos) as aciertos, sum(total) as total from primeras group by 1) s left join falladas using (codigo)
$$;
revoke all on function public.precision_ahora() from public, anon, authenticated;
grant execute on function public.precision_ahora() to authenticated;

commit;
