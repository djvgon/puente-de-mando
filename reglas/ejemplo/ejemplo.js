// El ejemplo: las mismas pantallas, con un registro de mentira que vive en el navegador y una clase inventada.
import { ponerBarra } from "../../pieza/1.0.0/barra.js";
import { h } from "../../profesor/piezas.js";
import { leyenda, semaforo } from "../../profesor/semaforo.js";
import { CONCEPTOS, GRUPOS, TODOS } from "../catalogo.js";
import { montar, SENALAR } from "../cuestionarios.js";
import { MODOS, TEMAS } from "../fichas.js";
import { crearMemoria, dominio, paraRepasar } from "../repaso.js";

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
const app = montar({ cabecera: $("cabecera"), pagina: $("pagina"), reglas: $("reglas"), barra: $("barra"), promesa: Promise.resolve(puente), ahora, senalar: ["distancia", ...SENALAR] });

// `como`: aciertos de las diez últimas de cada regla.
const historial = (como, hace) => TODOS.flatMap((c, i) => Array.from({ length: (como[i] ?? null) === null ? 0 : 10 }, (_, k) => { const t = CONCEPTOS[c].tipos[k % CONCEPTOS[c].tipos.length]; return { tipo: t, marcada: k < 10 - como[i] ? "correcto" : t, cuando: ahora() - hace * DIA + (i * 10 + k) * 60000 }; }));
const cuestionarios = (mejores) => Object.fromEntries(TODOS.flatMap((c, i) => (mejores[i] ? [[CONCEPTOS[c].familia === "XN" ? `${c}-${CONCEPTOS[c].texturas?.[0] ?? "piano"}` : c, { mejor: mejores[i], total: 10 }]] : [])));
const FICHAS = [["A-5", 9.4, 8.1, 7.5, 6.8], ["A-6", 8.2, null, 6.3, 5.1], ["A-7", 9.2, null, 7.8, null], ["A-8", 6.5, null, null, null]].flatMap(([leccion, ...notas]) =>
  notas.flatMap((nota, i) => (nota === null ? [] : [{ leccion, modo: MODOS[i][1], nota, minimo: ["A-5", "A-6"].includes(leccion) ? 6 : 9 }])));
const irA = (datos) => { if (!e.dentro) cambiar({ dentro: true, alumno: true, nombre: "Estudiante de ejemplo" }); mostrar(false); history.replaceState(null, "", "#inicio"); app.poner(datos); };
$("cero").onclick = () => { desfase = 0; irA({ respuestas: [], marcas: {} }); };
$("mitad").onclick = () => irA({ respuestas: historial([10, 9, 4, 7, null, null], 2), marcas: cuestionarios([10, 9, 6, 8]), fichas: FICHAS });
// Los dos mandos siguientes van sobre el grupo por el que se vaya: abrir sus candados y vencer a su monstruo.
function avanzar(vencer) {
  const claves = ["Y", "XS", "M", "XN"], marcas = app.datos.marcas, va = claves.findIndex((f) => !(marcas[GRUPOS[f].jefe]?.mejor >= 14)), hasta = claves.slice(0, va < 0 ? claves.length : va + 1);
  const nuevas = Object.fromEntries(hasta.flatMap((f, i) => [...GRUPOS[f].candados.map((id) => [id, { mejor: 9, total: 10 }]), ...(vencer || i < hasta.length - 1 || va < 0 ? [[GRUPOS[f].jefe, { mejor: 14, total: 15 }]] : [])]));
  irA({ respuestas: historial(TODOS.map((c, i) => (hasta.includes(CONCEPTOS[c].familia) ? [10, 9, 9, 8, 10, 10, 9, 10, 9, 8, 9, 10, 10, 9, 8, 9, 10, 9][i] : null)), 0.1), marcas: nuevas, fichas: FICHAS });
}
$("seis").onclick = () => avanzar(false);
$("vencido").onclick = () => avanzar(true);
$("dia").onclick = () => { desfase += 3 * DIA; mostrar(false); history.replaceState(null, "", "#inicio"); app.abrir(); };

