// EL PUENTE. Guion de Google (Apps Script) que corre en la cuenta del profesor:
//   pasar     cada pocos minutos: lleva a la hoja las fichas terminadas y lo anotado en clase, y copia los listones
//   noche     una vez al día: copia de seguridad en Drive y correo de resumen, si hay algo que contar
//   instalar  pone los dos en marcha; quitar los para
//
// Lee la base de datos con una llave propia, que se escribe en Configuración del proyecto > Propiedades
// de la secuencia de comandos, nunca aquí:   LLAVE  la llave   HOJA  el identificador de la hoja
// Lo demás (cómo se comprueba, qué hace si algo falla) está en puente/LEEME.md.

// Datos públicos del proyecto de PRUEBAS.
const CONEXION = {
  direccion: 'https://llapweupzsvwlvfslvpj.supabase.co/rest/v1/rpc/',
  llavePublica: 'sb_publishable_6-Mjr9RKE5Kzs5qQppQ3qQ_0rAcGNOU',
};
const RESPUESTAS = 'Form Responses 1';
const PONDERACION = 'Ponderación';
const ANOTACIONES = 'Anotaciones';
const EVALUACION = 'Evaluación';      // la pestaña que dice cuál se calcula, y la columna de «Anotaciones»
const MODOS = ['Análisis', 'Audición', 'Armonización de bajo', 'Armonización de soprano', 'Contrapunto'];
const COPIAS = 30;


// ============ La fila de una ficha ============

// Un título lo puede haber escrito cualquiera: con el apóstrofo delante, Google lo guarda como texto y
// no lo ejecuta aunque empiece por «=». El apóstrofo no se ve ni forma parte del valor.
const texto = (x) => (x === '' || x === null || x === undefined ? '' : "'" + x);
// Las notas van sin él, para que la hoja las lea como número, igual que las que llegan del formulario.
const nota = (x) => (/^(10|\d(,\d)?)$/.test(x) ? x : texto(x));

// El tema de Contrapunto se lee del título, que ha de empezar por su código.
function titulo(f) {
  const t = f.valores.PRACTICA, suyo = f.lecciones[0];
  return f.valores.MODO === 'Contrapunto' && suyo && !f.lecciones.some((l) => t === l || t.startsWith(l + ' ')) ? suyo + ' · ' + t : t;
}

const COLUMNAS = {
  'Timestamp': (f) => new Date(f.terminada_en),
  'Email Address': (f) => texto(f.correo),
  'Nombre y apellidos': (f) => texto(f.nombre),
  'Práctica': (f) => texto(titulo(f)),
  'Fecha y hora': (f) => texto(f.valores.FECHA),
  'Nota sobre 10 (primer intento)': (f) => nota(f.valores.NOTA),
  'Nota sobre 10 (tras corregir)': (f) => nota(f.valores.NOTAFIN),
  'Ejercicios hechos': (f) => Number(f.valores.HECHOS),
  'Ejercicios de la ficha': (f) => Number(f.valores.PREVISTOS),
  '¿Ficha completa?': (f) => texto(f.valores.COMPLETA),
  'Notas del bajo en total': (f) => Number(f.valores.TOTAL),
  'Aciertos al primer intento': (f) => Number(f.valores.ACPRI),
  'Aciertos tras corregir': (f) => Number(f.valores.ACFIN),
  'Reintentos': (f) => Number(f.valores.REINT),
  'Tiempo de trabajo (segundos)': (f) => Number(f.valores.SEGUNDOS),
  'Acordes: fallos por apariciones': (f) => texto(f.valores.CONTENIDOS),
  'Código de la práctica': (f) => texto(f.valores.CODIGO),
  'Contenidos del curso: fallos por apariciones': (f) => texto(f.valores.CURSO),
  'Modo': (f) => texto(f.valores.MODO),
  'Origen': () => 'plataforma',
  'Pasada': (f) => texto(f.id),
  'Solución vista': (f) => Number(f.soluciones),
};

