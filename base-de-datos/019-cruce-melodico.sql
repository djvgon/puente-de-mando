-- Una respuesta nueva en los cuestionarios de enlaces: «Cruzamiento melódico» (Diego, 31-XII-2026). Se pega después de 018 y ANTES de publicar la
-- página que la usa. No borra ni cambia nada guardado, y pegarlo dos veces no hace nada. Es la versión 3 de la foto de los cuestionarios: la 1 y
-- la 2 siguen valiendo para quien tenga abierta la página antigua. La regla se llama igual que la respuesta: `concepto_de` no cambia.
begin;

insert into privado.formatos (aplicacion, tipo, version, esquema)
select aplicacion, tipo, 3, jsonb_set(jsonb_set(esquema::jsonb,
    '{properties,tipo,enum}',    (esquema::jsonb #> '{properties,tipo,enum}') || '["cruce_melodico"]'),
    '{properties,marcada,enum}', (esquema::jsonb #> '{properties,marcada,enum}') || '["cruce_melodico"]')::json
  from privado.formatos where aplicacion = 'reglas' and tipo = 'foto' and version = 2
on conflict do nothing;

commit;
