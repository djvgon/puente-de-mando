// El índice de Armonía y de Fundamentos de composición, y de dónde sale cada fragmento. Lo usan la pantalla (../indice.js) y el recuento (contar.mjs).

// Los temas van por su nombre, no por su número: `en` son los nombres con que Armonizar los ha llamado (`leccionNombre` en su banco).
// Si Diego cambia un nombre, se cambia `titulo` y el anterior se deja en `en`.
export const INDICE = [
  { curso: "A3", nota: "Los temas 1 a 4 (intervalos, tríadas, melodía y escritura para coro) no llevan fragmentos en Armonizar. El 4 se practica con los cuestionarios de reglas de escritura.", temas: [
    { id: "i-v-v7", n: 5, titulo: "I, V y V7" },
    { id: "i6-v6-vii6", n: 6, titulo: "I6, V6 y VII6" },
    { id: "inversiones-v7", n: 7, titulo: "Inversiones del V7", en: ["V7 en inversión"] },
    { id: "hacia-el-v", n: 8, titulo: "Conducción hacia el V: IV, II y II6", en: ["II, IV y II6"] },
    { id: "64-cadencial", n: 9, titulo: "El 6/4 cadencial", en: ["El 64 cadencial"] },
    { id: "vi-iv6", n: 10, titulo: "VI y IV6", en: ["El VI y IV6"] },
    { id: "ii7-iv7", n: 11, titulo: "II7 y IV7", en: ["El II7"] },
    { id: "otros-usos", n: 12, titulo: "Otros usos del IV, IV6 y VI" },
  ] },
  { curso: "A4", nota: "La modulación a los demás tonos cercanos se reparte por la armadura a la que se llega. Tema 21, un sostenido más o la misma armadura: del mayor al VI y al III, y del menor al V y al VII. Tema 22, un bemol más: del mayor al IV y al II, y del menor al IV y al VI. Las que se hacen por cromatismo van juntas en el 23. La modulación a tonos con dos alteraciones de diferencia todavía no tiene lugar en el orden.", temas: [
    { id: "repaso", n: 13, titulo: "Repaso de armaduras y acordes, V7 sin armadura y VII7 como otra dominante", en: ["Repaso: V7 y VII7"] },
    { id: "quintas", n: 14, titulo: "Serie de quintas" },
    { id: "ds-v", n: 15, titulo: "Dominante secundaria del V: V7 y VII7", en: ["Dominante secundaria del V"] },
    { id: "ds-ii-iv", n: 16, titulo: "Dominantes secundarias del II y del IV" },
    { id: "ds-vi-iii", n: 17, titulo: "Dominantes secundarias del VI y del III" },
    { id: "prestamos", n: 18, titulo: "Préstamos del homónimo" },
    { id: "mod-v", n: 19, titulo: "Modulación al V", en: ["La modulación al V"] },
    { id: "mod-relativo", n: 20, titulo: "Modulación al relativo mayor, desde el menor", en: ["Modulación al relativo", "La modulación al relativo"] },
    // El reparto es por la armadura de llegada (Diego, 30-XII-2026): en el 21 aparecen sostenidos nuevos o ninguno; en el 22, un bemol.
    { id: "mod-cercanos-1", n: 21, titulo: "Modulación a los demás tonos cercanos (I)" },
    { id: "mod-cercanos-2", n: 22, titulo: "Modulación a los demás tonos cercanos (II)" },
    { id: "mod-cromatica", n: 23, titulo: "Modulación cromática a tonos cercanos" },          // tema propio, detrás del 22 (Diego, 30-XII-2026)
    { id: "napolitana", n: 24, titulo: "Sexta napolitana", en: ["La sexta napolitana"] },
    { id: "marchas", n: "25 y 26", titulo: "Marchas progresivas", en: ["Marchas progresivas (I)", "Marchas progresivas (II)"] },
  ] },
  // «Co1» es 1.º de Fundamentos de composición; el número que sigue es la unidad del cuadernillo 0. La lección `Co-1` de Armonizar es aquí Co1-2.
  { curso: "Co1", materia: "Fundamentos de composición", nota: "Los temas son las unidades del cuadernillo 0, «Esquemas a dos y tres voces para elaborar un preludio barroco».", temas: [
    { id: "co1-1", n: 1, titulo: "Terceras y sextas" },
    { id: "co1-2", n: 2, titulo: "Retardos" },
    { id: "co1-bajo", n: 3, titulo: "Movimientos del bajo" },
    { id: "co1-cadencias", n: 4, titulo: "Cadencias" },
    { id: "co1-4", n: 5, titulo: "Esquemas (Tiranno, Monte y Quiescenza)" },          // el identificador es de cuando se creía la 4
    { id: "co1-modulacion", n: 6, titulo: "Modulación" },
    { id: "co1-figuracion", n: 7, titulo: "Figuración" },
    { id: "co1-elaboracion", n: 8, titulo: "Elaboración de patrones y acordes en redondas" },
  ] },
];

