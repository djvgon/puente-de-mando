-- El final de la melodía se pregunta con tres respuestas: en la tónica, en su tercera o en otra nota (Diego). Se pega después de 012,
-- da igual si está o no 011, y ANTES de publicar la página que abre «La melodía de cada voz». No borra ni cambia nada guardado, y pegarlo
-- dos veces no hace nada. Es la versión 2 de la foto de los cuestionarios: la 1 sigue valiendo para quien tenga la página antigua abierta.
begin;

insert into privado.formatos (aplicacion, tipo, version, esquema)
select aplicacion, tipo, 2, jsonb_set(jsonb_set(esquema::jsonb,
    '{properties,tipo,enum}',    (esquema::jsonb #> '{properties,tipo,enum}') - 'final' || '["fin_tonica", "fin_tercera", "fin_otra"]'),
    '{properties,marcada,enum}', (esquema::jsonb #> '{properties,marcada,enum}') - 'final' || '["fin_tonica", "fin_tercera", "fin_otra"]')::json
  from privado.formatos where aplicacion = 'reglas' and tipo = 'foto' and version = 1
on conflict do nothing;

-- Como en 007, y además los tres finales, que son de la misma regla.
create or replace function privado.concepto_de(p_datos jsonb) returns text
language sql immutable set search_path = ''
as $$
  select case x when 'quintas_seguidas' then 'seguidas' when 'octavas_seguidas' then 'seguidas'
                when 'quinta_directa' then 'directas' when 'octava_directa' then 'directas'
                when 'comun_perdida' then 'comunes' when 'salto' then 'cercanas' when 'bajo_directo' then 'contrario'
                when 'sin_resolver' then 'tendenciales' when 'duplicada' then 'tendenciales'
                when 'final' then 'reposo' when 'fin_tonica' then 'reposo' when 'fin_tercera' then 'reposo' when 'fin_otra' then 'reposo'
                when 'cima' then 'culminante' when 'extremos' then 'extremas'
                when 'sin_alterar' then 'menor' when 'segunda_aumentada' then 'menor'
                when 'sin_compensar' then 'saltos' else x end
  from (select case when p_datos ->> 'tipo' = 'correcto' and p_datos ->> 'marcada' = 'correcto' and p_datos ->> 'senaladas' = 'false' then 'tendenciales'
                    when p_datos ->> 'tipo' = 'correcto' then p_datos ->> 'marcada' else p_datos ->> 'tipo' end) c(x)
$$;

commit;
