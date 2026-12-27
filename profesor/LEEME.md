# La vista de profesor

Lo que ha hecho cada alumno, intento a intento, y la lista del curso. Se abre en `/profesor/` y solo entra el profesor.

| Archivo | Para qué sirve |
|---|---|
| `principal.js` | Quién puede pasar |
| `vista.js` | Las pantallas: la clase, un alumno, una ficha y en conjunto |
| `presencia.js` | Trabajando, parado o fuera, y a partir de cuánto tiempo |
| `precision.js` | La precisión de cada alumno y de la clase, y lo que más se falla |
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
- La precisión son los aciertos a la primera en la última hora: notas en Armonizar, preguntas en las reglas. En la de la clase todos pesan lo
  mismo. En «Lo que más se falla» va primero lo que falla más gente.
- Los avisos «En tu hoja» y cuándo pasaron las fichas los deja el puente (`../puente/`).
- Las notas son las que calculó la aplicación. Aquí no se calcula ninguna nota de evaluación.
- Si una aplicación nueva guarda ayudas o escuchas con otros nombres, salen tal cual hasta que se añadan en `piezas.js`.

Para entrar con Google, Supabase ha de tener esta dirección en **Redirect URLs**.

Comprobaciones: `base-de-datos/pruebas/levantar.sh profesor/pruebas/profesor.test.mjs`.
