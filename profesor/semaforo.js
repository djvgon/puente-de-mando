// El semáforo: alumnos en filas, conceptos en columnas y, en cada cruce, cómo lleva ese alumno ese concepto.
// Los alumnos van en filas porque son más que los conceptos y sus nombres se leen mejor en horizontal.
import { CONCEPTOS as REGLAS, grupoDeRegla, TODOS } from "../reglas/catalogo.js";
import { TEMAS } from "../reglas/fichas.js";
import { crearMemoria, luzDe, MINIMAS, paraRepasar } from "../reglas/repaso.js";
import { coma, h } from "./piezas.js";

const CORTOS = { incompleto: "Incompleto", alienigena: "Alienígena", tesitura: "Tesitura", distancia: "Distancia", cruce: "Cruces", unisono: "Unísono", comunes: "Comunes", cercanas: "Cercanas", contrario: "Contrario", tendenciales: "Tendenciales", seguidas: "Seguidas", directas: "Directas", cruce_melodico: "Cruce mel.", unisonos: "Unísonos", reposo: "Final", culminante: "Cima", menor: "Menor", saltos: "Saltos", extremas: "Extremos" };
// Lo que se da en cada tema, para no tener que recordarlo por el número (Diego). Va en vertical: la columna no se ensancha.
const DE_QUE_VA = { "A-5": "I, V y V7", "A-6": "I6, V6 y VII6", "A-7": "V7 invertido", "A-8": "II, IV y II6", "A-9": "6/4 cadencial", "A-10": "VI y IV6", "A-11": "II7", "A-12": "Otros IV y VI", "A-15": "V/V", "A-19": "Modula al V", "A-20": "Al relativo" };
// Cada bloque: [concepto, cabecera, nombre entero, número del tema]. Escalas y acordes (temas 1 a 3) entrará cuando tenga cuestionarios (Diego).
const BLOQUES = [
  // Las reglas de escritura, por grupos, para que se encuentren antes (Diego).
  ...[["Acorde", "Y"], ["Melodía", "M"], ["Reglas XS", "XS"], ["Reglas XN", "XN"]].map(([titulo, f]) => [titulo, TODOS.filter((t) => grupoDeRegla(t) === f).map((t) => [t, CORTOS[t], REGLAS[t].titulo])]),
  ["Sintaxis armónica", TEMAS.map(([l, nombre]) => [l, DE_QUE_VA[l], `Tema ${l.slice(2)}: ${nombre}`, l.slice(2)])]];

// Se suman siempre de menor a mayor: con decimales, sumar en otro orden cambia la última cifra, y un 3,95 saldría 3,9 al derecho y 4 al revés.
const media = (notas) => (notas.length ? [...notas].sort((a, b) => a - b).reduce((a, b) => a + b, 0) / notas.length : null);
const dicha = (nota) => coma(nota.toFixed(1)).replace(",0", "");
const celda = (nota, titulo, clase = "", toca = false) => h(`td.luz.${luzDe(nota)}${clase}${toca ? ".toca" : ""}`, { title: titulo }, nota === null ? "" : dicha(nota));

export const leyenda = () => h("p.leyenda", {}, [[9.5, "9 o más: lo domina"], [7, "6 a 9: falla a veces"], [3, "menos de 6: se le resiste"], [null, `menos de ${MINIMAS} respuestas: no cuenta`]]
  .map(([nota, texto]) => h("span", {}, h(`span.luz.${luzDe(nota)}`, { ariaHidden: "true" }), texto)),
  h("span", {}, h("span.luz.toca", { ariaHidden: "true" }), "hoy toca repasarlo"));

// A quién le toca repasar hoy y qué, con lo que contesta repasos_de_la_clase: { codigo: [reglas] }.
export const repasosDeHoy = (filas, ahora = Date.now()) => Object.fromEntries(filas.map((f) => [f.codigo, paraRepasar(f.superadas, crearMemoria(f.respuestas), ahora)]));

// `filas`: lo que contesta dominio_por_concepto. `nombre`: cómo se enseña cada alumno. `repasos`: lo que da repasosDeHoy.
// `alReves`: las columnas, del tema más alto al acorde. Solo cambia el orden: las notas y las medias son las mismas.
export function semaforo(alumnos, filas, nombre, repasos = {}, conReglas = true, alReves = false) {
  // La melodía aún está en preparación: sus columnas salen cuando alguien la practica.
  let bloques = BLOQUES.filter(([titulo, c]) => titulo === "Sintaxis armónica" || (conReglas && (titulo !== "Melodía" || filas.some((f) => c.some(([id]) => id === f.concepto)))));
  if (alReves) bloques = bloques.reverse().map(([titulo, c]) => [titulo, [...c].reverse()]);
  const conceptos = bloques.flatMap(([, c]) => c);
  const porColumnas = (hacer) => bloques.flatMap(([, c]) => c.map((x, i) => hacer(x, i ? "" : ".primera")));
  const suyos = (a) => repasos[a.codigo] ?? [], conRepaso = alumnos.filter((a) => suyos(a).length).length;
  const de = new Map(filas.map((f) => [`${f.codigo} ${f.concepto}`, f]));
  const notaDe = (a, c) => { const f = de.get(`${a.codigo} ${c}`); return f && f.respuestas >= MINIMAS ? Number(f.nota) : null; };
  const conNota = (notas) => notas.filter((n) => n !== null);
  // La media de un alumno es la de sus conceptos, todos por igual: practicar mucho lo fácil no la sube.
  const suyas = new Map(alumnos.map((a) => [a, conNota(conceptos.map(([c]) => notaDe(a, c)))]));
  const deTodos = media([...suyas.values()].map(media).filter((n) => n !== null));
  return h("div.ancha.cuadro-de-luces", {}, h("table", {},
    h("thead", {},
      h("tr", {}, h("th.nombre", { rowSpan: 2, scope: "col" }, "Alumno"), h("th", { rowSpan: 2, scope: "col" }, "Media"), h("th", { rowSpan: 2, scope: "col", title: "Repasos: cuántas reglas le toca repasar hoy" }, "Rep."), bloques.map(([titulo, c]) => h("th.grupo", { colSpan: c.length, scope: "colgroup" }, titulo))),
      h("tr", {}, porColumnas(([, corto, largo, tema], borde) => h(`th${borde}`, { scope: "col", title: largo }, h("span", {}, corto), tema && h("b", {}, tema)))),
      h("tr.clase-entera", {}, h("th.nombre", { scope: "row" }, "Media de la clase"), celda(deTodos, "Media de todos"), h("td.repasos", { title: `Alumnos con algo que repasar hoy: ${conRepaso}` }, conRepaso || ""), porColumnas(([id, , largo], borde) => {
        const notas = conNota(alumnos.map((a) => notaDe(a, id)));
        return celda(media(notas), `${largo}. Media de ${notas.length} alumnos`, borde);
      }))),
    h("tbody", {}, alumnos.map((a) => h("tr", {}, h("th.nombre", { scope: "row" }, nombre(a)), celda(media(suyas.get(a)), `Media de ${suyas.get(a).length} de ${conceptos.length} conceptos`), h("td.repasos", { title: suyos(a).map((t) => REGLAS[t].titulo).join(", ") || "Nada que repasar hoy" }, suyos(a).length || ""), porColumnas(([id, , largo], borde) => {
      const f = de.get(`${a.codigo} ${id}`);
      const toca = suyos(a).includes(id);
      return celda(notaDe(a, id), `${largo}. ${f ? `${f.respuestas} respuestas` : "Sin practicar"}${toca ? ". Hoy le toca repasarlo" : ""}`, borde, toca);
    }))))));
}
