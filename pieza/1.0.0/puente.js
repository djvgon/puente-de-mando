// La pieza común: entrar con la cuenta y que la actividad se guarde sola.
// No sabe nada de armonía. Cómo se usa: ../LEEME.md
//
// Regla de la casa: la pieza nunca estropea la práctica. Si algo falla, lo dice en `estado` y en la
// barra, pero ninguna función de guardar lanza un error a la aplicación ni la hace esperar.

import comun from "../configuracion.js";
import { crearAlmacen } from "./almacen.js";
import { crearCola } from "./cola.js";
import { crearEntrada } from "./entrada.js";
import { crearPresencia } from "./presencia.js";
import { crearServicio } from "./servicio.js";
import { ponerBarra, ponerPuerta } from "./barra.js";

const GUARDADO_CADUCA = 90 * 24 * 3600 * 1000;
const NO_GUARDADA = { guardada: false };

export async function crearPuente({ aplicacion, version, formatos = {}, configuracion = {} }) {
  const conf = { ...comun, ...configuracion };
  // El prefijo lleva el proyecto: lo de pruebas no se mezcla nunca con lo real.
  const prefijo = `puente.${new URL(conf.direccion).host.split(".")[0]}.`;
  const almacen = crearAlmacen(prefijo);
  const servicio = crearServicio(conf);
  const oyentes = new Set();
  let entrada = null, motivo = null, detalle = null, caducada = false, red = "bien";
  let anunciado = "", reloj = null, espera = 0, empujando = null, enPuerta = false;

  // ---------- Quién está dentro ----------
  // Se lee del aparato cada vez, y no de una variable: otra pestaña puede haber cambiado de persona.
  const quien = () => almacen.leer("quien");

  function estado() {
    const q = quien();
    const pendientes = q ? cola.pendientes(q.uid) : 0;
    return {
      dentro: !!q, alumno: !!q?.alumno, profesor: !!q?.profesor, nombre: q?.nombre ?? null,
      enPuerta, motivo: q && !caducada ? null : motivo, detalle: q && !caducada ? null : detalle,
      paso: entrada?.formulario.paso ?? null,   // por dónde va la entrada, si tiene varios pasos
      pendientes, apartados: q ? cola.apartados(q.uid) : 0,
      guardado: caducada && q ? "caducada" : !pendientes ? "al_dia" : cola.enPeligro() ? "sin_sitio"
        : red === "mal" ? "sin_conexion" : "guardando",
    };
  }
  function avisar() {
    const e = estado(), texto = JSON.stringify([e, quien()?.uid]);
    if (texto === anunciado) return;
    anunciado = texto;
    for (const f of oyentes) try { f(e); } catch (error) { console.error(error); }
  }
  function fuera(m, d = null) {
    almacen.borrar("quien");
    motivo = m; detalle = d; caducada = false;
    avisar();
  }

  // Pregunta al servicio quién es el que ha entrado. Lo decide la lista del profesor, no la página.
  async function identificar() {
    const antes = quien()?.uid;
    const s = await entrada.sesion();
    if (antes !== quien()?.uid) return;                 // ha salido o ha cambiado mientras se preguntaba
    if (s === "red") { if (!antes) fuera("fallo"); return; }
    if (!s) { if (antes) { caducada = true; avisar(); } return; }
    const r = await servicio.llamar("entrar", {}, { ficha: s.ficha, ms: 10000 });
    if (antes !== quien()?.uid) return;
    if (r.fin !== "bien") { if (!antes) fuera("fallo"); return; }
    if (!r.datos.alumno && !r.datos.profesor) {
      fuera("fuera_de_lista");
      await entrada.salir();
      return;
    }
    almacen.escribir("quien", { uid: s.uid, nombre: r.datos.nombre, alumno: r.datos.alumno, profesor: r.datos.profesor });
    motivo = detalle = null; caducada = false;
    if (antes !== s.uid) cola.recuperarApartados(s.uid);
    avisar();
    empujar();
  }

  // Con la sesión caducada sigue siendo quien era: que no pueda volver a entrar ahora no le quita la ficha.
  function noSePuede(d = null) {
    if (quien()) { red = "mal"; motivo = "fallo"; detalle = d; avisar(); } else fuera("fallo", d);
  }
  async function comprobarEntrada() {
    if (!entrada) await arrancarEntrada();
    const bien = !!entrada && await entrada.disponible();
    if (!bien) noSePuede();
    return bien;
  }

  // `accion`: una de las `otras` del formulario, si no se ha pulsado su botón principal.
  async function entrar(datos, accion) {
    if (!(await comprobarEntrada())) return estado();
    const r = await entrada.entrar(datos, accion);
    if (r.fallo && !r.deLaPersona) noSePuede(r.fallo);
    else if (r.fallo) { motivo = "datos_mal"; detalle = r.fallo; avisar(); }
    else if (r.espera) { motivo = detalle = null; avisar(); }
    else if (r.dentro) {
      // Si la sesión de antes había caducado, puede haber vuelto otra persona.
      const q = quien();
      const s = await entrada.sesion();
      if (q && s?.uid !== q.uid) almacen.borrar("quien");
      await identificar();
    }
    return estado();
  }

  // Intenta enviar lo pendiente antes de salir. Si no puede, no sale sin que lo confirmen.
  async function salir({ aunqueQuede = false } = {}) {
    const q = quien();
    if (q && !aunqueQuede && cola.pendientes(q.uid)) {
      await Promise.race([empujar(), new Promise((f) => setTimeout(f, 4000))]);
      if (quien()?.uid !== q.uid) return { fuera: true, pendientes: 0 };
      const pendientes = cola.pendientes(q.uid);
      if (pendientes) return { fuera: false, pendientes };
    }
    fuera(null);
    await entrada?.salir();
    return { fuera: true, pendientes: q ? cola.pendientes(q.uid) : 0 };
  }

  // ---------- Enviar ----------
  const cola = crearCola(almacen, {
    async enviar(dueno, { funcion, cuerpo }) {
      for (const renovar of [false, true]) {
        const s = await entrada.sesion({ renovar });
        if (s === "red") return { fin: "red" };
        // Solo se envía con la acreditación de su dueño. Nunca con la de quien esté ahora.
        if (!s || s.uid !== dueno) return { fin: "sin_sesion" };
        const r = await servicio.llamar(funcion, cuerpo, { ficha: s.ficha });
        if (r.fin === "bien") {
          // Las funciones de guardar contestan con el identificador: es la prueba de que está guardado.
          return !cuerpo.p_id || r.datos === cuerpo.p_id ? { fin: "bien" } : { fin: "red" };
        }
        if (r.fin === "red") return r.estado === 500 && r.datos?.code ? { fin: "averia", motivo: explicar(r) } : { fin: "red" };
        if (r.estado === 401) continue;
        if (r.datos.details === "no_es_alumno") return { fin: "no_es_alumno" };
        return { fin: "rechazo", motivo: explicar(r) };
      }
      return { fin: "sin_sesion" };
    },
    alRechazar(envio, por) {
      if (envio.funcion === "apuntar_error") return;
      apuntarError(`${envio.funcion} ${envio.cuerpo.p_tipo ?? ""}: ${por}`, envio.cuerpo.p_version_aplicacion);
    },
  });
  // Solo el código y el motivo fijo: el detalle que da la base de datos puede llevar la fila entera.
  const explicar = ({ datos }) => [datos.code, /^[a-z_]+$/.test(datos.details ?? "") ? datos.details : datos.message].join(" ");

  function empujar() {
    clearTimeout(reloj);
    empujando ??= enviarLoPendiente();
    avisar();
    return empujando;
  }
  async function enviarLoPendiente() {
    await null;                                          // que quien llama no espere a nada de esto
    // `empujando` se suelta en el mismo instante en que se ve la cola vacía. Con un hueco entre las
    // dos cosas, lo que se anotara en él se quedaría sin nadie que lo enviara.
    try {
      for (;;) {
        const uid = quien()?.uid;
        if (!uid) return;
        if (!entrada) await arrancarEntrada();
        const fin = entrada ? await cola.vaciar(uid) : "red";
        if (quien()?.uid !== uid) continue;              // ha cambiado la persona: ahora, lo suyo
        red = fin === "vacia" ? "bien" : "mal";
        if (fin === "vacia") { espera = 0; if (cola.pendientes(uid)) continue; return; }
        if (fin === "sin_sesion") caducada = true;
        else if (fin === "no_es_alumno") identificar();
        else {
          espera = Math.min(60000, espera * 2 || 3000);
          reloj = setTimeout(empujar, espera);
        }
        return;
      }
    } finally { empujando = null; avisar(); }
  }

  function guardar(funcion, cuerpo) {
    cola.meter(quien().uid, funcion, cuerpo);
    empujar();
  }

  function apuntarError(que, v = version) {
    if (!quien()?.alumno) return;
    guardar("apuntar_error", { p_aplicacion: aplicacion, p_version_aplicacion: v, p_ocurrido_en: hora(),
      p_que: String(que).replace(/\S+@\S+/g, "(correo)").slice(0, 500) });
  }

  // ---------- Quién está trabajando ----------
  // Solo desde que se abre una ficha: tener la página puesta sin haber empezado no es practicar.
  const presencia = crearPresencia(async ({ quieto, fuera, ayuda }) => {
    if (!quien()?.alumno) return;
    const r = await leerCon((acreditacion) => servicio.llamar("estoy", { p_quieto: quieto, p_fuera: fuera, p_ayuda: ayuda }, { ficha: acreditacion, ms: 10000 }));
    return !(r?.fin === "rechazo" && r.estado !== 401);   // no es alumno, o la base de datos todavía no lo admite
  });

  // ---------- Fichas ----------
  // De cada ficha se anota lo justo para que lo suyo siga siendo suyo: de quién es y cuántos
  // intentos lleva cada ejercicio. Por dónde va y qué se ha contestado lo guarda la aplicación.
  const ficha = (id) => {
    const clave = `ficha.${id}`;
    // Por qué no se puede guardar ahora mismo en esta ficha, o null.
    const impedimento = () => {
      const q = quien(), f = almacen.leer(clave);
      if (!f) return "ficha_desconocida";
      if (!q) return "nadie_dentro";
      return q.uid === f.dueno ? null : "otra_persona";
    };
    const registro = (tipo, { segundos, datos = {}, ejercicio = null }, mas) => guardar("guardar_registro", {
      p_id: identificador(), p_pasada_id: id, p_version_aplicacion: version, p_tipo: tipo, p_segundos: Math.max(0, Math.round(segundos)) || 0,
      p_ocurrido_en: hora(), p_formato: formatos[tipo] ?? 1, p_datos: datos, p_ejercicio: ejercicio, ...mas });

    return {
      id,
      get impedimento() { return impedimento(); },

      // Cada «Comprobar». El número de intento lo pone la pieza, y sigue contando tras recargar.
      foto({ ejercicio, segundos, aciertos, total, datos }) {
        const por = impedimento(), f = almacen.leer(clave);
        if (por || f.terminada) return { ...NO_GUARDADA, por: por ?? "ficha_terminada" };
        const intento = (f.intentos[ejercicio] ?? 0) + 1;
        almacen.escribir(clave, { ...f, intentos: { ...f.intentos, [ejercicio]: intento } });
        registro("foto", { segundos, datos, ejercicio },
          { p_intento: intento, p_fragmento: f.fragmentos[ejercicio - 1] ?? null, p_aciertos: aciertos, p_total: total });
        return { guardada: true, intento };
      },

      suceso(tipo, { ejercicio, segundos = 0, datos } = {}) {
        const por = impedimento();
        if (por) return { ...NO_GUARDADA, por };
        if (tipo === "ayuda") presencia.ayudaPedida();
        registro(tipo, { segundos, datos, ejercicio });
        return { guardada: true };
      },

      // `hechos`: solo en las que se abren con sitio de sobra, cuántos ejercicios ha habido al final. La base de datos decide a quién se lo admite.
      terminar({ valores, hechos }) {
        const por = impedimento(), f = almacen.leer(clave);
        if (por || f.terminada) return { ...NO_GUARDADA, por: por ?? "ficha_terminada" };
        if (f.fragmentos.slice(0, hechos).some((_, i) => !f.intentos[i + 1])) return { ...NO_GUARDADA, por: "faltan_ejercicios" };
        almacen.escribir(clave, { ...f, terminada: true });
        guardar("terminar_pasada", { p_id: id, p_terminada_en: hora(), p_formato: formatos.pasada ?? 1, p_valores: valores });
        return { guardada: true };
      },
    };
  };

  // Para el visitante: las mismas funciones, que no guardan. La aplicación no tiene que distinguirlo.
  const sinGuardar = (por) => {
    const no = () => ({ ...NO_GUARDADA, por });
    return { id: null, impedimento: por, foto: no, suceso: no, terminar: no };
  };

  function abrirFicha({ tipo = "ficha", repartida, modo, titulo, lecciones, filtro = null, fragmentos }) {
    const q = quien();
    if (!q?.alumno) return sinGuardar(q ? "no_es_alumno" : "nadie_dentro");
    const id = identificador();
    almacen.escribir(`ficha.${id}`, { dueno: q.uid, fragmentos: [...fragmentos], intentos: {}, abierta: Date.now() });
    guardar("abrir_pasada", { p_id: id, p_aplicacion: aplicacion, p_version_aplicacion: version, p_tipo: tipo, p_repartida: !!repartida,
      p_modo: modo, p_titulo: titulo, p_lecciones: lecciones, p_filtro: filtro, p_fragmentos: fragmentos, p_empezada_en: hora() });
    presencia.empezar();
    return ficha(id);
  }

  // Tras recargar. null si no se puede seguir: es de otra persona, está terminada o no se conoce.
  // Entonces la aplicación empieza una ficha nueva, sin enseñar lo que hubiera a medias.
  function retomarFicha(id, { ejercicio, segundos } = {}) {
    const f = ficha(id);
    if (f.impedimento || almacen.leer(`ficha.${id}`).terminada) return null;
    f.suceso("reanudacion", { ejercicio, segundos });
    presencia.empezar();
    return f;
  }

  // El mínimo de quien ha entrado: un número, null si no tiene, undefined si ahora no se puede saber.
  async function liston(modo, leccion = null) {
    if (!quien()?.alumno) return null;
    const r = await leerCon((acreditacion) => servicio.llamar("mi_liston", { p_aplicacion: aplicacion, p_modo: modo, p_leccion: leccion }, { ficha: acreditacion }));
    return r?.fin === "bien" ? r.datos : undefined;
  }
  async function leerCon(pedir) {
    const s = await entrada?.sesion();
    return s?.ficha && s.uid === quien()?.uid ? pedir(s.ficha) : null;
  }
  // Preguntar o mandar algo a la base de datos, que es quien decide si puede. Contesta { fin, datos }, con
  // fin: "bien", "rechazo", "red" o "sin_sesion". No pasa por la cola: si falla, no se reintenta solo.
  const pedir = async (ruta, cuerpo) =>
    await leerCon((acreditacion) => servicio.pedir(ruta, { ficha: acreditacion, cuerpo })) ?? { fin: "sin_sesion", datos: null };
  // Consultar tablas. Las reglas de la base de datos deciden qué filas llegan. undefined si no se puede.
  async function leer(ruta) {
    const r = await pedir(ruta);
    return r.fin === "bien" ? r.datos : undefined;
  }

  // ---------- Arranque ----------
  async function arrancarEntrada() {
    try { entrada = await crearEntrada(conf, prefijo); } catch (error) { console.error(error); motivo ??= "fallo"; }
  }

  const puente = {
    get estado() { return estado(); },
    alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); },
    entrar, salir, comprobarEntrada, abrirFicha, retomarFicha, liston, leer, pedir, apuntarError,
    get formulario() { return { texto: null, otras: [], ...(entrada?.formulario ?? { boton: "Entrar", campos: [] }) }; },
    ponerBarra: (elemento, opciones) => ponerBarra(puente, elemento, opciones),
    // Para las fichas repartidas. Espera hasta que se pueda practicar: "dentro" o "sin_guardar".
    async ponerPuerta(elemento, opciones) {
      enPuerta = !quien();
      avisar();
      const como = await ponerPuerta(puente, elemento, opciones);
      enPuerta = false;
      avisar();
      return como;
    },
  };

  for (const clave of almacen.claves("ficha.")) {
    if (!(Date.now() - almacen.leer(clave)?.abierta < GUARDADO_CADUCA)) almacen.borrar(clave);
  }

  await arrancarEntrada();
  const vuelta = await conPlazo(entrada?.volver(), { fallo: "La entrada tarda demasiado en contestar." });
  if (vuelta?.fallo) { motivo = "fallo"; detalle = vuelta.fallo; }
  else if (vuelta?.a_medias) motivo = "a_medias";
  if (vuelta?.dentro) {
    // Quien vuelve de Google puede no ser quien estaba.
    if ((await conPlazo(entrada.sesion(), null))?.uid !== quien()?.uid) almacen.borrar("quien");
  }
  const q = quien();
  if (q) {
    cola.recuperarApartados(q.uid);
    identificar();           // se comprueba sin hacer esperar: sin conexión también se puede practicar
  } else if (entrada && !vuelta?.fallo) {
    if (await conPlazo(identificar(), "tarda") === "tarda") motivo ??= "fallo";
  }

  const despertar = () => { espera = 0; (entrada ? Promise.resolve() : arrancarEntrada()).then(() => quien() ? empujar() : entrada && identificar()); };
  addEventListener("online", despertar);
  addEventListener("offline", () => { if (quien()) { red = "mal"; avisar(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && quien()) despertar(); });
  addEventListener("storage", (e) => { if (!e.key || e.key.startsWith(prefijo)) { if (e.key === `${prefijo}quien`) caducada = false; avisar(); } });
  addEventListener("pageshow", (e) => { if (e.persisted && !quien() && entrada?.aMedias) { motivo = "a_medias"; avisar(); } });
  addEventListener("beforeunload", (e) => { if (cola.enPeligro()) e.preventDefault(); });
  empujar();
  return puente;
}

// La aplicación espera a la pieza para arrancar: con una red muy mala, no indefinidamente.
const conPlazo = (promesa, siTarda, ms = 12000) =>
  Promise.race([promesa, new Promise((f) => setTimeout(f, ms, siTarda))]);

const hora = () => new Date().toISOString();

function identificador() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));   // navegadores de antes de 2022
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("");
}
