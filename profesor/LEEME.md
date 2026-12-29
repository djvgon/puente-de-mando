# La vista de profesor

Lo que ha hecho cada alumno, intento a intento, y la lista del curso. Se abre en `/profesor/` y solo entra el profesor.

| Archivo | Para qué sirve |
|---|---|
| `principal.js` | Quién puede pasar |
| `vista.js` | Las pantallas: la clase, un alumno, una ficha y en conjunto |
| `anotar.js` | Anotar en clase los ejercicios escritos: temas, alumno y errores, y la nota se calcula sola |
| `presencia.js` | Trabajando, parado o fuera, y a partir de cuánto tiempo |
| `lista.js` | La lista del curso: cargarla, dar de alta, descartar y borrar |
| `indice.js`, `indice/` | «Temas»: el índice de A3 y A4 con los fragmentos de cada tema y las preguntas de cada cuestionario |
| `material.js` | «Buscar en todo el material»: el buscador, con la partitura de cada fragmento |
| `graficos.js`, `piezas.js` | El calendario y las barras; fechas, y los nombres que se leen de cada ayuda, escucha e instrumento |
| `ejemplo/`, `pruebas/grabar-ejemplo.mjs` | La misma vista con una clase inventada y grabada, para enseñarla sin entrar |
| `pruebas/profesor.test.mjs`, `pruebas/temas.test.mjs` | Las comprobaciones, en un navegador de verdad. La segunda no necesita la base de datos |

**La página no protege nada.** Quien la abra sin ser el profesor no ve nombres porque la base de datos no se los da
(`../base-de-datos/003-profesor.sql`), no porque la página los esconda.

- Lo que viene de la base de datos se pinta siempre como texto (`h`, en `piezas.js`), nunca como HTML: un título
  puede haberlo escrito cualquiera, y aquí hay nombres de alumnos.
- Horas y días, en la hora de Madrid. El tiempo se cuenta por la diferencia entre cada anotación y la anterior de la
  misma ficha, y se apunta a la hora de la segunda.
- «Practicando ahora» es quien ha tenido una ficha abierta en los últimos diez minutos. Se mira cada cinco segundos. Cuándo se pasa a
  «Parado» (un minuto sin tocar) y a «Fuera» (cinco segundos) lo decidió Diego, y se cambia en `presencia.js`.
- Los avisos «En tu hoja» y cuándo pasaron las fichas los deja el puente (`../puente/`).
- Anotar en clase sigue la pantalla que Diego encargó el 8 de diciembre: mismas familias, mismos descuentos (solo el peor error de escritura y el
  peor de sintaxis) y mismo tope por la lección. Los errores están en `anotar.js` y en `012-anotaciones.sql`: se cambian en los dos.
- Lo anotado que no se ha podido guardar se queda en el aparato, sin nombres, y se envía al volver a abrir la vista.
- Lo anotado pasa a la pestaña «Anotaciones» de la hoja con el puente (`../puente/`).
- Las notas son las que calculó la aplicación. Aquí no se calcula ninguna nota de evaluación.
- Si una aplicación nueva guarda ayudas o escuchas con otros nombres, salen tal cual hasta que se añadan en `piezas.js`.

Para entrar con Google, Supabase ha de tener esta dirección en **Redirect URLs**.

Comprobaciones: `base-de-datos/pruebas/levantar.sh profesor/pruebas/profesor.test.mjs`.

## Poner al día «Temas»

- **Lo publicado en Armonizar no hay que tocarlo**: la pantalla lee su banco cada vez que se abre. Si no puede, enseña lo que se guardó en `indice/datos.json` y lo dice.
- **Fragmentos preparados y sin publicar**: una línea por fragmento en `indice/preparados.json`, con `tema` (los de `indice/temas.js`), `procedencia` (`coral`, `real`, `reduccion`,
  `as`, `app`), `estado` (`revisar` o `preparado`, que es ya aprobado por Diego), `obra`, `contenido` (`V/V`…) y, si se sabe, `fuente`: el mismo nombre de archivo que llevará en el
  banco. Al publicarse no se borra: por `fuente` se reconoce y pasa a contar como publicado.
- **De dónde viene un fragmento publicado que no lo dice**: `procedencias`, en el mismo archivo: `{ "A-5-01": "as" }`.
- **Todo el material** (partituras, lo que no vale, lo que se dijo de cada fragmento, melodías de los cuestionarios): `indice/material.json` e `indice/dibujos/`. **No están en este repositorio, que es público**: se montan aparte y la pantalla funciona sin ellos, con los enlaces de siempre. `estado` manda sobre el de `preparados.json`; con `aparte`, el fragmento se puede buscar pero no se suma en su tema.
- **Corregir en la ficha**: solo si a `montar` (`vista.js`) se le da un `almacen`: `escuchar(alLlegar, alFallar)`, que da todos los apuntes, y `poner(id, apunte)`. Hoy lo lleva solo la vista previa; publicado, la pantalla es de consulta. Los apuntes se suman a los datos de origen sin tocarlos (`aplicar`, en `indice/temas.js`).
- **Ida y vuelta con MuseScore** (`musescore.js`, `zip.js`): si el `almacen` trae `bajar({ filename, data })` y `dibujar(musicxml)`, cada ficha con `partitura` se puede descargar y devolver corregida. La que vuelve es una petición con `partitura: { nombre, tipo, datos }` (MusicXML comprimido, o el `.mscz` tal cual, en base64); no cambia la de la ficha. Las partituras van en `indice/partituras/`, que tampoco está aquí.
- **Cuestionarios**: `node profesor/indice/contar.mjs --armonizar ../armonizar`, y `--preparado otra-rama/reglas` por cada rama con ejercicios sin publicar.
- **Los temas**: su nombre y su orden, en `indice/temas.js`. El número es el de su lección en Armonizar. Un nombre nuevo de Armonizar se añade en `en`; si falta, sus fragmentos salen en «Sin tema en el índice».
