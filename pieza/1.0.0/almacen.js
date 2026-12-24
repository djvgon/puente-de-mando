// Lo que se guarda en el aparato. Se usa localStorage, y no IndexedDB, porque escribe en el acto:
// cuando la función vuelve, lo escrito ya sobrevive a una recarga o a un cierre de la página.
// Si el navegador no deja escribir o no queda sitio, se guarda en memoria y se avisa.

export function crearAlmacen(prefijo, disco = discoDelNavegador()) {
  const memoria = new Map();
  const conDisco = (hacer, siNo) => { try { return disco ? hacer() : siNo; } catch { return siNo; } };

  return {
    leer(clave) {
      if (memoria.has(clave)) return memoria.get(clave);
      const texto = conDisco(() => disco.getItem(prefijo + clave), null);
      try { return texto === null ? null : JSON.parse(texto); } catch { return null; }
    },
    // Devuelve si ha quedado escrito de verdad en el aparato.
    escribir(clave, valor) {
      const escrito = conDisco(() => { disco.setItem(prefijo + clave, JSON.stringify(valor)); return true; }, false);
      if (escrito) memoria.delete(clave); else memoria.set(clave, valor);
      return escrito;
    },
    borrar(clave) {
      memoria.delete(clave);
      conDisco(() => disco.removeItem(prefijo + clave));
    },
    claves(comienzo) {
      const todas = new Set([...memoria.keys()].filter((c) => c.startsWith(comienzo)));
      conDisco(() => {
        for (let i = 0; i < disco.length; i++) {
          const c = disco.key(i);
          if (c.startsWith(prefijo + comienzo)) todas.add(c.slice(prefijo.length));
        }
      });
      return [...todas].sort();
    },
    soloEnMemoria: (comienzo) => [...memoria.keys()].some((c) => c.startsWith(comienzo)),
  };
}

function discoDelNavegador() {
  try { return globalThis.localStorage ?? null; } catch { return null; }   // hay navegadores que lo prohíben
}