// En qué columna está cada rótulo. Si falta uno o está dos veces, no se adivina: se dice.
function situar(cabecera, rotulos, pestana) {
  const limpia = cabecera.map((x) => String(x).trim()), sitio = {}, avisos = [];
  for (const r of rotulos) {
    sitio[r] = limpia.indexOf(r);
    if (sitio[r] < 0) avisos.push(`En «${pestana}» falta la columna «${r}».`);
    else if (limpia.indexOf(r, sitio[r] + 1) >= 0) avisos.push(`En «${pestana}» hay dos columnas «${r}».`);
  }
  return { sitio, avisos };
}

function hacerFila(ficha, sitio, ancho, columnas = COLUMNAS) {
  const fila = Array(ancho).fill('');
  for (const [rotulo, valor] of Object.entries(columnas)) if (sitio[rotulo] >= 0) fila[sitio[rotulo]] = valor(ficha);
  return fila;
}

// La fila de un ejercicio anotado en clase: la misma que escribe la pantalla de diciembre de la hoja (guardarAnotacion).
const DE_ANOTACION = {
  'Sello': (a) => new Date(a.anotada_en),
  'Correo': (a) => texto(a.correo),
  'Alumno': (a) => texto(a.nombre),
  'Grupo': (a) => texto(a.grupo),
  'Asignatura': (a) => texto(a.asignatura),
  'Procedencia': () => 'Escrito',
  'Nota': (a) => a.nota,
  'Tema': (a) => texto(a.temas.join(', ')),
  'Escritura': (a) => texto(a.escritura),
  'Sintaxis': (a) => texto(a.sintaxis),
  'Lección': (a) => ({ medias: 'Lo usa a medias', no: 'No lo usa' })[a.leccion] || '',
  'id': (a) => texto(a.id),
};


// ============ Los listones ============

const numeroDe = (x) => (typeof x === 'number' ? x : /^\d{1,2}([.,]\d{1,2})?$/.test(String(x).trim()) ? Number(String(x).trim().replace(',', '.')) : NaN);
const esListon = (n) => n > 0 && n <= 10;

// «A-7 a A-20: 9 · A-5: 6». El prefijo, A- o Co-, va delante de cada número. Con 0, ese tema no tiene listón.
// Son las mismas reglas que en los dos guiones de la hoja: el alumno ha de ver el mínimo que usa su nota.
function leerTramos(celda) {
  if (celda && celda.toISOString) return { temas: new Map(), malos: ['una celda que la hoja ha convertido en fecha u hora'], dobles: [] };
  const temas = new Map(), malos = [], dobles = new Set();
  for (const trozo of String(celda).split(/[·;\n\r]/).map((x) => x.trim()).filter(Boolean)) {
    const m = trozo.match(/^(A|Co)-(\d{1,2})(?:(?:\s+a\s+|\s*(?:-|–|\.\.)\s*)(A|Co)-(\d{1,2}))?\s*:\s*(\S+)$/i);
    const minimo = m ? numeroDe(m[5]) : NaN, desde = m && Number(m[2]), hasta = m && Number(m[4] || m[2]);
    if (!(minimo === 0 || esListon(minimo)) || desde < 1 || hasta < desde || (m[3] && m[1].toLowerCase() !== m[3].toLowerCase())) { malos.push(trozo); continue; }
    for (let n = desde; n <= hasta; n++) {
      const tema = `${m[1].toLowerCase() === 'a' ? 'A' : 'Co'}-${n}`;
      if (temas.has(tema) && temas.get(tema) !== minimo) dobles.add(tema);
      temas.set(tema, minimo);
    }
  }
  for (const t of dobles) temas.delete(t);
  return { temas, malos, dobles: [...dobles] };
}

