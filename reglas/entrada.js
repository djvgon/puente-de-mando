// La entrada de cada práctica, igual en todas: arriba, sobre papel, la música (un ejemplo ya contestado, que dice de qué va);
// abajo, sobre oscuro, el juego (cómo se abre el candado), sin apenas texto. El estudiante no lee: mira y prueba (Diego, 26 y 31-XII-2026).
const respuesta = (textos) => textos.length ? `<p class="contestado"><span class="solo-oido">Respuesta: </span>${textos.map((t) => `<b>${t}</b>`).join("")}</p>` : "";

// Las preguntas, que se llenan solas una vez: con los aciertos que hacen falta, y los fallos que se perdonan en rojo, se abre el candado.
// Enseña lo que antes decía una frase; esa frase sigue ahí para quien use un lector de pantalla.
const COMIENZO = 0.4, RITMO = 0.18, PRIMER_FALLO = 3;
export function camino(total, hacen, candados, frase) {
  const perdona = total - hacen, abre = (COMIENZO + total * RITMO + 0.4).toFixed(2);
  return `<div class="camino" role="img" aria-label="${frase}">${Array.from({ length: total }, (_, i) => `<i class="${i >= PRIMER_FALLO && i < PRIMER_FALLO + perdona ? "fallo" : ""}" style="--llega: ${(COMIENZO + i * RITMO).toFixed(2)}s"></i>`).join("")}
    <span class="meta" style="--llega: ${abre}s">${candados}<small>${hacen} de ${total}</small></span></div>`;
}
// Las vidas del monstruo, que se le van encendiendo: siempre empieza con todas, también si ya se le venció (Diego, 30-XII-2026).
export const vidas = (total, frase) => `<div class="camino" role="img" aria-label="${frase}">${Array.from({ length: total }, (_, i) => `<i class="fallo" style="--llega: ${(0.6 + i * 0.07).toFixed(2)}s"></i>`).join("")}<small>${total} vidas</small></div>`;

// `muestra`: el dibujo contestado. `pregunta`: lo que se pregunta. `juego`: el camino o las vidas. `regla`: el texto, plegado, para quien quiera leerlo.
export const entrada = ({ titulo, candado, pregunta, muestra, contestado = [], regla = "", marca = "", juego, boton, clase = "" }) => `<div class="llegada ${clase}">
  <div class="musica-va"><h2>${candado}${titulo}</h2><p class="pregunta-va">${pregunta}</p><div class="muestra-va">${muestra}${respuesta(contestado)}</div>${regla ? `<details class="regla-va"><summary>Leer la regla</summary>${regla}</details>` : ""}</div>
  <div class="juego-va">${juego}${boton}${marca ? `<p class="marca">${marca}</p>` : ""}</div></div>`;