// En este orden salen siempre: los colores se eligieron para que dos vecinos se distingan también con daltonismo.
export const PROCEDENCIAS = {
  coral: "Corales de Bach",
  real: "Partituras reales",
  reduccion: "Reducciones para piano de partituras reales",
  as: "Aldwell y Schachter",
  app: "Escritos para la aplicación",
  sin: "Sin procedencia anotada",
};
export const ESTADOS = { publicado: "publicado", preparado: "aprobado, sin publicar", revisar: "sin revisar", reservado: "reservado para más adelante", no: "no vale", idea: "por buscar" };
export const CUENTAN = ["publicado", "preparado", "revisar"];          // los que se suman en su tema
export const CLASES = { coral: "Corales", instrumental: "Música instrumental", vocal: "Música vocal, sin los corales", tratado: "Ejemplos de tratados", app: "Escrita para practicar", sin: "Sin procedencia anotada" };
export const USOS = { armonizar: "Armonizar y analizar acordes", cuestionario: "Cuestionarios", formal: "Frases y periodos", escucha: "Educación auditiva", ampliacion: "Material de ampliación" };

const TEMA_DE = new Map(INDICE.flatMap(({ temas }) => temas.flatMap((t) => [t.titulo, ...(t.en ?? [])].map((x) => [x, t.id]))));