// De la pestaña «Ponderación» a la lista de listones. listones = null: no se ha podido leer, y vale la copia anterior.
function leerPonderacion(filas) {
  const { sitio, avisos } = situar(filas[0] || [], ['Asignatura', 'Bloque', 'Puntos', 'Fuente', 'Listón', 'Excluido', 'Listón por tema'], PONDERACION);
  if (avisos.length) return { listones: null, avisos: avisos.map((a) => a + ' Siguen valiendo los listones de la última copia.') };
  const grupos = new Map();
  let bloques = 0;
  for (const fila of filas.slice(1)) {
    const de = (r) => fila[sitio[r]], asignatura = String(de('Asignatura')).trim(), bloque = String(de('Bloque')).trim();
    if (!asignatura || !bloque) continue;
    bloques++;
    if (['true', 'si', 'sí', 'x', '1', 'verdadero'].includes(String(de('Excluido')).trim().toLowerCase())) continue;
    const donde = `«${PONDERACION}», ${asignatura} · ${bloque}: `;
    const modos = new Set();
    for (const trozo of String(de('Fuente')).split('+').map((x) => x.trim())) {
      const corte = trozo.indexOf(':');
      if (corte < 0 || trozo.slice(0, corte).trim() !== 'app') continue;
      const modo = trozo.slice(corte + 1);
      if (MODOS.includes(modo)) modos.add(modo);
      else avisos.push(`${donde}«app:${modo}» no es ninguno de los cinco modos. Se escriben así: ${MODOS.join(', ')}.`);
    }
    if (!modos.size) continue;
    const vacio = String(de('Listón')).trim() === '', general = numeroDe(de('Listón'));
    if (!vacio && general !== 0 && !esListon(general)) avisos.push(`${donde}no entiendo el listón «${de('Listón')}». Queda sin listón general.`);
    const { temas, malos, dobles } = leerTramos(de('Listón por tema'));
    for (const m of malos) avisos.push(`${donde}no entiendo «${m}» en «Listón por tema». Ahí vale el listón general. Se escribe así: A-5: 6 · A-7 a A-9: 8.`);
    if (dobles.length) avisos.push(`${donde}${dobles.join(', ')} con dos listones distintos en «Listón por tema». Ahí vale el listón general.`);
    for (const modo of modos) {
      const clave = JSON.stringify([asignatura, modo]);
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave).push({ bloque, filas: [...(esListon(general) ? [[null, general]] : []), ...temas].map(([leccion, minimo]) => ({ asignatura, modo, leccion, minimo })) });
    }
  }
  if (!bloques) return { listones: null, avisos: [`«${PONDERACION}» está vacía. Siguen valiendo los listones de la última copia.`] };
  const listones = [];
  for (const [clave, suyos] of grupos) {
    if (suyos.length === 1) { listones.push(...suyos[0].filas); continue; }
    const [asignatura, modo] = JSON.parse(clave);
    avisos.push(`«${PONDERACION}», ${asignatura}: «app:${modo}» está en ${suyos.length} bloques (${suyos.map((x) => x.bloque).join(', ')}). Mientras siga así, a esos alumnos no se les enseña listón en ese modo.`);
  }
  return { listones, avisos };
}


// ============ Hablar con la base de datos ============

const propiedad_ = (nombre) => PropertiesService.getScriptProperties().getProperty(nombre);
function ponerPropiedad_(nombre, valor) {
  if (propiedad_(nombre) === valor) return;
  if (valor === null) PropertiesService.getScriptProperties().deleteProperty(nombre);
  else PropertiesService.getScriptProperties().setProperty(nombre, valor);
}

