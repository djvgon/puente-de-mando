// Quién puede pasar. Esconder la página no protege nada, y no pretende hacerlo: quien no es el profesor
// no recibe ni un nombre porque la base de datos no se lo da.
import { crearPuente } from "../pieza/1.0.0/puente.js";
import { MOTIVOS } from "../pieza/1.0.0/barra.js";
import { h } from "./piezas.js";
import { montar } from "./vista.js";
import { crearAlmacen } from "./almacen.js";

const pagina = document.getElementById("pagina");
const puente = await crearPuente({ aplicacion: "profesor", version: "1",
  configuracion: globalThis.CONFIGURACION_DE_PRUEBAS ?? { metodo: "google" } });   // la cuenta de docente sí entra con Google
globalThis.puente = puente;

const fuente = {
  ahora: () => new Date(),
  async pedir(ruta, cuerpo) {
    const r = await puente.pedir(ruta, cuerpo);
    if (r.fin === "bien") return r.datos;
    throw Object.assign(new Error({ sin_sesion: "Tu sesión se ha cerrado. Pulsa «Salir» y vuelve a entrar.", red: "No hay conexión con la base de datos." }[r.fin]
      ?? r.datos?.message ?? "La base de datos ha contestado que no."), { motivo: r.datos?.details });
  },
};

let puesto = null, desmontar = null;
const salir = () => puente.salir({ aunqueQuede: true });

function pintar(e) {
  const que = e.profesor ? `profesor ${e.nombre}` : e.dentro ? `otro ${e.nombre}` : `fuera ${e.motivo} ${e.detalle}`;
  if (que === puesto) return;
  puesto = que;
  desmontar?.();
  desmontar = null;
  if (e.profesor) { desmontar = montar(pagina, fuente, { nombre: e.nombre, salir, almacen: crearAlmacen((f, cuerpo = {}) => fuente.pedir(`rpc/${f}`, cuerpo)) }); return; }
  pagina.replaceChildren(h("main.puerta", {}, h("h1", {}, "Vista de profesor"),
    e.dentro
      ? [h("p", {}, `Has entrado como ${e.nombre}. Esta página es solo para el profesor.`), h("button.principal", { type: "button", onclick: salir }, "Salir y entrar con otra cuenta")]
      : [e.motivo && h("p.mal", { role: "alert" }, MOTIVOS[e.motivo] ?? "", " ", e.detalle ?? ""), formulario()]));
}
function formulario() {
  const { boton, campos } = puente.formulario;
  const b = h("button.principal", {}, boton);
  return h("form", { onsubmit: async (ev) => {
    ev.preventDefault();
    b.disabled = true;
    await puente.entrar(Object.fromEntries(new FormData(ev.target)));
    b.disabled = false;
  } }, campos.map((c) => h("label", {}, c.rotulo, h("input", { name: c.nombre, type: c.tipo, autocomplete: c.autocompletar, required: true }))), b);
}
puente.alCambiar(pintar);
pintar(puente.estado);
