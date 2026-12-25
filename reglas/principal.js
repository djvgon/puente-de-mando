import { crearPuente } from "../pieza/1.0.0/puente.js";
import { montar } from "./cuestionarios.js";

const promesa = crearPuente({ aplicacion: "reglas", version: "1", configuracion: globalThis.CONFIGURACION_DE_PRUEBAS });
promesa.then((p) => { globalThis.puente = p; }, () => {});
montar({ cabecera: document.querySelector("#cabecera"), pagina: document.querySelector("#pagina"), reglas: document.querySelector("#reglas"), barra: document.querySelector("#barra"), promesa });