function pedir_(orden, datos) {
  const llave = propiedad_('LLAVE');
  if (!llave) throw new Error('Falta la llave: escríbela en Configuración del proyecto > Propiedades de la secuencia de comandos, con el nombre LLAVE.');
  for (let vez = 1; ; vez++) {
    let r, problema;
    try {
      r = UrlFetchApp.fetch(CONEXION.direccion + orden, { method: 'post', contentType: 'application/json', payload: JSON.stringify(datos || {}),
        headers: { apikey: CONEXION.llavePublica, 'x-llave': llave.trim() }, muteHttpExceptions: true });
    } catch (e) { problema = e.message; }
    if (r && r.getResponseCode() < 300) { const t = r.getContentText(); return t ? JSON.parse(t) : null; }
    if (r) problema = `${r.getResponseCode()} ${r.getContentText().slice(0, 300)}`;
    if (vez === 3 || (r && r.getResponseCode() < 500 && r.getResponseCode() !== 429)) throw new Error(`La base de datos no ha contestado bien a «${orden}»: ${problema}`);
    Utilities.sleep(vez * 2000);   // un corte breve: se repite, y repetir no duplica nada
  }
}


// ============ Cada pocos minutos ============

function pasar() {
  const cerrojo = LockService.getScriptLock();
  if (!cerrojo.tryLock(1000)) return;      // la pasada anterior no ha terminado
  try {
    const r = unaPasada_();
    ponerPropiedad_('FALLA_DESDE', null);
    ponerPropiedad_('FALLO_AVISADO', null);
    console.log(`${r.anotadas} anotaciones de clase, ${r.escritas} fichas escritas, ${r.quedan} por escribir, ${r.segundos} segundos.`, r.avisos.join('\n'));
  } catch (e) {
    avisarSiDura_(e);
    throw e;                               // así consta como fallida en «Ejecuciones»
  } finally {
    cerrojo.releaseLock();
  }
}

// El orden importa: escribir, asegurarse de que está escrito y solo entonces marcar. Si se corta por
// medio, la siguiente encuentra en la columna «Pasada» lo que ya estaba y no lo repite.
function unaPasada_({ tanda = 100, limite = Infinity } = {}) {
  const comienzo = Date.now(), libro = SpreadsheetApp.openById(propiedad_('HOJA'));
  let escritas = 0, quedan = 0, sinCorreo = 0, avisos = [];

  const hoja = libro.getSheetByName(RESPUESTAS);
  const puesta = hoja ? situar(hoja.getRange(1, 1, 1, Math.max(1, hoja.getLastColumn())).getValues()[0], Object.keys(COLUMNAS), RESPUESTAS)
    : { avisos: [`No encuentro la pestaña «${RESPUESTAS}».`] };
  if (puesta.avisos.length) avisos.push(...puesta.avisos.map((a) => a + ' Mientras tanto no se escribe ninguna ficha; no se pierden.'));
  for (;;) {
    const r = pedir_('puente_pendientes', { p_limite: Math.min(tanda, Math.max(1, limite - escritas)) });
    quedan = r.quedan + r.fichas.length;
    sinCorreo = r.sin_correo;
    if (puesta.avisos.length || !r.fichas.length || escritas >= limite) break;
    const { nuevas, fallos } = escribir_(hoja, puesta.sitio, r.fichas);
    escritas += nuevas;
    quedan = r.quedan + fallos.length;
    if (fallos.length) { avisos.push(`${fallos.length === 1 ? 'Una ficha no se ha podido' : `${fallos.length} fichas no se han podido`} escribir en la hoja: ${fallos[0]}`); break; }
    if (!r.quedan || Date.now() - comienzo > 200000) break;   // Google corta a los seis minutos
  }
  if (sinCorreo) avisos.push(`${sinCorreo === 1 ? 'Una ficha terminada no puede' : `${sinCorreo} fichas terminadas no pueden`} pasar a la hoja: su alumno fue borrado de la lista y ya no hay correo.`);

  const ponderacion = libro.getSheetByName(PONDERACION);
  const { listones, avisos: suyos } = ponderacion ? leerPonderacion(ponderacion.getDataRange().getValues())
    : { listones: null, avisos: [`No encuentro la pestaña «${PONDERACION}». Siguen valiendo los listones de la última copia.`] };
  let anotadas = 0;
  try { const r = pasarAnotaciones_(libro); anotadas = r.nuevas; avisos.push(...r.avisos); }
  catch (e) { avisos.push(`Lo anotado en clase no ha podido pasar a la hoja; no se pierde. Lo que dice: ${e.message}`); }
  avisos = [...avisos, ...suyos].map((a) => a.replace(/@/g, '(arroba)').slice(0, 500)).slice(0, 25);
  pedir_('puente_anotar', { p_listones: listones, p_avisos: avisos });
  ponerPropiedad_('AVISOS', avisos.length ? JSON.stringify(avisos.map((a) => a.slice(0, 150))) : null);
  return { escritas, anotadas, quedan, avisos, listones, segundos: (Date.now() - comienzo) / 1000 };
}

