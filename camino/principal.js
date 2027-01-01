// Quién entra y qué se le enseña: el camino, si su grupo lo tiene abierto; si no, los cuestionarios de siempre.
import { crearPuente } from "../pieza/1.0.0/puente.js";
import { leer, poner } from "./camino.js";

const $ = (s) => document.querySelector(s), SIEMPRE = "../reglas/#inicio";
let quien = null, puesto = "", pidiendo = false, otra = false;

const enseñar = (camino) => { $("#cuerpo").hidden = $("#suelto").hidden = !camino; $("#aviso").hidden = camino; };
function avisar(texto, boton) {
  enseñar(false);
  const p = Object.assign(document.createElement("p"), { textContent: texto });
  p.setAttribute("role", "status");
  $("#aviso").replaceChildren(p, ...(boton ? [boton] : []));
}

// Lo último que se supo, para abrir enseguida y sin conexión. Su presencia le dice a ../reglas/ que esta persona tiene camino.
const llave = () => `camino-1.${quien}`;
const copia = () => { try { return JSON.parse(localStorage.getItem(llave())); } catch { return null; } };
const copiar = (x) => { try { x ? localStorage.setItem(llave(), JSON.stringify(x)) : localStorage.removeItem(llave()); } catch { /* igual */ } };

const aspecto = "armonizar";
const puente = await crearPuente({ aplicacion: "reglas", version: "camino-1", configuracion: globalThis.CONFIGURACION_DE_PRUEBAS }).catch((error) => { console.error(error); });
if (!puente) avisar("Ahora mismo no se puede abrir. Prueba otra vez dentro de un rato.");
else {
  globalThis.puente = puente;
  puente.ponerBarra($("#barra"), { aspecto });
  puente.alCambiar(alCambiar);
  alCambiar(puente.estado);
  // Al volver de un cuestionario o de una ficha, lo que se acabe de hacer.
  addEventListener("pageshow", (e) => { if (e.persisted) pedir(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pedir(); });
}

function alCambiar(e) {
  const es = e.dentro ? `${e.alumno ? "alumno" : "otro"}.${e.nombre}` : "nadie";
  if (es === quien) { if (e.alumno && !e.pendientes) pedir(); return; }
  quien = es; puesto = "";
  if (!e.dentro) return puerta();
  if (!e.alumno) return location.replace(SIEMPRE);
  const c = copia();
  if (c) pintar(c); else avisar("Abriendo…");
  pedir();
}
async function puerta() {
  enseñar(false);
  const caja = document.createElement("div");
  $("#aviso").replaceChildren(caja);
  if (await puente.ponerPuerta(caja, { aspecto }) === "sin_guardar") location.replace(SIEMPRE);
}
function pintar(c) {
  const texto = JSON.stringify(c);
  if (texto === puesto) return;
  puesto = texto;
  enseñar(true);
  poner(leer(c.progreso, c.camino));
}
async function pedir() {
  if (!puente.estado.alumno) return;
  if (pidiendo) { otra = true; return; }
  pidiendo = true;
  const de = quien;
  const [camino, progreso] = await Promise.all([puente.pedir("rpc/mi_camino", {}), puente.pedir("rpc/mi_progreso", {})]);
  pidiendo = false;
  if (de !== quien || otra) { otra = false; return pedir(); }
  // Su grupo no lo tiene abierto, o la base de datos todavía no sabe de caminos.
  if ((camino.fin === "bien" && !camino.datos) || (camino.fin === "rechazo" && camino.estado === 404)) { copiar(null); return location.replace(SIEMPRE); }
  if (camino.fin === "bien" && progreso.fin === "bien") {
    const c = { camino: camino.datos, progreso: { marcas: progreso.datos.marcas, fichas: progreso.datos.fichas } };
    copiar(c);
    return pintar(c);
  }
  if (puesto) return;                                  // se queda lo último que se supo
  const b = Object.assign(document.createElement("button"), { type: "button", className: "ir", textContent: "Probar otra vez", onclick: () => { avisar("Abriendo…"); pedir(); } });
  avisar(camino.fin === "sin_sesion" ? "Tu sesión se ha cerrado. Entra otra vez, aquí arriba." : "No hay conexión y este aparato todavía no tiene tu camino guardado.", b);
}
