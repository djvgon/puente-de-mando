# La base de datos del registro

| Archivo | Para qué sirve |
|---|---|
| `001-registro.sql` | Las tablas, las reglas de quién ve qué y las órdenes que puede dar la página |
| `002-armonizar.sql` | Los modos de Armonizar y el formato declarado de lo que guarda |
| `003-profesor.sql` | Los resúmenes que enseña la vista de profesor y las órdenes para llevar la lista del curso |
| `004-puente.sql` | Las órdenes del guion que lleva las fichas a la hoja, y las llaves con las que se presenta |
| `005-entrada.sql` | A qué correos se les envía un código para entrar |
| `006-contrapunto.sql` | Tres datos más en la foto de Contrapunto: qué nota se daba, el nivel y en qué voz |
| `010-presencia.sql` | Quién está trabajando ahora mismo: una fila por alumno, que se sustituye y se borra sola |
| `012-anotaciones.sql` | Los ejercicios escritos que el profesor corrige en clase, y su paso a la hoja |
| `013-melodia.sql` | Las tres respuestas del final de la melodía, en los cuestionarios de reglas |
| `018-menos-preguntas.sql` | Los candados, con 9 de 10; los monstruos, con 14 de 15 |
| `019-camino.sql` | En qué grupos está abierto el camino, en qué tema empieza y por cuál va la clase |
| `020-cruces-y-unisonos.sql` | Las respuestas de cruzamiento melódico y de unísonos, en los cuestionarios de enlaces |
| `014-banco.sql` | Los fragmentos del banco de Armonizar que el profesor envía desde el Configurador para que se publiquen |
| `016-material.sql` | Las partituras sin publicar y las correcciones del índice de temas, solo para el profesor |
| `correo/codigo.html` | El correo que recibe quien pide un código |
| `pruebas/datos-inventados.sql` | Personas inventadas, solo para el proyecto de pruebas |
| `pruebas/permisos.test.mjs` | Los intentos de saltarse los permisos |
| `pruebas/clase-inventada.sql`, `pruebas/actividad-inventada.mjs` | Una clase inventada con un trimestre de práctica, para ver la vista de profesor con datos |
| `pruebas/profesor.test.mjs` | Lo mismo que `permisos.test.mjs`, para lo que añade `003-profesor.sql` |
| `pruebas/levantar.sh` | Monta una copia de Supabase en un ordenador con Docker y pasa las comprobaciones |
| `pruebas/deshacer.sql` | Lo quita todo del proyecto de pruebas |

## Quién puede qué

| | Leer actividad | Guardar | Ver nombres |
|---|---|---|---|
| Sin entrar | nada | no | no |
| Ha entrado y no está en la lista del curso | nada | no | no |
| Alumno | solo lo suyo | solo a su nombre | no |
| Profesor | lo de sus alumnos, también los que se fueron | solo lo que anota él (salvo que además sea alumno) | los de sus alumnos |
| El guion del puente, con su llave | todo | no; marca las fichas pasadas y sustituye los listones | sí |
| La llave de lectura | la actividad | no | no |

Nadie cambia ni borra la actividad desde la página. El profesor puede cambiar la lista de su curso y borrar el
nombre y el correo de un alumno suyo. Quién llama se decide por el correo **confirmado** de la
cuenta, sea cual sea la forma de entrar. Por eso en Supabase ha de seguir activado «Confirm email».

## Qué se guarda

- **`pasadas`**: una por cada vez que se abre una ficha. Al terminar, los valores de la fila de la hoja.
- **`registros`**: cada «Comprobar» (`foto`) y cada suceso suelto. Lo común va en columnas; lo propio de
  la aplicación, en `datos`, y se rechaza si no cumple el formato declarado.
- **`errores`**: lo que falló al guardar.
- **`privado.presencias`**: cuánto hace que cada uno tocó la página y si la tiene delante. Una sola fila por alumno, sin historial;
  se borra cuando lleva una hora sin renovarse.
- **`anotaciones`**: los ejercicios escritos que el profesor corrige en clase: temas, qué ha fallado y nota. La nota la calcula la base de datos.
  Las escribe solo él, con `anotar`; las que deshace se quedan con su fecha y no cuentan. El alumno todavía no las ve.
- **`privado.material`** y **`privado.material_apuntes`**: el índice de temas que no es público, y lo que el profesor corrige y pide en él. Nada de los
  alumnos. No entran en la copia de seguridad nocturna: el material se vuelve a cargar con su archivo, y los apuntes se guardan con el botón de la pantalla.
- **`grupos`**, **`matriculas`** y **`listones`**.

Todo ello va con un código. Nombres y correos solo están en la zona `privado`, y en la lista de cuentas
del propio Supabase, de donde se borran a la vez.

## Entrar con un código

Quien entra escribe su correo, recibe un código y lo teclea. En Supabase hace falta:

1. **Authentication > Emails > SMTP Settings**: un servicio de correo propio. El incorporado solo escribe a los
   miembros del proyecto, dos correos por hora, y no deja cambiar el texto.
2. **Authentication > Emails > Templates**: el texto de `correo/codigo.html` en «Confirm sign up» (la primera vez
   de cada persona) **y** en «Magic link or OTP» (las siguientes). Si una se queda sin cambiar, llega un enlace en
   vez de un código.
3. **Authentication > Rate Limits**: subir el tope de correos por hora, que se queda en 30 al poner el servicio.
4. **Authentication > Hooks > Before User Created**: la función `privado.puede_tener_cuenta`, de `005-entrada.sql`,
   y en `privado.centros` los `dominios` del centro. Sin ella se entra igual de seguro, pero cualquiera podría
   hacer que se enviaran códigos a direcciones ajenas al centro.

Topes que no dependen del servicio de correo: un código por persona cada 60 segundos, y 30 peticiones cada 5
minutos desde una misma conexión, que es la de toda un aula.

## Órdenes de la página

`entrar` · `abrir_pasada` · `guardar_registro` · `terminar_pasada` · `apuntar_error` · `mi_liston`, y para el
profesor `nombres_de_mis_alumnos`, `entradas_rechazadas`, `cargar_lista`, `dar_de_alta`, `descartar_entrada` y
`borrar_alumno`. Los resúmenes (`practica`, `uso_de_la_escucha`, `pasadas_de`, `resumen_de_alumnos`,
`practicando_ahora`) no tienen permisos propios: cada uno ve en ellos solo lo que ya podía leer. Repetir un envío con el mismo identificador no
duplica nada. Al retomar un ejercicio tras recargar, el número de intento continúa: el intento 1 que
llegó primero no se sustituye. Cada rechazo lleva en `details` un motivo fijo (`no_es_alumno`,
`faltan_ejercicios`, `formato_desconocido`…).