function yaEscritas_(hoja, sitio) {
  const n = hoja.getLastRow() - 1;
  return new Set(n > 0 ? hoja.getRange(2, sitio['Pasada'] + 1, n, 1).getValues().map(([x]) => String(x)) : []);
}
function escribir_(hoja, sitio, fichas) {
  const habia = yaEscritas_(hoja, sitio), ancho = hoja.getLastColumn(), fallos = [];
  let nuevas = 0;
  for (const f of fichas) {
    if (habia.has(f.id)) continue;
    // Fila a fila y no todas de golpe: appendRow busca el final y escribe a la vez, y así no pisa una
    // respuesta del formulario que llegue en ese momento.
    try { hoja.appendRow(hacerFila(f, sitio, ancho)); nuevas++; } catch (e) { fallos.push(e.message); }
  }
  SpreadsheetApp.flush();
  const estan = yaEscritas_(hoja, sitio), hechas = fichas.map((f) => f.id).filter((id) => estan.has(id));
  if (hechas.length) pedir_('puente_marcar', { p_ids: hechas });
  if (!fallos.length && hechas.length < fichas.length) fallos.push('se han escrito, pero no aparecen en la hoja.');
  return { nuevas, fallos };
}

// Lo anotado en clase, con el mismo cuidado: la columna «id» dice lo que ya está. De lo deshecho se borra allí la nota, no la fila,
// como hace el «Deshacer» de la hoja: sin nota no cuenta, y no se mueve nada de sitio.
function pasarAnotaciones_(libro, tanda = 100) {
  const r = pedir_('puente_anotaciones', { p_limite: tanda }), avisos = [];
  if (r.sin_correo) avisos.push(`${r.sin_correo === 1 ? 'Una anotación de clase no puede' : `${r.sin_correo} anotaciones de clase no pueden`} pasar a la hoja: su alumno fue borrado de la lista y ya no hay correo.`);
  if (!r.nuevas.length && !r.quitar.length) return { nuevas: 0, avisos };
  const hoja = libro.getSheetByName(ANOTACIONES), cabecera = hoja ? hoja.getRange(1, 1, 1, Math.max(1, hoja.getLastColumn())).getValues()[0] : [];
  const puesta = hoja ? situar(cabecera, Object.keys(DE_ANOTACION), ANOTACIONES) : { avisos: [`No encuentro la pestaña «${ANOTACIONES}».`] };
  if (puesta.avisos.length) return { nuevas: 0, avisos: [...avisos, ...puesta.avisos.map((a) => a + ' Mientras tanto no pasa nada de lo anotado en clase; no se pierde.')] };
  const { sitio } = puesta, evaluacion = cabecera.map((x) => String(x).trim()).indexOf(EVALUACION), ancho = cabecera.length;
  const cual = evaluacion < 0 ? '' : evaluacionDeAhora_(libro);
  if (cual === null) return { nuevas: 0, avisos: [...avisos, `En la pestaña «${EVALUACION}» no encuentro cuál se calcula. Mientras tanto no pasa nada de lo anotado en clase; no se pierde.`] };
  const ids = () => { const n = hoja.getLastRow() - 1; return n > 0 ? hoja.getRange(2, sitio['id'] + 1, n, 1).getValues().map(([x]) => String(x)) : []; };
  const habia = ids(), quitar = new Set(r.quitar);
  habia.forEach((id, i) => { if (quitar.has(id)) hoja.getRange(i + 2, sitio['Nota'] + 1).clearContent(); });
  let nuevas = 0;
  for (const a of r.nuevas) {
    if (habia.includes(a.id)) continue;
    const fila = hacerFila(a, sitio, ancho, DE_ANOTACION);
    if (evaluacion >= 0) fila[evaluacion] = cual;
    hoja.appendRow(fila); nuevas++;
  }
  SpreadsheetApp.flush();
  const estan = new Set(ids());
  pedir_('puente_anotaciones_hechas', { p_pasadas: r.nuevas.map((a) => a.id).filter((id) => estan.has(id)), p_quitadas: r.quitar });
  return { nuevas, avisos };
}
// Lo que hay a la derecha de «Evaluación que se calcula», tal cual. null: no lo dice, y sin saberlo la nota contaría en todas.
function evaluacionDeAhora_(libro) {
  const hoja = libro.getSheetByName(EVALUACION);
  for (const fila of hoja ? hoja.getDataRange().getValues() : []) {
    const i = fila.findIndex((x) => String(x).trim().toLowerCase() === 'evaluación que se calcula');
    if (i >= 0 && String(fila[i + 1] ?? '').trim()) return fila[i + 1];
  }
  return null;
}