// Lo que cambia si se toca la música o las respuestas: el dibujo guardado de un fragmento solo vale mientras no cambie.
export function firma(f) { const t = JSON.stringify([f.tonalidad, f.compas, f.bajo, f.soprano]); let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }
const NOMBRES = { C: "Do", D: "Re", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" }, SIGNOS = { "#": "♯", b: "♭" };
const tono = (t) => { if (!t?.tonica) return ""; const [l, s = ""] = t.tonica, n = NOMBRES[l] + (SIGNOS[s] ?? ""); return t.modo === "menor" ? `${n[0].toLowerCase()}${n.slice(1)} m` : `${n} M`; };

// Del banco de Armonizar, lo que hace falta aquí. `abierto`: Diego aún no lo ha cerrado, y a los alumnos no les sale.
export const resumirBanco = (banco) => banco.fragmentos.map((f) => ({ id: f.id, leccion: f.leccionNombre, obra: [f.autor, f.obra].filter(Boolean).join(", "), fuente: f.fuente, tono: tono(f.tonalidad), compas: f.compas?.join("/"), abierto: !f.cerrado || undefined, firma: firma(f) }));

// Junta lo publicado y lo preparado. Un preparado que ya está en el banco (mismo archivo de origen) cuenta una sola vez, como publicado,
// y conserva la procedencia que se le había apuntado. `antes`: el id que tenía, para no repetir su ficha ni perder lo que Diego apuntó en ella.
export function juntar(publicados, { preparados, procedencias = {} }) {
  const porFuente = new Map(preparados.filter((p) => p.fuente).map((p) => [p.fuente, p])), usados = new Set();
  const salen = publicados.map((f) => {
    const antes = porFuente.get(f.fuente);
    if (antes) usados.add(antes);
    return { ...f, tema: TEMA_DE.get(f.leccion) ?? null, estado: "publicado", antes: antes?.id, contenido: antes?.contenido, obra: f.obra || antes?.obra || "",
      procedencia: procedencias[f.id] ?? antes?.procedencia ?? (!f.obra ? "sin" : /tres-y-una|BWV \d+\.\d/.test(`${f.fuente} ${f.obra}`) ? "coral" : "real") };
  });
  return [...salen, ...preparados.filter((p) => !usados.has(p))];
}

// Y todo lo demás (material.json): cada ficha completa a la suya por `id`, y manda en su estado; las que no estaban se añaden.
// `aparte`: por qué no se suma en su tema.
export function reunir(todos, material) {
  const de = new Map((material?.fichas ?? []).map((f) => [f.id, f])), fuera = new Set();
  const completos = todos.map((f) => {
    if (f.estado === "publicado") { fuera.add(f.antes); const x = material?.publicados?.[f.id], vale = x && x.firma === f.firma ? x : {}; return { uso: ["armonizar"], clase: f.procedencia === "real" || f.procedencia === "reduccion" ? "instrumental" : f.procedencia, ...f, resumen: f.contenido, cif: vale.cif, dibujo: vale.dibujo, partitura: vale.partitura, ejemplo: vale.ejercicio }; }
    fuera.add(f.id); return { uso: ["armonizar"], clase: f.procedencia === "coral" || f.procedencia === "app" ? f.procedencia : "instrumental", ...f, ...de.get(f.id), resumen: f.contenido };
  });
  // `revisiones`: los que, ya validados, Diego tiene que volver a mirar, con el motivo.
  const otraVez = (f) => { const r = material?.revisiones?.[f.id]; return r ? { ...f, revision: r } : f; };
  return [...completos, ...[...de.values()].filter((f) => !fuera.has(f.id))].map(otraVez);
}
// Un fragmento puede servir en más de un tema: cuenta una vez en el total y sale en cada uno (`otrosTemas`, en su ficha).
export const esDe = (f, tema) => f.tema === tema || !!f.otrosTemas?.includes(tema);
export const cuenta = (f) => !f.aparte && CUENTAN.includes(f.estado);

// Lo que Diego corrige en las fichas. Es una lista a la que solo se añade: cada apunte es una corrección, { al, de: id, campos: { tema: "ds-v" } },
// o una petición, { al, de: id, texto, situacion: "pendiente" | "hecha" | "no" | "retirada", respuesta },
// con `partitura` ({ nombre, tipo, datos }) si es la que vuelve de MuseScore,
// o { al, de: id, visto }, que da por contestado el aviso de volver a mirarlo. Los datos de origen no se tocan:
// `corregido` guarda lo que ponían. De lo publicado en Armonizar no se corrige aquí lo que manda su banco.
export const CORREGIBLES = ["estado", "tema", "procedencia", "obra", "compases", "tono", "contenido", "nota"];
export const deArmonizar = (f) => f.estado === "publicado" && !f.col;
export const seCorrige = (f, campo) => !(deArmonizar(f) ? ["estado", "tema", "tono"] : f.estado === "publicado" ? ["estado"] : []).includes(campo);
export function aplicar(fichas, apuntes) {
  const de = new Map();
  for (const a of apuntes) de.set(a.de, [...(de.get(a.de) ?? []), a]);
  return fichas.map((f) => {
    const suyos = [...(de.get(f.id) ?? []), ...(de.get(f.antes) ?? [])].sort((a, b) => (a.al < b.al ? -1 : 1));
    if (!suyos.length) return f;
    const puesto = Object.assign({}, ...suyos.map((a) => a.campos ?? {})), nueva = { ...f }, corregido = {};
    for (const c of CORREGIBLES) {
      const antes = f[c] ?? "", ahora = puesto[c];
      if (typeof ahora !== "string" || ahora === antes || !seCorrige(f, c) || (c === "estado" && !(ahora in ESTADOS)) || (c === "procedencia" && !(ahora in PROCEDENCIAS))) continue;
      corregido[c] = antes;
      if (ahora) nueva[c] = ahora; else delete nueva[c];
    }
    if ("contenido" in corregido && f.resumen) nueva.resumen = nueva.contenido;
    if ("procedencia" in corregido) nueva.clase = { coral: "coral", app: "app", as: "tratado", sin: "sin" }[nueva.procedencia] ?? (f.clase === "vocal" ? "vocal" : "instrumental");
    if (Object.keys(corregido).length) nueva.corregido = corregido;
    const peticiones = suyos.filter((a) => a.texto && a.situacion !== "retirada");
    if (peticiones.length) nueva.peticiones = peticiones;
    // Se da por mirado con «Vale» o «No vale» (`visto`) o al cambiarle el estado después del aviso.
    if (f.revision && suyos.some((a) => a.visto === f.revision.al || (a.campos?.estado && a.al > f.revision.al))) delete nueva.revision;
    return nueva;
  });
}
