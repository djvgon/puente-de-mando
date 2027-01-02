// Todo lo que se puede practicar en Reglas de escritura, junto: las reglas del acorde (Y) y las del enlace (XS y XN) y las de la melodía (M).
// Un concepto es una regla con su candado y su columna en el semáforo. Puede tener varios tipos de error: «seguidas» son las
// quintas y las octavas. El registro hace el mismo reparto en privado.concepto_de (007-reglas.sql).
import { ERRORES, TIPOS } from "./acordes.js";
import { REGLAS_XS, TIPOS_XS } from "./enlaces-xs.js";
import { REGLAS_M, REGLAS_MF, TIPOS_M, TIPOS_MF } from "./melodia.js";
import { REGLAS_XN, TEXTURAS, TIPOS_XN } from "./enlaces.js";

export const FAMILIAS = { Y: TIPOS, XS: TIPOS_XS, XN: TIPOS_XN, M: TIPOS_M, MF: TIPOS_MF };                      // las respuestas de cada una, en su orden
export const TITULOS = Object.fromEntries(Object.values(FAMILIAS).flatMap((f) => Object.entries(f).map(([t, x]) => [t, x.titulo ?? "Sin error"])));
export const CONCEPTOS = Object.fromEntries([...ERRORES.map((t) => [t, { ...TIPOS[t], familia: "Y", tipos: [t] }]),
  ...Object.entries(REGLAS_XS).map(([c, x]) => [c, { ...x, familia: "XS" }]), ...Object.entries(REGLAS_XN).map(([c, x]) => [c, { ...x, familia: "XN" }]), ...Object.entries(REGLAS_MF).map(([c, x]) => [c, { ...x, familia: "MF" }]), ...Object.entries(REGLAS_M).map(([c, x]) => [c, { ...x, familia: "M" }])]);
export const TODOS = Object.keys(CONCEPTOS);
// ¿Puede repasarse esa regla en una práctica de esa textura? El cruzamiento melódico, entre enlaces de piano, delataría la respuesta.
export const cabeEn = (c, textura) => !CONCEPTOS[c].aparte && (!textura || (CONCEPTOS[c].texturas ?? [textura]).includes(textura));

const DE_TIPO = Object.fromEntries(TODOS.flatMap((c) => CONCEPTOS[c].tipos.map((t) => [t, c])));
export const conceptoDe = (tipo) => DE_TIPO[tipo] ?? tipo;
// Dónde sale en la portada, en «Las reglas» y en el semáforo: el final de la melodía tiene sus propias respuestas, pero va con la melodía.
export const grupoDeRegla = (c) => CONCEPTOS[c].grupo ?? CONCEPTOS[c].familia;
export const familiaDe = (tipo) => CONCEPTOS[conceptoDe(tipo)].familia;

const PREGUNTAS = 10, MEZCLADAS = 15;          // Diego, 26-XII-2026: antes, 15 y 20; insistir el mismo día aporta poco, y para fijarlo está el repaso
// Lo que se pide al empezar, con las palabras de Diego. En su renglón, dónde mirar qué puede salir.
const PIDE = "Identifica el error en este acorde, si lo hay.", EN_ENLACE = "Identifica el error en este enlace, si lo hay.", MIRA_LA_PISTA = "Pulsa «Pista» para ver qué puede salir en este cuestionario.";
export const PRACTICAS = Object.fromEntries(ERRORES.map((t) => [t, { titulo: TIPOS[t].titulo, conceptos: [t], total: PREGUNTAS, aviso: [PIDE, MIRA_LA_PISTA] }]));
// En la entrada, lo que se pregunta en cada una; si no lo dice, «¿Está bien este acorde?» (Diego: mejor, cuanto más concreto).
PRACTICAS.incompleto.pregunta = "¿Le falta alguna nota?";
PRACTICAS.tesitura.pregunta = "¿Todas las voces en su tesitura?";
PRACTICAS.distancia.pregunta = "¿Hay voces demasiado separadas?";
PRACTICAS.cruce.pregunta = "¿Se cruzan dos voces?";
PRACTICAS.unisono.pregunta = "¿Ha desaparecido alguna voz?";
PRACTICAS.alienigena.pregunta = "¿Todas las notas son del acorde?";
// De dos voces, una desaparece (Diego). El registro y el profesor lo siguen viendo como «Unísono».
Object.assign(PRACTICAS.unisono, { titulo: "Cazafantasmas", subtitulo: "Unísonos", enRegistro: TIPOS.unisono.titulo, lema: "Dos voces se funden en la misma nota y una parece desaparecer: es un unísono." });
PRACTICAS.jefe = { titulo: "El monstruo del acorde", conceptos: ERRORES, total: MEZCLADAS, aviso: [PIDE, "Puede ser cualquiera de los seis que ya conoces."] };
// Las XS, con las dos texturas mezcladas: un candado por regla, y otro con las tres.
for (const [c, x] of Object.entries(REGLAS_XS)) PRACTICAS[c] = { titulo: x.titulo, pregunta: x.pregunta, conceptos: [c], total: PREGUNTAS, familia: "XS", aviso: x.siBien ? [x.pide ?? x.pregunta, x.aviso] : [EN_ENLACE, MIRA_LA_PISTA] };
PRACTICAS["jefe-xs"] = { titulo: "El monstruo de los enlaces", conceptos: Object.keys(REGLAS_XS), total: MEZCLADAS, familia: "XS", aviso: ["Di qué pasa en este enlace.", "Mira en orden: notas comunes, movimientos pequeños y notas tendenciales."] };

