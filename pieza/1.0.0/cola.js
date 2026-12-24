// La cola de envíos. Todo se escribe primero en el aparato y se borra solo cuando el servicio
// confirma que lo tiene. No sabe por dónde va la ficha: de eso se ocupa cada aplicación.
//
//   cola.<dueño>.<orden>     por enviar, en orden: abrir la ficha, lo de dentro, terminarla
//   aparte.<dueño>.<orden>   lo que el servicio ha rechazado. No se borra: se reintenta otro día
//
// Cada envío lleva a su dueño en la clave, y solo se mira la cola de quien está dentro.
// Dos pestañas pueden enviar lo mismo a la vez: el identificador hace que se guarde una sola vez.

const REPOSO = 12 * 3600 * 1000;
const FALLOS_SEGUIDOS = 8;

export function crearCola(almacen, { enviar, alRechazar, ahora = Date.now }) {
  const enMarcha = new Map();
  let ultimo = 0;

  function meter(dueno, funcion, cuerpo) {
    // Siempre creciente, aunque el reloj del aparato vaya hacia atrás entre una visita y otra.
    ultimo = Math.max(ahora(), ultimo + 1, (almacen.leer("orden") ?? 0) + 1);
    almacen.escribir("orden", ultimo);
    const azar = Math.random().toString(36).slice(2, 8);
    almacen.escribir(`cola.${dueno}.${String(ultimo).padStart(15, "0")}-${azar}`, { funcion, cuerpo });
  }

  function apartar(clave, envio, motivo) {
    const veces = (envio.veces ?? 0) + 1;
    almacen.borrar(clave);
    almacen.escribir(clave.replace(/^cola/, "aparte"), { ...envio, fallos: 0, veces, motivo, apartado: ahora() });
    if (veces === 1) alRechazar(envio, motivo);
  }

  function recuperarApartados(dueno) {
    for (const clave of almacen.claves(`aparte.${dueno}.`)) {
      const envio = almacen.leer(clave);
      if (envio && Math.abs(ahora() - envio.apartado) < REPOSO) continue;
      almacen.borrar(clave);
      if (envio) almacen.escribir(clave.replace(/^aparte/, "cola"), envio);
    }
  }

  // Envía en orden hasta acabar o hasta que algo obligue a parar. Devuelve por qué ha parado.
  async function recorrer(dueno) {
    await null;
    try { return await enviarTodo(dueno); } finally { enMarcha.delete(dueno); }
  }
  async function enviarTodo(dueno) {
    for (;;) {
      const [clave] = almacen.claves(`cola.${dueno}.`);
      if (!clave) return "vacia";
      const envio = almacen.leer(clave);
      if (!envio) { almacen.borrar(clave); continue; }
      const r = await enviar(dueno, envio);
      if (r.fin === "bien") almacen.borrar(clave);
      else if (r.fin === "rechazo") apartar(clave, envio, r.motivo);
      else if (r.fin === "averia" && (envio.fallos ?? 0) + 1 >= FALLOS_SEGUIDOS) apartar(clave, envio, r.motivo);
      else {
        // «averia»: la base de datos falla justo con este. Se cuenta, para que no tapone a los demás.
        if (r.fin === "averia" && almacen.leer(clave)) almacen.escribir(clave, { ...envio, fallos: (envio.fallos ?? 0) + 1 });
        return r.fin;
      }
    }
  }

  return {
    meter,
    recuperarApartados,
    vaciar(dueno) {
      if (!enMarcha.has(dueno)) enMarcha.set(dueno, recorrer(dueno));
      return enMarcha.get(dueno);
    },
    pendientes: (dueno) => almacen.claves(`cola.${dueno}.`).length,
    apartados: (dueno) => almacen.claves(`aparte.${dueno}.`).length,
    enPeligro: () => almacen.soloEnMemoria("cola."),
  };
}
