// El semáforo de los cuestionarios de reglas: qué regla domina cada alumno y cuál se le resiste.
import { ERRORES, TIPOS } from "../reglas/acordes.js";
import { luzDe, ULTIMAS } from "../reglas/repaso.js";
import { h, cuantos } from "./piezas.js";

const LUCES = { verde: "La domina: 9 o 10 de cada 10", ambar: "Falla a veces: de 6 a 8", rojo: "Se le resiste: menos de 6", gris: "Menos de 5 respuestas" };
const abierta = (p) => !!p && p.mejor >= Math.ceil(p.total * 0.9);
const barra = (aciertos, luz) => h(`span.barra.${luz}`, { ariaHidden: "true" }, Array.from({ length: ULTIMAS }, (_, i) => h(i < aciertos ? "i.si" : "i")));

export const leyenda = () => h("p.leyenda", {}, Object.entries(LUCES).map(([luz, texto]) => h("span", {}, h(`span.barra.${luz}`, { ariaHidden: "true" }, h("i.si"), h("i.si"), h("i.si")), texto)));

// `filas`: lo que contesta semaforo_de_reglas. `nombre`: cómo se enseña cada alumno.
export function semaforo(alumnos, filas, nombre) {
  const de = new Map(filas.map((f) => [f.codigo, f]));
  const cuantosEn = (t, luz) => alumnos.filter((a) => luzDe(de.get(a.codigo)?.reglas[t]) === luz).length;
  const peor = ERRORES.map((t) => [t, cuantosEn(t, "rojo")]).sort((a, b) => b[1] - a[1])[0];
  return [
    peor[1] > 0 && h("p", {}, "La que más se resiste: ", h("strong", {}, TIPOS[peor[0]].titulo), `, en rojo para ${cuantos(peor[1], "alumno", "alumnos")}.`),
    h("div.ancha", {}, h("table.semaforo", {}, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Alumno"), ERRORES.map((t) => h("th", { scope: "col" }, TIPOS[t].titulo)), h("th", { scope: "col" }, "Candados"), h("th", { scope: "col" }, "Monstruo"))),
      h("tbody", {}, alumnos.map((a) => {
        const f = de.get(a.codigo), jefe = f?.practicas.jefe;
        return h("tr", {}, h("th", { scope: "row" }, nombre(a)), ERRORES.map((t) => { const r = f?.reglas[t], luz = luzDe(r); return h("td", { title: LUCES[luz] }, barra(r?.aciertos ?? 0, luz), h("small", {}, r ? `${r.aciertos} de ${r.de}` : "sin practicar")); }),
          h("td", {}, `${ERRORES.filter((t) => abierta(f?.practicas[t])).length} de 6`), h("td", {}, abierta(jefe) ? "Vencido" : jefe ? `${jefe.mejor} de ${jefe.total}` : "—"));
      })))),
  ];
}
