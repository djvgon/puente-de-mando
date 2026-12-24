// SOLO PARA PROBAR. Se pega debajo de puente.gs en un proyecto de Apps Script de pruebas, con la llave del
// proyecto de Supabase de PRUEBAS. Crea una hoja y un formulario nuevos, con alumnos inventados, y comprueba
// en Google lo que no se puede comprobar fuera. No abre ninguna hoja que no haya creado él.

const NOMBRE = 'PRUEBAS del puente (alumnos inventados)';

function probarTodo() {
  permisos();
  const partes = [];
  const apunta = (bien, que) => { partes.push(`${bien ? 'BIEN' : 'MAL '}  ${que}`); console.log(partes.at(-1)); };
  const intenta = (que, f) => { try { f(); } catch (e) { apunta(false, `${que}: ${e.message}`); } };
  if (!propiedad_('LLAVE')) throw new Error('Falta la llave: escríbela en Configuración del proyecto > Propiedades de la secuencia de comandos, con el nombre LLAVE.');
  if (!/@murciaeduca\.es$/.test(Session.getEffectiveUser().getEmail())) throw new Error('Este proyecto está en otra cuenta de Google, no en la del centro. No he creado nada.');
  const { libro, formulario } = prepararHoja_();
  const hoja = SpreadsheetApp.openById(libro.getId()).getSheetByName(RESPUESTAS), ancho = hoja.getLastColumn();
  const { sitio } = situar(hoja.getRange(1, 1, 1, ancho).getValues()[0], Object.keys(COLUMNAS), RESPUESTAS);
  const cuantas = () => [...hoja.getRange(2, sitio['Pasada'] + 1, Math.max(1, hoja.getLastRow() - 1), 1).getValues()].map(([x]) => x).filter(Boolean);
  const pendiente = () => pedir_('puente_pendientes', { p_limite: 1 }).fichas[0];

  intenta('Misma fila que el formulario', () => {
    // Dos fichas con todas las columnas llenas: notas con y sin decimales, y textos que podrían parecer otra cosa.
    const fichas = [['8,5', '9'], ['10', '9,7']].map(([NOTA, NOTAFIN], i) => ({ id: `prueba-de-fila-${i}`, correo: 'puente@example.com', nombre: 'Inventada', lecciones: ['A-7'], terminada_en: new Date().toISOString(), soluciones: 0,
      valores: { PRACTICA: 'A-7 · V7 en inversión', MODO: 'Análisis', FECHA: '2026-12-10 18:50', NOTA, NOTAFIN, HECHOS: 8, PREVISTOS: 8, COMPLETA: 'sí', TOTAL: 40, ACPRI: 34, ACFIN: 36, REINT: 5, SEGUNDOS: 1205,
        CONTENIDOS: '+6=1/4 | V=2/16 | 7+=0/3', CURSO: 'V7 en inversión=3/20 | I=0/12', CODIGO: `;A-7 · V7 en inversión;2026-12-10 18:50;8;8;si;${NOTA};${NOTAFIN};40;34;85;36;90;5;1205` } }));
    const distintas = [];
    let fecha = true;
    for (const f of fichas) {
      const delFormulario = enviarFormulario_(formulario, hoja, sitio, f);
      hoja.appendRow(hacerFila(f, sitio, ancho));
      const delPuente = buscar_(hoja, sitio['Pasada'], f.id);
      if (!delFormulario || !delPuente) throw new Error(`no aparece la fila ${delFormulario ? 'del puente' : 'del formulario'}`);
      for (const r of Object.keys(COLUMNAS)) {
        if (['Timestamp', 'Email Address', 'Nombre y apellidos', 'Origen', 'Pasada', 'Solución vista'].includes(r)) continue;
        const suya = como_(hoja, delFormulario, sitio[r]), mia = como_(hoja, delPuente, sitio[r]);
        if (suya !== mia) distintas.push(`${r}: formulario ${suya} · puente ${mia}`);
      }
      fecha = fecha && hoja.getRange(delPuente, sitio['Timestamp'] + 1).getValue().toISOString !== undefined;
      for (const n of [delFormulario, delPuente].sort((a, b) => b - a)) hoja.deleteRow(n);
    }
    apunta(!distintas.length, `Misma fila que el formulario, columna a columna${distintas.length ? `. NO, se diferencian en:\n        ${distintas.join('\n        ')}` : ''}`);
    apunta(fecha, 'Timestamp es una fecha de verdad');
  });

  intenta('Cortada a medias', () => {
    const f = pendiente();
    hoja.appendRow(hacerFila(f, sitio, ancho));          // escrita, pero sin marcar: como si se hubiera cortado ahí
    SpreadsheetApp.flush();
    unaPasada_({ limite: 1 });
    apunta(cuantas().filter((x) => x === f.id).length === 1 && (pendiente() || {}).id !== f.id, 'Si se corta después de escribir, no se repite');
  });

  intenta('Formulario y puente a la vez', () => {
    const antes = hoja.getLastRow(), f = pendiente();
    enviarFormulario_(formulario, hoja, sitio, f);
    unaPasada_({ limite: 2 });
    enviarFormulario_(formulario, hoja, sitio, f);
    const ids = cuantas();
    apunta(hoja.getLastRow() === antes + 4 && new Set(ids).size === ids.length, `Las filas del formulario y las del puente conviven (${hoja.getLastRow() - antes} de 4)`);
  });

  intenta('Título con fórmula', () => {
    const f = pendiente(), malo = { ...f, id: 'prueba-de-formula', valores: { ...f.valores, PRACTICA: '=1+1', CONTENIDOS: '+6=0/3', CURSO: '=HYPERLINK("x")' } };
    hoja.appendRow(hacerFila(malo, sitio, ancho));
    SpreadsheetApp.flush();
    const fila = buscar_(hoja, sitio['Pasada'], malo.id), celdas = hoja.getRange(fila, 1, 1, ancho);
    apunta(!celdas.getFormulas()[0].some(Boolean) && celdas.getValues()[0][sitio['Práctica']] === '=1+1', 'Un título que parece una fórmula se queda en texto');
    hoja.deleteRow(fila);
  });

  intenta('Listones', () => {
    const { listones, avisos } = unaPasada_({ limite: 0 });
    const de = (modo, leccion) => ((listones || []).find((l) => l.asignatura === 'A3' && l.modo === modo && l.leccion === leccion) || {}).minimo;
    apunta(de('Análisis', null) === 6 && de('Análisis', 'A-7') === 9 && de('Análisis', 'A-20') === 9 && de('Análisis', 'A-21') === undefined && avisos.some((a) => a.includes('«app:Audicion»')),
      `Listones copiados (${(listones || []).length}); avisos: ${avisos.join(' ')}`);
  });

  intenta('Velocidad', () => {
    const vacias = [1, 2, 3, 4, 5].map(() => unaPasada_({ limite: 0 }).segundos), r = unaPasada_({ limite: 20 });
    apunta(true, `Pasada sin nada nuevo: ${vacias.map((s) => s.toFixed(1)).join(', ')} segundos. Con ${r.escritas} fichas: ${r.segundos.toFixed(1)}. Quedan ${r.quedan}.`);
  });

  intenta('Copia de seguridad', () => {
    const comienzo = Date.now(), { carpeta, cuenta } = copia_();
    apunta(cuenta.registros > 0 && cuenta.personas > 0, `Copia de seguridad en Drive, «${carpeta.getName()}»: ${cuenta.pasadas} fichas y ejercicios, ${cuenta.registros} anotaciones, ${((Date.now() - comienzo) / 1000).toFixed(1)} segundos`);
  });
  intenta('Correo de resumen', () => apunta(true, resumen_() ? 'Correo de resumen enviado: mira tu bandeja' : 'Sin correo de resumen: no había nada nuevo'));

  console.log(`\nCOPIA DESDE AQUÍ\n${partes.join('\n')}\nHoja: idioma ${libro.getSpreadsheetLocale()}, zona ${libro.getSpreadsheetTimeZone()}\nHASTA AQUÍ\n\nLa hoja de pruebas: ${libro.getUrl()}`);
}

