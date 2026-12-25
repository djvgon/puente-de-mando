// Qué acorde sale después. Lo que toca repasar sale más, y lo que se falla, hasta acertarlo tres veces seguidas.
import { banco, ERRORES } from "./acordes.js";
import { acertada, crearMemoria } from "./repaso.js";

const INSISTIR = 4, SIN_QUINTA = 0.25;   // de los acordes correctos, cuántos salen sin la quinta
const alguno = (lista, azar) => lista[Math.floor(azar() * lista.length)];
function porPeso(lista, peso, azar) {
  let x = azar() * lista.reduce((a, e) => a + peso(e), 0);
  return lista.find((e) => (x -= peso(e)) < 0) ?? lista.at(-1);
}

// `tipos`: las reglas de la práctica. `repasos`: reglas ya superadas que se mezclan, en ese orden, una vez cada una.
export function crearPractica({ tipos = ERRORES, total = 15, repasos = [], memoria = crearMemoria(), azar = Math.random, ahora = Date.now }) {
  const vistos = new Set(), veces = {}, respuestas = [];
  let correctosPorSalir = Math.round(total / 3) + (azar() < 0.5 ? 0 : 1), anterior = null, actual = null;
  // Cada repaso, en su tramo de la práctica, y nunca en los dos primeros acordes: primero, la regla nueva.
  const tramo = (total - 2) / Math.max(1, repasos.length);
  const huecos = new Map(repasos.map((t, i) => {
    const de = Math.floor(tramo * i), a = Math.floor(tramo * (i + 1));
    return [2 + de + Math.floor(azar() * (a - de)), t];
  }));

  const elegirError = () => porPeso(tipos, (t) => (memoria.toca(t, ahora()) ? INSISTIR : 1 / (1 + (veces[t] ?? 0))) * (t === anterior ? 0.4 : 1), azar);

  return {
    total, respuestas, repasos,
    get numero() { return respuestas.length + 1; },
    get terminada() { return respuestas.length >= total; },
    siguiente() {
      const repaso = huecos.get(respuestas.length), quedan = total - respuestas.length - [...huecos.keys()].filter((h) => h >= respuestas.length).length;
      const tipo = repaso ?? (azar() < correctosPorSalir / quedan ? "correcto" : elegirError());
      if (tipo === "correcto") correctosPorSalir--;
      veces[tipo] = (veces[tipo] ?? 0) + 1;
      anterior = tipo;
      // Primero las voces y la tonalidad, y luego el acorde, para que no mande la variante que tiene más acordes.
      // El tope evita lo contrario: que se repitan los dos únicos acordes con el tenor y el bajo demasiado lejos.
      const sinQuinta = tipo === "correcto" && azar() < SIN_QUINTA;
      const libres = banco()[tipo].filter((a) => !vistos.has(a.id) && (tipo !== "correcto" || a.sinQuinta === sinQuinta));
      // La mitad de los cruces son de contralto y tenor: en pentagramas distintos son los que más cuesta ver (Diego).
      const cuantos = {};
      for (const a of libres) cuantos[a.voces.join()] = (cuantos[a.voces.join()] ?? 0) + 1;
      const voces = porPeso(Object.keys(cuantos), (v) => Math.min(cuantos[v], 20) * (tipo === "cruce" && v === "1,2" ? 2 : 1), azar);
      const deVoces = libres.filter((a) => a.voces.join() === voces);
      const triada = alguno([...new Set(deVoces.map((a) => a.triada))], azar);
      actual = alguno(deVoces.filter((a) => a.triada === triada), azar);
      vistos.add(actual.id);
      return actual;
    },
    // `senaladas`: si las voces que ha pulsado son las que fallan. Donde no se pide señalar, no cuenta.
    responder(marcada, senaladas = true) {
      const r = { id: actual.id, tipo: actual.tipo, marcada, senaladas, cuando: ahora() };
      r.bien = acertada(r);
      respuestas.push(r);
      memoria.apuntar(r);
      return r;
    },
  };
}
