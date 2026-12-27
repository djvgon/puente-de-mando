# La vista de profesor

Lo que ha hecho cada alumno, intento a intento, y la lista del curso. Se abre en `/profesor/` y solo entra el profesor.

| Archivo | Para qué sirve |
|---|---|
| `principal.js` | Quién puede pasar |
| `vista.js` | Las pantallas: la clase, un alumno, una ficha y en conjunto |
| `anotar.js` | Anotar en clase los ejercicios escritos: temas, alumno y errores, y la nota se calcula sola |
| `presencia.js` | Trabajando, parado o fuera, y a partir de cuánto tiempo |
| `lista.js` | La lista del curso: cargarla, dar de alta, descartar y borrar |
| `graficos.js`, `piezas.js` | El calendario y las barras; fechas, y los nombres que se leen de cada ayuda, escucha e instrumento |
| `ejemplo/`, `pruebas/grabar-ejemplo.mjs` | La misma vista con una clase inventada y grabada, para enseñarla sin entrar |
| `pruebas/profesor.test.mjs` | Las comprobaciones, en un navegador de verdad |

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
