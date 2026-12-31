-- Respuestas nuevas en los cuestionarios de enlaces: el cruzamiento melódico y el unísono mal preparado o mal resuelto (Diego, 31-XII-2026). Se pega
-- después de 018 y ANTES de publicar la página que las usa. No borra ni cambia nada guardado, y pegarlo dos veces no hace nada. Es la versión 3 de la
-- foto de los cuestionarios: la 1 y la 2 siguen valiendo para quien tenga abierta la página antigua.
begin;

insert into privado.formatos (aplicacion, tipo, version, esquema)
select aplicacion, tipo, 3, jsonb_set(jsonb_set(esquema::jsonb,
    '{properties,tipo,enum}',    (esquema::jsonb #> '{properties,tipo,enum}') || '["cruce_melodico", "unisono_llega", "unisono_sale"]'),
    '{properties,marcada,enum}', (esquema::jsonb #> '{properties,marcada,enum}') || '["cruce_melodico", "unisono_llega", "unisono_sale"]')::json
  from privado.formatos where aplicacion = 'reglas' and tipo = 'foto' and version = 2
on conflict do nothing;

-- Como en 013, y además los dos unísonos, que son de la misma regla. El cruzamiento melódico se llama igual que la suya.
create or replace function privado.concepto_de(p_datos jsonb) returns text
language sql immutable set search_path = ''
as $$
  select case x when 'quintas_seguidas' then 'seguidas' when 'octavas_seguidas' then 'seguidas'
                when 'quinta_directa' then 'directas' when 'octava_directa' then 'directas'
                when 'unisono_llega' then 'unisonos' when 'unisono_sale' then 'unisonos'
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
