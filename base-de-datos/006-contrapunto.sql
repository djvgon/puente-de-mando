-- Tres datos más en la foto de Contrapunto. Se pega después de 005. No borra ni cambia nada guardado, y pegarlo
-- dos veces no hace nada. Es la versión 2 de la foto: la 1 sigue valiendo, y los demás modos quedan igual en las dos.
begin;

insert into privado.formatos (aplicacion, tipo, version, esquema)
select aplicacion, tipo, 2, jsonb_set(jsonb_set(esquema::jsonb,
    '{oneOf,1,properties}', esquema::jsonb #> '{oneOf,1,properties}' || $${
      "nota_dada": { "enum": ["retardada", "real"] },
      "nivel":     { "enum": ["facil", "dificil"] },
      "voz_dada":  { "enum": ["alta", "baja"] } }$$),
    '{oneOf,1,required}', '["bien", "momentos", "voz_dada"]')::json     -- la cadena no tiene nota dada ni nivel
  from privado.formatos where aplicacion = 'armonizar' and tipo = 'foto' and version = 1
on conflict do nothing;

commit;