// Un tropiezo suelto se arregla solo en la pasada siguiente. Si lleva una hora fallando, un correo, y solo uno.
function avisarSiDura_(e) {
  const desde = Number(propiedad_('FALLA_DESDE'));
  if (!desde) { ponerPropiedad_('FALLA_DESDE', String(Date.now())); return; }
  if (propiedad_('FALLO_AVISADO') || Date.now() - desde < 3600000) return;
  correo_('El puente a la hoja no funciona', `Desde ${hora_(new Date(desde))} no se pueden pasar fichas a tu hoja. No se pierde ninguna: siguen guardadas y pasarán en cuanto se arregle.\n\nLo que dice: ${e.message}`);
  ponerPropiedad_('FALLO_AVISADO', 'sí');
}


// ============ Cada noche ============

function noche() {
  const mal = [];
  try { copia_(); } catch (e) { mal.push(`La copia de seguridad de esta noche ha fallado. Siguen las anteriores.\nLo que dice: ${e.message}`); }
  try { resumen_(); } catch (e) { mal.push(`No he podido preparar el resumen del día.\nLo que dice: ${e.message}`); }
  if (mal.length) { correo_('Algo ha fallado esta noche en el registro', mal.join('\n\n')); throw new Error(mal.join(' ')); }
}

const TABLAS = ['centros', 'codigos', 'personas', 'profesores', 'grupos', 'matriculas', 'pasadas', 'registros', 'errores', 'listones', 'pasadas_en_la_hoja', 'anotaciones', 'anotaciones_en_la_hoja'];

