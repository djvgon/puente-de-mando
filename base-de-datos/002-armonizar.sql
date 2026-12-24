-- Lo que Armonizar puede guardar. Es su declaración de formatos, versión 1.
-- Para cambiar un formato se añade una fila con la versión siguiente; estas no se tocan.
-- Los textos son cortos a propósito: aquí no cabe escribir un nombre ni un comentario.

begin;

insert into privado.aplicaciones values ('armonizar', 'Armonizar');
insert into privado.modos (aplicacion, modo) values
  ('armonizar', 'Análisis'), ('armonizar', 'Audición'), ('armonizar', 'Armonización de bajo'),
  ('armonizar', 'Armonización de soprano'), ('armonizar', 'Contrapunto');

insert into privado.formatos (aplicacion, tipo, version, esquema) values

-- Cada «Comprobar». En Contrapunto, lo escrito en las dos voces; en los demás modos, nota a nota.
('armonizar', 'foto', 1, $${
  "oneOf": [
    { "type": "object", "additionalProperties": false, "required": ["notas"],
      "properties": {
        "notas": { "type": "array", "minItems": 1, "maxItems": 100, "items": {
          "type": "object", "additionalProperties": false, "required": ["bien", "cifra"],
          "properties": {
            "bien":     { "type": "boolean" },
            "cifra":    { "type": ["string", "null"], "maxLength": 12 },
            "romano":   { "type": ["string", "null"], "maxLength": 20 },
            "romano2":  { "type": ["string", "null"], "maxLength": 20 },
            "funcion":  { "type": ["string", "null"], "maxLength": 12 },
            "funcion2": { "type": ["string", "null"], "maxLength": 12 },
            "tonalidad": { "type": ["string", "null"], "maxLength": 12 },
            "falla":    { "type": "array", "maxItems": 5, "items": {
              "enum": ["cifrado", "fundamental", "función", "enlace", "tonalidad"] } }
          } } }
      } },
    { "type": "object", "additionalProperties": false, "required": ["bien", "momentos"],
      "properties": {
        "bien":     { "type": "boolean" },
        "momentos": { "type": "array", "minItems": 1, "maxItems": 60, "items": {
          "type": "object", "additionalProperties": false, "required": ["alta", "baja"],
          "properties": { "alta": { "type": ["string", "null"], "maxLength": 6 },
                          "baja": { "type": ["string", "null"], "maxLength": 6 } } } },
        "ligaduras": { "type": "array", "maxItems": 120, "items": {
          "type": "object", "additionalProperties": false, "required": ["voz", "desde"],
          "properties": { "voz": { "enum": ["alta", "baja"] }, "desde": { "type": "integer" } } } },
        "barras":   { "type": "array", "maxItems": 60, "items": { "type": "integer" } },
        "falla":    { "type": "array", "maxItems": 20, "items": { "type": "string", "maxLength": 30 } }
      } }
  ] }$$),

-- Al presentarse un ejercicio: con qué controles de escucha empieza.
('armonizar', 'ejercicio', 1, $${
  "type": "object", "additionalProperties": false, "required": ["controles"],
  "properties": { "controles": { "type": "object", "maxProperties": 20,
    "additionalProperties": { "type": ["string", "boolean", "number"], "maxLength": 30 } } } }$$),

('armonizar', 'control', 1, $${
  "type": "object", "additionalProperties": false, "required": ["cual", "valor"],
  "properties": { "cual":  { "type": "string", "maxLength": 30 },
                  "valor": { "type": ["string", "boolean", "number"], "maxLength": 30 } } }$$),

('armonizar', 'ayuda', 1, $${
  "type": "object", "additionalProperties": false, "required": ["cual"],
  "properties": { "cual": { "type": "string", "maxLength": 30 } } }$$),

('armonizar', 'escucha', 1, $${
  "type": "object", "additionalProperties": false, "required": ["cual"],
  "properties": { "cual": { "enum": ["tono", "propuesta", "grabacion", "propio", "acorde"] },
                  "instrumento": { "type": "string", "maxLength": 30 } } }$$),

('armonizar', 'solucion',    1, '{ "type": "object", "maxProperties": 0 }'),
('armonizar', 'reanudacion', 1, '{ "type": "object", "maxProperties": 0 }'),

-- Al terminar: los valores que hoy calcula Envio.valores, con el nombre vacío en sus dos sitios.
('armonizar', 'pasada', 1, $${
  "type": "object", "additionalProperties": false,
  "required": ["ALUMNO", "PRACTICA", "MODO", "FECHA", "NOTA", "NOTAFIN", "HECHOS", "PREVISTOS", "COMPLETA",
               "TOTAL", "ACPRI", "ACFIN", "REINT", "SEGUNDOS", "CONTENIDOS", "CURSO", "CODIGO"],
  "properties": {
    "ALUMNO":     { "const": "" },
    "PRACTICA":   { "type": "string", "maxLength": 300 },
    "MODO":       { "enum": ["Análisis", "Audición", "Armonización de bajo", "Armonización de soprano", "Contrapunto"] },
    "FECHA":      { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}$" },
    "NOTA":       { "type": "string", "pattern": "^(10|\\d(,\\d)?)$" },
    "NOTAFIN":    { "type": "string", "pattern": "^(10|\\d(,\\d)?)$" },
    "HECHOS":     { "type": "integer", "minimum": 1, "maximum": 100000 },
    "PREVISTOS":  { "type": "integer", "minimum": 1, "maximum": 100000 },
    "COMPLETA":   { "const": "sí" },
    "TOTAL":      { "type": "integer", "minimum": 0, "maximum": 100000 },
    "ACPRI":      { "type": "integer", "minimum": 0, "maximum": 100000 },
    "ACFIN":      { "type": "integer", "minimum": 0, "maximum": 100000 },
    "REINT":      { "type": "integer", "minimum": 0, "maximum": 100000 },
    "SEGUNDOS":   { "type": "integer", "minimum": 0, "maximum": 10000000 },
    "CONTENIDOS": { "type": "string", "maxLength": 8000 },
    "CURSO":      { "type": "string", "maxLength": 2000 },
    "CODIGO":     { "type": "string", "maxLength": 1000, "pattern": "^;" }
  } }$$);

commit;
