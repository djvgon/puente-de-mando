// Hablar con la base de datos. Distingue tres finales, porque cada uno pide algo distinto:
//   bien     el servicio lo ha hecho y lo confirma
//   rechazo  el servicio ha contestado que no: repetirlo ahora no sirve
//   red      no se sabe: hay que volver a intentarlo

export function crearServicio({ direccion, llavePublica }) {
  let keepalive = true;   // que un envío en curso termine aunque se cierre la página

  async function pedir(ruta, { ficha, cuerpo, ms = 15000 } = {}) {
    const texto = cuerpo === undefined ? undefined : JSON.stringify(cuerpo);
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), ms);
    try {
      const r = await fetch(`${direccion}/rest/v1/${ruta}`, {
        method: texto === undefined ? "GET" : "POST",
        headers: { apikey: llavePublica, authorization: `Bearer ${ficha}`, "content-type": "application/json" },
        body: texto,
        cache: "no-store",
        signal: corte.signal,
        keepalive: keepalive && texto !== undefined && texto.length < 15000,   // el navegador pone un tope de 64 KB
      });
      const contestado = await r.text();
      let datos = null;
      if (contestado) {
        // Lo que no es JSON no lo ha escrito el servicio, sino algo de en medio: el filtro de una red, un portal.
        try { datos = JSON.parse(contestado); } catch { return { fin: "red", estado: r.status }; }
      }
      if (r.ok) return { fin: "bien", estado: r.status, datos };
      const pasajero = r.status >= 500 || r.status === 429 || r.status === 408 || !datos?.code;
      return { fin: pasajero ? "red" : "rechazo", estado: r.status, datos };
    } catch (error) {
      if (error.name !== "AbortError") keepalive = false;   // hay navegadores que no lo admiten: la próxima, sin él
      return { fin: "red", estado: 0 };
    } finally {
      clearTimeout(reloj);
    }
  }

  return { pedir, llamar: (funcion, cuerpo, opciones) => pedir(`rpc/${funcion}`, { ...opciones, cuerpo }) };
}