// Una carpeta con la fecha. Mientras se hace se llama «en curso», para que una copia a medias no parezca buena.
function copia_() {
  const raiz = carpeta_(), hoy = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
  for (const vieja of carpetasDe_(raiz)) if (vieja.getName().startsWith('en curso')) vieja.setTrashed(true);
  const nueva = raiz.createFolder(`en curso ${hoy}`), cuenta = {};
  let trozos = [], peso = 0, n = 0;
  const guardar = () => { if (trozos.length) nueva.createFile(Utilities.zip(trozos, `datos-${String(++n).padStart(2, '0')}.zip`)); trozos = []; peso = 0; };
  for (const tabla of TABLAS) {
    cuenta[tabla] = 0;
    for (let tras = null, i = 1; ; i++) {
      const { filas, sigue } = pedir_('leer_tabla', { p_tabla: tabla, p_tras: tras });
      const contenido = JSON.stringify(filas);
      trozos.push(Utilities.newBlob(contenido, 'application/json', `${tabla}-${String(i).padStart(4, '0')}.json`));
      cuenta[tabla] += filas.length;
      peso += contenido.length;
      if (peso > 8000000) guardar();
      if (!(tras = sigue)) break;
    }
  }
  guardar();
  nueva.createFile('cuenta.json', JSON.stringify({ hecha: new Date().toISOString(), filas: cuenta }), 'application/json');
  const todas = carpetasDe_(raiz);
  for (const c of todas) if (c.getName() === hoy) c.setTrashed(true);        // otra copia del mismo día: vale la última
  nueva.setName(hoy);
  const fechadas = carpetasDe_(raiz).filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.getName())).sort((a, b) => (a.getName() < b.getName() ? 1 : -1));
  for (const c of fechadas.slice(COPIAS)) c.setTrashed(true);
  return { carpeta: nueva, cuenta };
}
function carpetasDe_(raiz) { const r = []; for (const it = raiz.getFolders(); it.hasNext();) r.push(it.next()); return r; }
function carpeta_() {
  let c = null;
  try { c = DriveApp.getFolderById(propiedad_('CARPETA')); } catch (e) { /* aún no existe */ }
  if (!c || c.isTrashed()) { c = DriveApp.createFolder('Copias de seguridad del registro'); ponerPropiedad_('CARPETA', c.getId()); }
  // Lleva nombres de alumnos: que no herede un permiso general del centro.
  if (c.getSharingAccess() !== DriveApp.Access.PRIVATE) c.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  return c;
}

// Un solo correo, y solo si hay algo que no se haya contado ya.
function resumen_() {
  const entradas = pedir_('puente_entradas_nuevas'), avisos = JSON.parse(propiedad_('AVISOS') || '[]'), contados = JSON.parse(propiedad_('AVISOS_CONTADOS') || '[]');
  const nuevos = avisos.filter((a) => !contados.includes(a)), partes = [];
  if (entradas.length) partes.push('Han intentado entrar sin estar en tu lista:\n' + entradas.map((e) => `  ${e.correo}  (${hora_(new Date(e.fecha))})`).join('\n') + '\nPuedes darlos de alta o descartarlos en tu vista de profesor, en «Lista del curso».');
  if (nuevos.length) partes.push('Para revisar en tu hoja:\n' + nuevos.map((a) => `  ${a}`).join('\n'));
  if (partes.length) {
    correo_('Resumen del registro', partes.join('\n\n'));
    if (entradas.length) pedir_('puente_entradas_avisadas', { p_correos: entradas.map((e) => e.correo) });
  }
  ponerPropiedad_('AVISOS_CONTADOS', avisos.length ? JSON.stringify(avisos) : null);
  return partes.length > 0;
}

const hora_ = (d) => Utilities.formatDate(d, 'Europe/Madrid', "d/M, HH:mm");
const correo_ = (asunto, cuerpo) => MailApp.sendEmail(Session.getEffectiveUser().getEmail(), asunto, cuerpo);


// ============ Ponerlo en marcha y pararlo ============

// Google deja autorizar cada permiso por separado. Si falta alguno, esto se para y lo vuelve a pedir.
function permisos() { ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL); }

function instalar() {
  permisos();
  if (!propiedad_('HOJA')) throw new Error('Falta decir cuál es la hoja, en la propiedad HOJA.');
  pedir_('puente_pendientes', { p_limite: 1 });     // si la llave no vale, se dice ahora
  quitar();
  ScriptApp.newTrigger('pasar').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('noche').timeBased().everyDays(1).atHour(3).inTimezone('Europe/Madrid').create();
  console.log('En marcha: cada 5 minutos, y la copia de seguridad entre las 3 y las 4 de la madrugada.');
}
function quitar() {
  for (const t of ScriptApp.getProjectTriggers()) if (['pasar', 'noche'].includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
}
