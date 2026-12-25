// El repaso espaciado. De lo que se ha contestado sale qué regla toca hoy: lo que se falla, ya; lo que se
// domina, cada vez más tarde. No guarda nada: se rehace entero a partir del historial.
import { ERRORES } from "./acordes.js";

const DIA = 86400000;
export const DESCANSO = [0, 1, 3, 7, 16, 35];      // días hasta el siguiente repaso, según el nivel
const SEGUIDAS = [3, 2, 2, 2, 2, 2];               // aciertos seguidos para subir desde cada nivel

// Ver un error donde no lo hay es no dominar la regla que se ha marcado.
export const reglaDe = ({ tipo, marcada }) => (tipo !== "correcto" ? tipo : marcada !== "correcto" ? marcada : null);

// `respuestas`: [{ tipo, marcada, cuando }], de la más antigua a la más reciente.
export function crearMemoria(respuestas = []) {
  const reglas = Object.fromEntries(ERRORES.map((t) => [t, { nivel: 0, seguidas: 0, vence: null }]));
  const memoria = {
    reglas,
    apuntar(r) {
      const e = reglas[reglaDe(r)], cuando = +new Date(r.cuando);
      if (!e) return;
      if (r.tipo !== r.marcada) Object.assign(e, { nivel: 0, seguidas: 0, vence: cuando });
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

// Los puntos: tantos como respuestas, llenos los aciertos.
export const barra = (u, luz) => `<span class="barra ${luz}" aria-hidden="true">${Array.from({ length: ULTIMAS }, (_, i) => `<i class="${i < u.aciertos ? "si" : ""}"></i>`).join("")}</span>`;

// Cómo se lleva cada regla: qué parte se acierta de las diez últimas respuestas de cada regla. Lo ven el estudiante, solo el suyo,
// y el profesor, el de todos; el registro cuenta igual (semaforo_de_reglas).
export const ULTIMAS = 10, MINIMAS = 5;       // con menos de cinco respuestas no se puede decir nada
export function luzDe(regla) {
  if (!regla || regla.de < MINIMAS) return "gris";
  const parte = regla.aciertos / regla.de;
  return parte >= 0.9 ? "verde" : parte >= 0.6 ? "ambar" : "rojo";
}
export const ultimas = (respuestas, t) => {
  const suyas = respuestas.filter((r) => reglaDe(r) === t).slice(-ULTIMAS);
  return { aciertos: suyas.filter((r) => r.tipo === r.marcada).length, de: suyas.length };
};
