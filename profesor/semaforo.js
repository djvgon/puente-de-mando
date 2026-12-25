// El semáforo: alumnos en filas, conceptos en columnas y, en cada cruce, cómo lleva ese alumno ese concepto.
// Los alumnos van en filas porque son más que los conceptos y sus nombres se leen mejor en horizontal.
import { CONCEPTOS as REGLAS, TODOS } from "../reglas/catalogo.js";
import { TEMAS } from "../reglas/fichas.js";
import { crearMemoria, luzDe, MINIMAS, paraRepasar } from "../reglas/repaso.js";
import { coma, h } from "./piezas.js";

const CORTOS = { incompleto: "Incompleto", alienigena: "Alienígena", tesitura: "Tesitura", distancia: "Distancia", cruce: "Cruces", unisono: "Unísono", comunes: "Comunes", cercanas: "Cercanas", contrario: "Contrario", tendenciales: "Tendenciales", seguidas: "Seguidas", directas: "Directas", reposo: "Final", culminante: "Cima", menor: "Menor", saltos: "Saltos", extremas: "Extremos" };
// Todo el curso, tenga ya cuestionarios o no: [concepto, cabecera, nombre entero]. Sin concepto, está en preparación.
const BLOQUES = [["Lenguaje musical", ["1", "2", "3"].map((n) => [null, n, `Tema ${n}`])],
  // Las reglas de escritura, por grupos, para que se encuentren antes (Diego).
  ...[["Acorde", "Y"], ["Reglas XS", "XS"], ["Reglas XN", "XN"], ["Melodía", "M"]].map(([titulo, f]) => [titulo, TODOS.filter((t) => REGLAS[t].familia === f).map((t) => [t, CORTOS[t], REGLAS[t].titulo])]),
  ["Sintaxis armónica", TEMAS.map(([l, nombre]) => [l, l.slice(2), `Tema ${l.slice(2)}: ${nombre}`])]];
const CONCEPTOS = BLOQUES.flatMap(([, c]) => c).filter(([id]) => id);

const media = (notas) => (notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null);
const dicha = (nota) => coma(nota.toFixed(1)).replace(",0", "");
const celda = (nota, titulo, clase = "", toca = false) => h(`td.luz.${luzDe(nota)}${clase}${toca ? ".toca" : ""}`, { title: titulo }, nota === null ? "" : dicha(nota));

const pendiente = (largo, borde) => h(`td.aun-no${borde}`, { title: `${largo}: en preparación` });
const porColumnas = (hacer) => BLOQUES.flatMap(([, c]) => c.map((x, i) => hacer(x, i ? "" : ".primera")));

export const leyenda = () => h("p.leyenda", {}, [[9.5, "9 o más: lo domina"], [7, "de 6 a 9: falla a veces"], [3, "menos de 6: se le resiste"], [null, `menos de ${MINIMAS} respuestas: no cuenta en las medias`]]
  .map(([nota, texto]) => h("span", {}, h(`span.luz.${luzDe(nota)}`, { ariaHidden: "true" }), texto)),
  h("span", {}, h("span.luz.aun-no", { ariaHidden: "true" }), "en preparación"),
  h("span", {}, h("span.luz.toca", { ariaHidden: "true" }), "hoy le toca repasarlo"));

// A quién le toca repasar hoy y qué, con lo que contesta repasos_de_la_clase: { codigo: [reglas] }.
export const repasosDeHoy = (filas, ahora = Date.now()) => Object.fromEntries(filas.map((f) => [f.codigo, paraRepasar(f.superadas, crearMemoria(f.respuestas), ahora)]));

// `filas`: lo que contesta dominio_por_concepto. `nombre`: cómo se enseña cada alumno. `repasos`: lo que da repasosDeHoy.
export function semaforo(alumnos, filas, nombre, repasos = {}) {
  const suyos = (a) => repasos[a.codigo] ?? [], conRepaso = alumnos.filter((a) => suyos(a).length).length;
  const de = new Map(filas.map((f) => [`${f.codigo} ${f.concepto}`, f]));
  const notaDe = (a, c) => { const f = de.get(`${a.codigo} ${c}`); return f && f.respuestas >= MINIMAS ? Number(f.nota) : null; };
  const conNota = (notas) => notas.filter((n) => n !== null);
  // La media de un alumno es la de sus conceptos, todos por igual: practicar mucho lo fácil no la sube.
  const suyas = new Map(alumnos.map((a) => [a, conNota(CONCEPTOS.map(([c]) => notaDe(a, c)))]));
  const deTodos = media([...suyas.values()].map(media).filter((n) => n !== null));
  return h("div.ancha.cuadro-de-luces", {}, h("table", {},
    h("thead", {},
      h("tr", {}, h("th.nombre", { rowSpan: 2, scope: "col" }, "Alumno"), h("th", { rowSpan: 2, scope: "col" }, "Media"), h("th", { rowSpan: 2, scope: "col", title: "Reglas que le toca repasar hoy" }, "Repasos hoy"), BLOQUES.map(([titulo, c]) => h("th.grupo", { colSpan: c.length, scope: "colgroup" }, titulo))),
      h("tr", {}, porColumnas(([id, corto, largo], borde) => h(`th${borde}${id ? "" : ".aun-no"}`, { scope: "col", title: id ? largo : `${largo} (en preparación)` }, corto.length > 2 ? h("span", {}, corto) : corto))),
      h("tr.clase-entera", {}, h("th.nombre", { scope: "row" }, "Media de la clase"), celda(deTodos, "Media de todos"), h("td.repasos", { title: `Alumnos con algo que repasar hoy: ${conRepaso}` }, conRepaso ? `${conRepaso} al.` : ""), porColumnas(([id, , largo], borde) => {
        if (!id) return pendiente(largo, borde);
        const notas = conNota(alumnos.map((a) => notaDe(a, id)));
        return celda(media(notas), `${largo}. Media de ${notas.length} alumnos`, borde);
      }))),
    h("tbody", {}, alumnos.map((a) => h("tr", {}, h("th.nombre", { scope: "row" }, nombre(a)), celda(media(suyas.get(a)), `Media de ${suyas.get(a).length} de ${CONCEPTOS.length} conceptos`), h("td.repasos", { title: suyos(a).map((t) => REGLAS[t].titulo).join(", ") || "Nada que repasar hoy" }, suyos(a).length || ""), porColumnas(([id, , largo], borde) => {
      if (!id) return pendiente(largo, borde);
      const f = de.get(`${a.codigo} ${id}`);
      const toca = suyos(a).includes(id);
      return celda(notaDe(a, id), `${largo}. ${f ? `${f.respuestas} respuestas` : "Sin practicar"}${toca ? ". Hoy le toca repasarlo" : ""}`, borde, toca);
    }))))));
}