// Crea la hoja y el formulario la primera vez; después usa los mismos. Apunta cuáles son nada más crearlos:
// si algo falla después, al ejecutar otra vez sigue donde estaba en vez de crear otros.
function prepararHoja_() {
  if (propiedad_('HOJA') && !propiedad_('FORMULARIO')) throw new Error('Ya hay una propiedad HOJA que no he creado yo. No he tocado nada.');
  if (!propiedad_('HOJA')) {
    const nuevo = SpreadsheetApp.create(NOMBRE), f = FormApp.create(NOMBRE);
    ponerPropiedad_('FORMULARIO', f.getId());
    ponerPropiedad_('HOJA', nuevo.getId());
  }
  const libro = SpreadsheetApp.openById(propiedad_('HOJA')), formulario = FormApp.openById(propiedad_('FORMULARIO'));
  if (libro.getName() !== NOMBRE) throw new Error('La propiedad HOJA apunta a una hoja que no es la de pruebas. No he tocado nada.');

  if (!libro.getSheetByName(PONDERACION)) {
    libro.setSpreadsheetLocale('es_ES');
    libro.setSpreadsheetTimeZone('Europe/Madrid');
    libro.insertSheet(PONDERACION).getRange(1, 1, 7, 7).setNumberFormat('@').setValues([
      ['Asignatura', 'Bloque', 'Puntos', 'Fuente', 'Listón', 'Excluido', 'Listón por tema'],
      ['A3', 'Análisis armónico', '0,5', 'app:Análisis', '6', '', 'A-7 a A-20: 9'],
      ['A3', 'Bajo', '0,5', 'app:Armonización de bajo', '6', '', 'A-7 a A-20: 9'],
      ['A3', 'Soprano', '0,5', 'app:Armonización de soprano', '6', '', 'A-7 a A-20: 9'],
      ['A4', 'Análisis armónico', '0,5', 'app:Análisis', '9', '', ''],
      ['A4', 'Audición', '0,5', 'app:Audicion', '8', '', ''],          // sin tilde, a propósito: ha de avisar
      ['A4', 'Examen', '6', 'examen', '', '', '']]);
    SpreadsheetApp.flush();
  }

  const rotulos = Object.keys(COLUMNAS), puestas = formulario.getItems().map((x) => x.getTitle());
  for (const r of rotulos.slice(1, 19)) if (!puestas.includes(r)) (/apariciones|Código/.test(r) ? formulario.addParagraphTextItem() : formulario.addTextItem()).setTitle(r);
  try { formulario.setCollectEmail(false); } catch (e) { /* el centro puede no dejar cambiarlo */ }
  try { formulario.setPublished(true); } catch (e) { /* en los formularios antiguos no hace falta */ }

  if (!libro.getSheetByName(RESPUESTAS)) {
    // Google crea aquí la pestaña de respuestas. A veces no se ve hasta la ejecución siguiente.
    if (!propiedad_('UNIDOS')) { formulario.setDestination(FormApp.DestinationType.SPREADSHEET, libro.getId()); ponerPropiedad_('UNIDOS', 'sí'); }
    let suya;
    for (let i = 0; i < 10 && !suya; i++) {
      Utilities.sleep(2000);
      SpreadsheetApp.flush();
      suya = SpreadsheetApp.openById(libro.getId()).getSheets().find((h) => h.getFormUrl());
    }
    if (!suya) throw new Error(`Google aún no enseña la pestaña de respuestas. Pulsa Ejecutar otra vez: sigo donde estaba. (Veo: ${libro.getSheets().map((h) => `${h.getName()}, ${h.getLastColumn()} columnas`).join('; ')})`);
    suya.setName(RESPUESTAS);
    SpreadsheetApp.flush();
  }
  const hoja = libro.getSheetByName(RESPUESTAS) || SpreadsheetApp.openById(libro.getId()).getSheetByName(RESPUESTAS);
  hoja.getRange(1, 1).setValue('Timestamp');              // en una cuenta en español la llama «Marca temporal»
  const cabecera = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0], faltan = rotulos.slice(19).filter((r) => !cabecera.includes(r));
  if (faltan.length) hoja.getRange(1, cabecera.length + 1, 1, faltan.length).setValues([faltan]);
  SpreadsheetApp.flush();
  const { avisos } = situar(hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0], rotulos, RESPUESTAS);
  if (avisos.length) throw new Error(`La pestaña de respuestas no ha quedado como esperaba: ${avisos.join(' ')}`);
  return { libro, formulario };
}

