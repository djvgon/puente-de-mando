// En cada grupo de A3, si sus alumnos tienen abierto el camino (../camino/), en qué tema empieza y por cuál va la clase.
import { h } from "./piezas.js";
import { INDICE } from "./indice/temas.js";

const CURSO = "A3", TEMAS = INDICE.find((x) => x.curso === CURSO).temas;       // el único curso con camino, de momento

export function mandoDelCamino(grupo, camino, rpc) {
  if (grupo.asignatura.trim().toUpperCase() !== CURSO) return null;
  const caja = h("div.mandos.camino-del-grupo"), dice = h("span", { role: "status" });
  let va = camino?.va ?? null, empieza = camino?.empieza ?? null;
  async function poner(nuevoEmpieza, nuevoVa, texto) {
    for (const x of caja.querySelectorAll("select, button")) x.disabled = true;
    dice.textContent = "Guardando…";
    try {
      await rpc("poner_camino", { p_grupo_id: grupo.id, p_empieza: nuevoEmpieza, p_va: nuevoVa });
      [empieza, va] = [nuevoEmpieza, nuevoVa];
      dice.textContent = texto;
    } catch (error) { dice.textContent = `No se ha guardado. ${error.message}`; }
    pintar();
  }
  const elegir = (rotulo, puesto, temas, alElegir) => h("label", {}, `${rotulo} `, h("select", { onchange: (e) => alElegir?.(Number(e.target.value)) },
    temas.map((t) => h("option", { value: t.n, selected: t.n === puesto }, `${t.n}. ${t.titulo}`))));
  function pintar() {
    if (va === null) {
      const tema = elegir("Camino cerrado. Abrirlo en el tema", TEMAS[0].n, TEMAS);
      caja.replaceChildren(tema, h("button", { type: "button", onclick: () => { const n = Number(tema.querySelector("select").value); poner(n, n, "Abierto: ya es lo primero que ven al entrar."); } }, "Abrir el camino"), dice);
    } else {
      caja.replaceChildren(
        elegir("Camino abierto. La clase va por el tema", va, TEMAS, (n) => poner(Math.min(empieza, n), n, "Guardado.")),
        elegir("Empieza en el", empieza, TEMAS.filter((t) => t.n <= va), (n) => poner(n, va, "Guardado.")),
        h("button", { type: "button", onclick: () => poner(null, null, "Cerrado: vuelven a entrar en las tres pestañas.") }, "Cerrar el camino"), dice);
    }
  }
  pintar();
  return caja;
}
