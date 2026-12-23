// Lo que usan todas las pantallas: crear elementos, fechas en hora de Madrid, y los nombres de las cosas.

// h("p.aviso", { id: "x" }, "texto", otroElemento). Lo que llega de la base de datos entra siempre como
// texto, nunca como HTML: un título lo puede haber escrito cualquiera.
export function h(que, propiedades = {}, ...hijos) {
  const [etiqueta, ...clases] = que.split(".");
  const e = document.createElement(etiqueta);
  if (clases.length) e.className = clases.join(" ");
  for (const [k, v] of Object.entries(propiedades)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("aria")) e.setAttribute(`aria-${k.slice(4).toLowerCase()}`, v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== "list") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...hijos.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== ""));
  return e;
}

const MADRID = "Europe/Madrid";
const formato = (opciones) => { const f = new Intl.DateTimeFormat("es-ES", { timeZone: MADRID, ...opciones }); return (x) => f.format(new Date(x)); };
export const fechaLarga = formato({ weekday: "long", day: "numeric", month: "long" });
export const fechaCorta = formato({ day: "numeric", month: "short" });
export const hora = formato({ hour: "2-digit", minute: "2-digit" });
export const mesYAno = formato({ month: "long", year: "numeric" });
export const mesCorto = formato({ month: "short" });

// Un día es un texto, 2026-12-22, para que no dependa de la hora del aparato.
export const diaDe = (x) => new Date(x).toLocaleDateString("sv-SE", { timeZone: MADRID });
export const masDias = (dia, n) => new Date(Date.parse(`${dia}T12:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const mediodia = (dia) => `${dia}T12:00Z`;
export const deLaSemana = (dia) => (new Date(mediodia(dia)).getUTCDay() + 6) % 7;   // lunes, 0
export const lunesDe = (dia) => masDias(dia, -deLaSemana(dia));

export function hace(cuando, ahora) {
  if (!cuando) return "nunca";
  const minutos = Math.max(0, Math.round((ahora - new Date(cuando)) / 60000));
  if (minutos < 1) return "ahora mismo";
  if (minutos < 60) return `hace ${minutos} min`;
  const dias = Math.round((Date.parse(diaDe(ahora)) - Date.parse(diaDe(cuando))) / 86400000);
  return dias === 0 ? `hoy, ${hora(cuando)}` : dias === 1 ? `ayer, ${hora(cuando)}` : `hace ${dias} días`;
}
export function tiempo(segundos) {
  if (!segundos) return "0 min";
  if (segundos < 60) return "menos de 1 min";
  const m = Math.round(segundos / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}
export const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const coma = (x) => String(x).replace(".", ",");
export const numero = (nota) => Number(String(nota).replace(",", "."));

// Los nombres internos de cada aplicación, dichos para que se entiendan. Lo que falte sale tal cual.
const ESCUCHAS = { tono: "El tono", propuesta: "La propuesta", grabacion: "La grabación", propio: "Lo que ha escrito", acorde: "Acorde a acorde" };
const AYUDAS = { cifrados: "Cuadro de cifrados", estructuras: "Cuadro de estructuras", cifrados_oir: "Oír un cifrado del cuadro", estructuras_oir: "Oír una estructura del cuadro",
  por_que: "«¿Por qué?» de un fallo", partitura_obra: "Partitura de la obra" };
const CONTROLES = { instrumento: "Instrumento", posicion: "Posición melódica", sonar_al_elegir: "Sonar al elegir", leer_en_voz: "Leer en voz alta", instrumento_de_entrada: "" };
const INSTRUMENTOS = { piano: "Piano", clave: "Clave", organo: "Órgano pleno", "organo-suave": "Órgano suave", marimba: "Marimba", coro: "Coro", cuerda: "Orquesta de cuerda", orquesta: "Orquesta clásica",
  quinteto: "Quinteto de viento", italiana: "Maderas «a la italiana»", metales: "Metales por bulerías", marimbas: "Marimbas «a lo Zimmer»", sintetico: "Sintético" };
// Las reglas del contrapunto, con el nombre que les da Armonizar por dentro (js/celulas.js y js/cadenas.js).
const FALLAS = { incompleta: "falta alguna nota", cadenaIncompleta: "falta alguna nota", preparacion: "preparación", percusion: "percusión", percusionQuieta: "la nota retardada se mueve", resolucion: "resolución",
  resuelveQuienNoDebe: "resuelve la voz equivocada", otraSeQueda: "la otra voz se mueve al resolver", otraSeMueve: "la otra voz no se mueve al resolver", ligadura: "ligadura", ligaduraReal: "ligadura de la nota real",
  barra: "barra de compás", barras: "barras de compás", consonancia: "intervalo no consonante", calidad: "intervalo aumentado o disminuido", tonica: "tónica", cadenciaTonica: "la sensible no sube a la tónica",
  cadenciaSonoridad: "acorde final", esqueleto: "paralelas", unisono: "unísono", cruce: "cruce de voces", distancia: "distancia entre voces", registro: "registro", tritono: "tritono", segundaAumentada: "segunda aumentada", modelo: "no coincide con el modelo" };
const de = (tabla) => Object.assign((x) => (Object.hasOwn(tabla, x) ? tabla[x] : String(x)), { todos: Object.keys(tabla) });
export const nombreEscucha = de(ESCUCHAS), nombreAyuda = de(AYUDAS), nombreControl = de(CONTROLES), nombreInstrumento = de(INSTRUMENTOS), nombreFalla = de(FALLAS);
export const valorControl = (cual, v) => (v === true ? "sí" : v === false ? "no" : cual === "instrumento" ? nombreInstrumento(v) : cual === "posicion" ? ["fundamental", "3.ª", "5.ª"][v] ?? String(v) : String(v));
