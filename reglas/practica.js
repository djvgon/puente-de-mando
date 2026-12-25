// Qué acorde sale después. Lo que se falla sale más, hasta acertarlo tres veces seguidas.
import { banco, ERRORES } from "./acordes.js";

const SEGUIDAS = 3, INSISTIR = 4, SIN_QUINTA = 0.25;   // de los acordes correctos, cuántos salen sin la quinta
const alguno = (lista, azar) => lista[Math.floor(azar() * lista.length)];
function porPeso(lista, peso, azar) {
  let x = azar() * lista.reduce((a, e) => a + peso(e), 0);
  return lista.find((e) => (x -= peso(e)) < 0) ?? lista.at(-1);
}

// `memoria`: { tipo: { flojo, seguidas } }. Se conserva entre prácticas.
export function crearPractica({ tipos = ERRORES, total = 15, memoria = {}, azar = Math.random }) {
  const vistos = new Set(), veces = {}, respuestas = [];
  let correctosPorSalir = Math.round(total / 3) + (azar() < 0.5 ? 0 : 1), anterior = null, actual = null;

  const elegirError = () => porPeso(tipos, (t) => (memoria[t]?.flojo ? INSISTIR : 1 / (1 + (veces[t] ?? 0))) * (t === anterior ? 0.4 : 1), azar);

  return {
    total, respuestas,
    get numero() { return respuestas.length + 1; },
    get terminada() { return respuestas.length >= total; },
    siguiente() {
      const quedan = total - respuestas.length;
      const tipo = azar() < correctosPorSalir / quedan ? "correcto" : elegirError();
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
    responder(marcada) {
      const bien = marcada === actual.tipo;
      respuestas.push({ id: actual.id, tipo: actual.tipo, marcada, bien });
      // Ver un error donde no lo hay es no dominar la regla que se ha marcado.
      const tipo = actual.tipo !== "correcto" ? actual.tipo : bien ? null : marcada;
      if (tipo && !bien) memoria[tipo] = { flojo: true, seguidas: 0 };
      else if (tipo && memoria[tipo]?.flojo && ++memoria[tipo].seguidas >= SEGUIDAS) memoria[tipo] = { flojo: false, seguidas: 0 };
      return bien;
    },
  };
}