const DEL_ENLACE = Object.keys(REGLAS_XN);
const texturasDe = (c) => REGLAS_XN[c].texturas ?? Object.keys(TEXTURAS);
// Cada fila de la portada, con su candado de piano y su candado de coro (`seguidas-piano`, `directas-coro`…), o con uno solo.
export const FILAS_XN = DEL_ENLACE.map((c) => [c, REGLAS_XN[c].titulo, texturasDe(c)]);
for (const [c, titulo, texturas] of FILAS_XN) for (const textura of texturas) PRACTICAS[`${c}-${textura}`] = { titulo: texturas.length > 1 ? `${titulo} (${textura})` : titulo, pregunta: REGLAS_XN[c].pregunta, conceptos: [c], total: PREGUNTAS, familia: "XN", textura, aviso: REGLAS_XN[c].aviso ? [REGLAS_XN[c].aviso, MIRA_LA_PISTA] : [EN_ENLACE, MIRA_LA_PISTA] };
PRACTICAS["jefe-xn"] = { titulo: "El monstruo de las quintas y octavas", conceptos: DEL_ENLACE, total: MEZCLADAS, familia: "XN", aviso: [EN_ENLACE, "Compara las voces de dos en dos: quintas y octavas, seguidas o directas, cruzamientos melódicos y unísonos."] };
const DE_MELODIA = { ...REGLAS_MF, ...REGLAS_M };
for (const [c, x] of Object.entries(DE_MELODIA)) PRACTICAS[c] = { titulo: x.titulo, pregunta: x.pregunta, conceptos: [c], total: PREGUNTAS, familia: "M", aviso: [c === "reposo" ? x.aviso : "Identifica el error en esta voz, si lo hay.", MIRA_LA_PISTA] };
PRACTICAS["jefe-m"] = { titulo: "El monstruo de la melodía", conceptos: Object.keys(DE_MELODIA), total: MEZCLADAS, familia: "M", aviso: ["Identifica el error en esta voz, si lo hay.", "Mira en orden: el punto culminante, los saltos, los extremos y, en menor, las alteraciones.", "Si te pregunto por el final, mira solo la última nota de la soprano."] };

// Cada grupo acaba en su monstruo, con todo mezclado (Diego): se puede ir a él en cualquier momento (1-I-2027), y vencerlo da por superado su grupo.
// El itinerario (Diego, 31-XII-2026): el acorde y la melodía, a la vez; vencer a uno de los dos monstruos abre «lo que sí»; a los dos, «lo que no».
export const GRUPOS = {
  Y: { titulo: "El acorde", jefe: "jefe", mezcla: "acordes con las seis reglas mezcladas" },
  // No son reglas para escribir melodías, sino recomendaciones para las voces de un ejercicio de armonía (Diego, 26-XII-2026).
  M: { titulo: "La melodía de cada voz", nota: "Son recomendaciones para escribir las voces de la armonía, o partes reales, que normalmente sirven de acompañamiento. No están pensadas para las melodías principales, las que se quedan en la memoria. En tus ejercicios de armonía practicarás esta escritura de voces.", jefe: "jefe-m", mezcla: "melodías con las cinco reglas mezcladas" },
  XS: { titulo: "Al enlazar acordes, lo que sí hacer", jefe: "jefe-xs", mezcla: "enlaces con las tres reglas mezcladas" },
  XN: { titulo: "Al enlazar acordes, lo que no hacer", jefe: "jefe-xn", mezcla: "enlaces con quintas y octavas, seguidas y directas, cruzamientos melódicos y unísonos" },
};
export const RAMAS = ["Y", "M"];
export const grupoDe = (id) => PRACTICAS[id]?.familia ?? "Y";
export const esJefe = (id) => Object.values(GRUPOS).some((g) => g.jefe === id);
for (const [f, g] of Object.entries(GRUPOS)) g.candados = Object.keys(PRACTICAS).filter((id) => grupoDe(id) === f && !esJefe(id));

// Asignaturas sin estos cuestionarios: las de Análisis, que no escriben (Diego). El registro mira lo mismo en 008-sin-reglas.sql.
export const SIN_REGLAS = /^ *an[aá]/i;