// La clase del profesor. La última fila es lo que se haya hecho en este ejemplo.
const NOMBRES = { A3: ["Alba", "Bruno", "Celia", "David", "Emma", "Félix", "Gala", "Héctor", "Inés", "Jaime"], A4: ["Karen", "Lucas", "Marta", "Néstor", "Olga", "Pablo", "Rita", "Saúl"] };
const TEMAS_VISTOS = { A3: 5, A4: 11 }, DIFICIL = { distancia: 1.8, tesitura: 1, "A-8": 1.4, "A-10": 1.6, "A-19": 2.2 };
let semilla = 7;
const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const CLASE = Object.entries(NOMBRES).flatMap(([curso, nombres]) => nombres.map((n) => ({ codigo: n, nombre: `${n} de Mentira`, curso })));
const FILAS = CLASE.flatMap(({ codigo, curso }, i) => {
  const talento = 6 + 4 * azar(), hasta = 0.55 + azar() * 0.6;
  return [...TODOS, ...TEMAS.slice(0, TEMAS_VISTOS[curso]).map(([l]) => l)].flatMap((concepto, k, todos) => (i % 9 === 5 ? k > 1 : (k % 6) / 6 > hasta || (k > 5 && k / todos.length > hasta)) ? []
    : [{ codigo, concepto, nota: Math.max(1.5, Math.min(10, talento + 2.4 * azar() - (DIFICIL[concepto] ?? 0))), respuestas: 5 + Math.floor(azar() * 30) }]);
});
// Los repasos de la clase: solo de lo que cada cual lleva bien, que es lo que habría superado.
const REPASOS = Object.fromEntries(CLASE.map(({ codigo }, i) => [codigo, FILAS.filter((f, k) => f.codigo === codigo && TODOS.includes(f.concepto) && f.nota >= 7 && i % 3 !== 1 && k % 4 === 0).map((f) => f.concepto)]));
function repasosPropios() {
  const { respuestas, marcas } = app.datos;
  return paraRepasar(TODOS.filter((t) => [t, `${t}-piano`, `${t}-coro`].some((id) => marcas[id]?.mejor >= 9)), crearMemoria(respuestas), ahora());
}
function filasPropias() {
  const { respuestas, fichas } = app.datos;
  return [...TODOS.map((t) => { const d = dominio(respuestas, t); return { codigo: "tu", concepto: t, nota: d.nota, respuestas: d.respuestas }; }).filter((f) => f.respuestas),
    ...fichas.filter((f) => f.modo === "Análisis").map((f) => ({ codigo: "tu", concepto: f.leccion, nota: f.nota, respuestas: 10 }))];
}
let cursoVisto = "todos";
function mostrar(profesor) {
  $("profesor").hidden = !profesor; $("estudiante").hidden = profesor;
  $("ver").textContent = profesor ? "Ver como estudiante" : "Ver como profesor";
  if (!profesor) return;
  const alumnos = [...CLASE, { codigo: "tu", nombre: "Tú, en este ejemplo", curso: "A3" }].filter((a) => ["todos", a.curso].includes(cursoVisto));
  $("profesor").replaceChildren(h("header", {}, h("div.corcheas-y-menu", {}, h("span.corcheas"), h("nav.pestanas", {}, h("a", { ariaCurrent: "page", href: "#profesor", onclick: (x) => x.preventDefault() }, "Semáforo"))), h("div.banda", {}, h("h1", {}, "Semáforo"))), h("div.dentro", {},
    h("label", {}, "Curso ", h("select", { onchange: (x) => { cursoVisto = x.target.value; mostrar(true); } }, [["todos", "Todos"], ["A3", "A3"], ["A4", "A4"]].map(([v, t]) => h("option", { value: v, selected: v === cursoVisto }, t)))),
    leyenda(), semaforo(alumnos, [...FILAS, ...filasPropias()], (a) => a.nombre, { ...REPASOS, tu: repasosPropios() }),
    h("p", {}, "De 0 a 10. Lo reciente pesa más: la última respuesta cuenta entera y cada una hacia atrás, un 10 % menos. En las fichas de Armonizar se mira el primer intento de cada ejercicio. El borde morado es lo que hoy le toca repasar, de las reglas de escritura ya superadas: lo mismo que ve cada alumno al entrar.")));
}
$("ver").onclick = () => { mostrar($("profesor").hidden); scrollTo(0, 0); };
