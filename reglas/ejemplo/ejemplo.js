// El ejemplo: las mismas pantallas, con un registro de mentira que vive en el navegador y una clase inventada.
import { ponerBarra } from "../../pieza/1.0.0/barra.js";
import { h } from "../../profesor/piezas.js";
import { leyenda, semaforo } from "../../profesor/semaforo.js";
import { ERRORES } from "../acordes.js";
import { montar } from "../cuestionarios.js";
import { MODOS } from "../fichas.js";
import { reglaDe } from "../repaso.js";

const DIA = 86400000, $ = (id) => document.getElementById(id);
let desfase = 0;
const ahora = () => Date.now() + desfase;

// Se entra como en la página de verdad, pero vale cualquier correo y cualquier código.
let e = { dentro: false, alumno: false, profesor: false, nombre: null, enPuerta: false, motivo: null, detalle: null, paso: "correo", pendientes: 0, apartados: 0, guardado: "al_dia" };
const oyentes = new Set(), cambiar = (mas) => { e = { ...e, ...mas }; for (const f of oyentes) f(e); };
const puente = {
  get estado() { return e; },
  alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); },
  get formulario() {
    return e.paso === "correo" ? { texto: null, boton: "Enviarme el código", otras: [], campos: [{ nombre: "correo", tipo: "email", rotulo: "Correo del centro (aquí vale cualquiera)", valor: "ejemplo@alu.murciaeduca.es" }] }
      : { texto: "En la página de verdad llega un código al correo. Aquí vale cualquiera.", boton: "Entrar", otras: [], campos: [{ nombre: "codigo", tipo: "text", rotulo: "Código de seis cifras", teclado: "numeric", valor: "123456" }] };
  },
  async entrar() { cambiar(e.paso === "correo" ? { paso: "codigo" } : { dentro: true, alumno: true, nombre: "Estudiante de ejemplo" }); return e; },
  async salir() { cambiar({ dentro: false, alumno: false, nombre: null, paso: "correo" }); return { fuera: true, pendientes: 0 }; },
  ponerBarra: (elemento) => ponerBarra(puente, elemento),
  abrirFicha: () => ({ foto() {}, terminar() {} }),
  pedir: async () => ({ fin: "sin_sesion", datos: null }),          // lo guardado está en el propio navegador
};
const app = montar({ pagina: $("pagina"), reglas: $("reglas"), barra: $("barra"), promesa: Promise.resolve(puente), ahora });

// `como`: aciertos de las diez últimas de cada regla.
const historial = (como, hace) => ERRORES.flatMap((t, i) => Array.from({ length: como[i] === null ? 0 : 10 }, (_, k) => ({ tipo: t, marcada: k < 10 - como[i] ? "correcto" : t, cuando: ahora() - hace * DIA + (i * 10 + k) * 60000 })));
const cuestionarios = (mejores) => Object.fromEntries(ERRORES.flatMap((t, i) => (mejores[i] ? [[t, { mejor: mejores[i], total: 15 }]] : [])));
const FICHAS = [["A-5", 9.4, 8.1, 7.5, 6.8], ["A-6", 8.2, null, 6.3, 5.1], ["A-7", 9.2, null, 7.8, null], ["A-8", 6.5, null, null, null]].flatMap(([leccion, ...notas]) =>
  notas.flatMap((nota, i) => (nota === null ? [] : [{ leccion, modo: MODOS[i][1], nota, minimo: ["A-5", "A-6"].includes(leccion) ? 6 : 9 }])));
const irA = (datos) => { if (!e.dentro) cambiar({ dentro: true, alumno: true, nombre: "Estudiante de ejemplo" }); mostrar(false); history.replaceState(null, "", "#inicio"); app.poner(datos); };
$("cero").onclick = () => { desfase = 0; irA({ respuestas: [], marcas: {} }); };
$("mitad").onclick = () => irA({ respuestas: historial([10, 9, 5, 7, null, null], 2), marcas: cuestionarios([15, 14, 9, 12]), fichas: FICHAS });
$("seis").onclick = () => irA({ respuestas: historial([10, 9, 9, 8, 10, 10], 0.1), marcas: cuestionarios([15, 14, 14, 14, 15, 15]), fichas: FICHAS });
$("dia").onclick = () => { desfase += 3 * DIA; mostrar(false); history.replaceState(null, "", "#inicio"); app.abrir(); };

// La clase del profesor. La última fila es lo que se haya hecho en este ejemplo.
const CLASE = [["Alba", [10, 10, 9, 9, 10, 10], [15, 15, 14, 14, 15, 15], 18], ["Bruno", [9, 8, 5, 4, 9, 10], [14, 13, 9, 8, 14, 15]], ["Celia", [10, 9, 7, 5, 10, null], [15, 14, 12, 10, 15, 0]],
  ["David", [6, 4, null, null, null, null], [11, 8, 0, 0, 0, 0]], ["Emma", [10, 10, 9, 7, 9, 9], [15, 15, 14, 14, 14, 14], 15], ["Félix", [null, null, null, null, null, null], []]];
function filaPropia() {
  const { respuestas, marcas } = app.datos, reglas = {};
  for (const t of ERRORES) { const suyas = respuestas.filter((r) => reglaDe(r) === t).slice(-10); if (suyas.length) reglas[t] = { aciertos: suyas.filter((r) => r.tipo === r.marcada).length, de: suyas.length }; }
  return { codigo: "tu", reglas, practicas: marcas };
}
function mostrar(profesor) {
  $("profesor").hidden = !profesor; $("estudiante").hidden = profesor;
  $("ver").textContent = profesor ? "Ver como estudiante" : "Ver como profesor";
  if (!profesor) return;
  const filas = [...CLASE.map(([codigo, como, mejores, jefe]) => ({ codigo, practicas: { ...cuestionarios(mejores), ...(jefe && { jefe: { mejor: jefe, total: 20 } }) },
    reglas: Object.fromEntries(ERRORES.flatMap((t, i) => (como[i] === null ? [] : [[t, { aciertos: como[i], de: 10 }]]))) })), filaPropia()];
  const alumnos = filas.map((f) => ({ codigo: f.codigo, nombre: f.codigo === "tu" ? "Tú, en este ejemplo" : `${f.codigo} de Mentira` }));
  $("profesor").replaceChildren(h("h2", {}, "Reglas de escritura"), h("p", {}, "Cuántas acierta cada alumno de sus diez últimas respuestas de cada regla. Ver un error donde no lo hay cuenta como fallo de la regla que ha marcado."), leyenda(),
    ...semaforo(alumnos, filas, (a) => a.nombre).filter(Boolean));
}
$("ver").onclick = () => { mostrar($("profesor").hidden); scrollTo(0, 0); };
