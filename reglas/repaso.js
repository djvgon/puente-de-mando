// El repaso espaciado. De lo que se ha contestado sale qué regla toca hoy: lo que se falla, ya; lo que se
// domina, cada vez más tarde. No guarda nada: se rehace entero a partir del historial.
import { conceptoDe, TODOS } from "./catalogo.js";

const DIA = 86400000;
export const DESCANSO = [0, 1, 3, 7, 16, 35];      // días hasta el siguiente repaso, según el nivel
const SEGUIDAS = [3, 2, 2, 2, 2, 2];               // aciertos seguidos para subir desde cada nivel

// Ver un error donde no lo hay es no dominar la regla que se ha marcado. En un enlace correcto solo se señalan las tendenciales.
export const reglaDe = ({ tipo, marcada, senaladas = true }) => (tipo !== "correcto" ? conceptoDe(tipo) : marcada !== "correcto" ? conceptoDe(marcada) : senaladas ? null : "tendenciales");

// Acertar es decir qué falla y, donde se pide, señalar además las voces.
export const acertada = ({ tipo, marcada, senaladas = true }) => tipo === marcada && senaladas;

// `respuestas`: [{ tipo, marcada, cuando }], de la más antigua a la más reciente.
export function crearMemoria(respuestas = []) {
  const reglas = Object.fromEntries(TODOS.map((t) => [t, { nivel: 0, seguidas: 0, vence: null }]));
  const memoria = {
    reglas,
    apuntar(r) {
      const e = reglas[reglaDe(r)], cuando = +new Date(r.cuando);
      if (!e) return;
      if (!acertada(r)) Object.assign(e, { nivel: 0, seguidas: 0, vence: cuando });
      else if (e.vence === null || cuando >= e.vence) {           // acertar antes de que toque no cuenta: es memoria reciente
        if (++e.seguidas < SEGUIDAS[e.nivel]) return;
        const nivel = Math.min(e.nivel + 1, DESCANSO.length - 1);
        Object.assign(e, { nivel, seguidas: 0, vence: cuando + DESCANSO[nivel] * DIA });
      }
    },
    // ¿Toca hoy? Lo que nunca ha salido no «toca»: aún no se ha empezado.
    toca: (t, ahora) => reglas[t].vence !== null && reglas[t].vence <= ahora,
  };
  for (const r of respuestas) memoria.apuntar(r);
  return memoria;
}

// Lo que toca repasar: de las reglas ya superadas, las que han vencido. Lo usan la página del estudiante y la vista de profesor.
export const paraRepasar = (superadas, memoria, ahora) => TODOS.filter((t) => superadas.includes(t) && memoria.toca(t, ahora));

// Cómo se lleva cada regla, de 0 a 10. Es una media en la que lo reciente pesa más: la última respuesta cuenta 1 y cada
// una hacia atrás, un 10 % menos que la siguiente. Hacia la séptima, la mitad; hacia la vigésima, casi nada. Se mira el orden y
// no el calendario: unas vacaciones no suben ni bajan a nadie. El registro hace la misma cuenta (dominio_por_concepto).
const PESO = 0.9, ULTIMAS = 10;
export const MINIMAS = 5;              // con menos respuestas no se puede decir nada
export function dominio(respuestas, t) {
  const suyas = respuestas.filter((r) => reglaDe(r) === t).map(acertada).reverse();
  let suma = 0, pesos = 0;
  suyas.forEach((bien, i) => { suma += bien * PESO ** i; pesos += PESO ** i; });
  return { nota: suyas.length < MINIMAS ? null : Math.round((100 * suma) / pesos) / 10, respuestas: suyas.length, ultimas: suyas.slice(0, ULTIMAS).filter(Boolean).length };
}
export const luzDe = (nota) => (nota === null ? "gris" : nota >= 8.95 ? "verde" : nota >= 5.95 ? "ambar" : "rojo");
// Las diez últimas respuestas: diez puntos, llenos los aciertos.
export const barra = (llenos, luz) => `<span class="barra ${luz}" aria-hidden="true">${Array.from({ length: ULTIMAS }, (_, i) => `<i class="${i < llenos ? "si" : ""}"></i>`).join("")}</span>`;