// Manda la ficha por el formulario, como hace hoy Armonizar, y dice en qué fila ha caído.
function enviarFormulario_(formulario, hoja, sitio, f) {
  const v = f.valores, marca = `${v.CODIGO} ${Utilities.getUuid()}`;
  const va = { 'Email Address': 'formulario@example.com', 'Práctica': titulo(f), 'Fecha y hora': v.FECHA, 'Nota sobre 10 (primer intento)': v.NOTA,
    'Nota sobre 10 (tras corregir)': v.NOTAFIN, 'Ejercicios hechos': v.HECHOS, 'Ejercicios de la ficha': v.PREVISTOS, '¿Ficha completa?': v.COMPLETA, 'Notas del bajo en total': v.TOTAL,
    'Aciertos al primer intento': v.ACPRI, 'Aciertos tras corregir': v.ACFIN, 'Reintentos': v.REINT, 'Tiempo de trabajo (segundos)': v.SEGUNDOS,
    'Acordes: fallos por apariciones': v.CONTENIDOS, 'Código de la práctica': marca, 'Contenidos del curso: fallos por apariciones': v.CURSO, 'Modo': v.MODO };
  const respuesta = formulario.createResponse();
  for (const item of formulario.getItems()) {
    const valor = va[item.getTitle()];
    if (valor === undefined || valor === '') continue;
    respuesta.withItemResponse((item.getType() === FormApp.ItemType.TEXT ? item.asTextItem() : item.asParagraphTextItem()).createResponse(String(valor)));
  }
  respuesta.submit();
  for (let i = 0; i < 15; i++) {
    Utilities.sleep(2000);
    const fila = buscar_(hoja, sitio['Código de la práctica'], marca);
    if (fila) { hoja.getRange(fila, sitio['Código de la práctica'] + 1).setValue(texto(v.CODIGO)); SpreadsheetApp.flush(); return fila; }
  }
  return null;
}
function buscar_(hoja, columna, valor) {
  SpreadsheetApp.flush();
  const i = hoja.getLastRow() < 2 ? -1 : hoja.getRange(2, columna + 1, hoja.getLastRow() - 1, 1).getValues().findIndex(([x]) => x === valor);
  return i < 0 ? null : i + 2;
}
// Lo que un guion lee de una celda: qué clase de dato es, su valor y cómo se ve.
function como_(hoja, fila, columna) {
  const c = hoja.getRange(fila, columna + 1), v = c.getValue(), fecha = v.toISOString !== undefined;
  return `${fecha ? 'fecha' : typeof v} ${fecha ? v.toISOString() : JSON.stringify(v)} (se ve «${c.getDisplayValue()}»)`;
}
