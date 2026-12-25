// Las fichas de fragmentos de Armonizar, que son la sintaxis armónica: un candado por tema y manera de practicarlo.
// Los códigos son los impresos en los QR del libro (f.html de Armonizar): no cambian nunca.
export const MODOS = [["Análisis", "Análisis", "cifrar"], ["Audición", "Audición", "audicion"], ["Bajo", "Armonización de bajo", "armonizar"], ["Soprano", "Armonización de soprano", "soprano"]];
export const TEMAS = [["A-5", "I, V y V7", "a31"], ["A-6", "I6, V6 y VII6", "a32"], ["A-7", "V7 en inversión", "a33"], ["A-8", "II, IV y II6", "a34"], ["A-9", "El 6/4 cadencial", "a35"],
  ["A-10", "El VI y el IV6", "a36"], ["A-11", "El II7", "a37"], ["A-12", "Otros usos del IV, el IV6 y el VI", "a38"], ["A-13", "La modulación al V", "a410"], ["A-14", "La modulación al relativo", "a411"]];

// `fichas`: [{ leccion, modo, nota, minimo }], con la mejor nota de cada una. `minimo` vacío: ese tema no lo tiene.
// La nota decide el color del candado, pero no se enseña (decisión de Diego).
export function cuadricula(fichas, candado) {
  const de = new Map(fichas.map((f) => [`${f.leccion} ${f.modo}`, f]));
  const casilla = ([leccion, , codigo], [, modo, tipo]) => {
    const f = de.get(`${leccion} ${modo}`), [color, dice] = !f ? ["gris", "sin hacer"] : !f.minimo || f.nota >= f.minimo ? ["verde", "superado"] : ["amarillo", "hecho, aún sin superar"];
    return `<td><a href="https://djvgon.github.io/armonizar/f.html?c=${codigo}-${tipo}" title="${modo}: ${dice}" aria-label="Tema ${leccion.slice(2)}, ${modo}: ${dice}">${candado(color)}</a></td>`;
  };
  const tabla = (temas) => `<table><thead><tr><th scope="col">Tema</th>${MODOS.map(([corto]) => `<th scope="col">${corto}</th>`).join("")}</tr></thead>
    <tbody>${temas.map((t) => `<tr><th scope="row"><b>${t[0].slice(2)}</b> ${t[1]}</th>${MODOS.map((m) => casilla(t, m)).join("")}</tr>`).join("")}</tbody></table>`;
  return `<div class="fichas">${tabla(TEMAS.slice(0, 5))}${tabla(TEMAS.slice(5))}</div>`;
}
