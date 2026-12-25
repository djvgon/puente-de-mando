// Todo lo que se puede practicar en Reglas de escritura, junto: las reglas del acorde (Y) y las del enlace (XS y XN).
// Un concepto es una regla con su candado y su columna en el semáforo. Puede tener varios tipos de error: «seguidas» son las
// quintas y las octavas. El registro hace el mismo reparto en privado.concepto_de (007-reglas.sql).
import { ERRORES, TIPOS } from "./acordes.js";
import { REGLAS_XS, TIPOS_XS } from "./enlaces-xs.js";
import { REGLAS_XN, TEXTURAS, TIPOS_XN } from "./enlaces.js";

export const FAMILIAS = { Y: TIPOS, XS: TIPOS_XS, XN: TIPOS_XN };                      // las respuestas de cada una, en su orden
export const TITULOS = Object.fromEntries(Object.values(FAMILIAS).flatMap((f) => Object.entries(f).map(([t, x]) => [t, x.titulo ?? "Sin error"])));
export const CONCEPTOS = Object.fromEntries([...ERRORES.map((t) => [t, { ...TIPOS[t], familia: "Y", tipos: [t] }]),
  ...Object.entries(REGLAS_XS).map(([c, x]) => [c, { ...x, familia: "XS" }]), ...Object.entries(REGLAS_XN).map(([c, x]) => [c, { ...x, familia: "XN" }])]);
export const TODOS = Object.keys(CONCEPTOS);

const DE_TIPO = Object.fromEntries(TODOS.flatMap((c) => CONCEPTOS[c].tipos.map((t) => [t, c])));
export const conceptoDe = (tipo) => DE_TIPO[tipo] ?? tipo;
export const familiaDe = (tipo) => CONCEPTOS[conceptoDe(tipo)].familia;

const PREGUNTAS = 15, MEZCLADAS = 20;
export const PRACTICAS = Object.fromEntries(ERRORES.map((t) => [t, { titulo: TIPOS[t].titulo, conceptos: [t], total: PREGUNTAS, aviso: TIPOS[t].aviso }]));
PRACTICAS.jefe = { titulo: "El monstruo de las cuatro voces", conceptos: ERRORES, total: MEZCLADAS, aviso: "Pueden fallar las seis reglas. Mira en orden: notas del acorde, tesitura, distancia, cruces, unísonos." };
// Las XS, con las dos texturas mezcladas: un candado por regla, y otro con las cuatro.
for (const [c, x] of Object.entries(REGLAS_XS)) PRACTICAS[c] = { titulo: x.titulo, conceptos: [c], total: PREGUNTAS, familia: "XS", aviso: x.aviso };
PRACTICAS["mezcla-xs"] = { titulo: "Las cuatro reglas, mezcladas", conceptos: Object.keys(REGLAS_XS), total: MEZCLADAS, familia: "XS", aviso: "Puede fallar cualquiera de las cuatro reglas. Mira en orden: nota común, saltos, bajo y notas tendenciales." };

const DEL_ENLACE = Object.keys(REGLAS_XN);
// Cada fila de la portada, con su candado de piano y su candado de coro: `seguidas-piano`, `mezcla-coro`…
export const FILAS_XN = [...DEL_ENLACE.map((c) => [c, REGLAS_XN[c].titulo]), ["mezcla", "Todas mezcladas"]];
for (const [fila, titulo] of FILAS_XN) for (const textura of Object.keys(TEXTURAS)) {
  const mezcla = fila === "mezcla";
  PRACTICAS[`${fila}-${textura}`] = { titulo: `${mezcla ? "Seguidas y directas, mezcladas" : titulo} (${textura})`, conceptos: mezcla ? DEL_ENLACE : [fila], total: mezcla ? MEZCLADAS : PREGUNTAS, familia: "XN", textura,
    aviso: mezcla ? "Puede haber quintas u octavas, seguidas o directas. Compara las voces de dos en dos." : REGLAS_XN[fila].aviso };
}
