// La precisión en directo: aciertos a la primera entre lo contestado en la última hora. La hora la fija 011-precision.sql.
import { CONCEPTOS } from "../reglas/catalogo.js";
import { nombreFalla } from "./piezas.js";

const CUANTAS = 3;             // cosas que se enseñan de «lo que más se falla»
const MINIMO = 2;              // con un solo fallo en toda la clase no se dice nada

const porciento = (parte) => `${Math.round(100 * parte)} %`;
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const nombreDe = ({ que, modo, leccion }) => [CONCEPTOS[que]?.titulo ?? mayuscula(nombreFalla(que)), modo, leccion && `tema ${leccion.split("-")[1]}`].filter(Boolean).join(" · ");

// "82 % · 14 de 17": con pocas respuestas, el porcentaje solo engaña.
export const suPrecision = (x) => (x?.total ? `${porciento(x.aciertos / x.total)} · ${x.aciertos} de ${x.total}` : null);

// `suyos`: lo que contesta precision_ahora de los alumnos de un grupo. null si no han contestado nada.
export function deLaClase(suyos) {
  const con = suyos.filter((x) => x.total);
  if (!con.length) return null;
  const cosas = new Map();
  for (const x of con) for (const c of x.cosas) {
    const clave = JSON.stringify([c.que, c.modo, c.leccion]), y = cosas.get(clave) ?? { nombre: nombreDe(c), alumnos: 0, fallos: 0, veces: 0 };
    cosas.set(clave, { ...y, alumnos: y.alumnos + (c.fallos > 0), fallos: y.fallos + c.fallos, veces: y.veces + c.veces });
  }
  return {
    // Todos pesan lo mismo: quien contesta mucho no tapa a los demás.
    media: porciento(con.reduce((s, x) => s + x.aciertos / x.total, 0) / con.length),
    alumnos: con.length,
    // Primero lo que falla más gente, que es lo que interesa explicar a todos.
    fallado: [...cosas.values()].filter((c) => c.fallos >= MINIMO).sort((a, b) => b.alumnos - a.alumnos || b.fallos / b.veces - a.fallos / a.veces || a.nombre.localeCompare(b.nombre, "es")).slice(0, CUANTAS),
  };
}
