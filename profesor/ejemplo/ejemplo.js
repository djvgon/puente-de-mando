// Las mismas pantallas, contestadas con lo que grabó pruebas/grabar-ejemplo.mjs en vez de con la base de datos.
import { montar } from "../vista.js";

const { ahora, lista, respuestas } = await (await fetch("grabado.json")).json();
montar(document.getElementById("pagina"), {
  ahora: () => new Date(ahora),
  async pedir(ruta, cuerpo) {
    const r = respuestas[cuerpo ? `${ruta} ${JSON.stringify(cuerpo)}` : ruta];
    if (r === undefined) throw Object.assign(new Error("Esto es un ejemplo: aquí no se cambia nada."), { motivo: "ejemplo" });
    return structuredClone(r);
  },
}, { nombre: "Diego", salir: null, ejemplo: { lista } });
