# La base de datos del registro

| Archivo | Para qué sirve |
|---|---|
| `001-registro.sql` | Las tablas, las reglas de quién ve qué y las órdenes que puede dar la página |
| `002-armonizar.sql` | Los modos de Armonizar y el formato declarado de lo que guarda |
| `pruebas/datos-inventados.sql` | Personas inventadas, solo para el proyecto de pruebas |
| `pruebas/permisos.test.mjs` | Los intentos de saltarse los permisos |
| `pruebas/levantar.sh` | Monta una copia de Supabase en un ordenador con Docker y pasa las comprobaciones |
| `pruebas/deshacer.sql` | Lo quita todo del proyecto de pruebas |

## Quién puede qué

| | Leer actividad | Guardar | Ver nombres |
|---|---|---|---|
| Sin entrar | nada | no | no |
| Ha entrado y no está en la lista del curso | nada | no | no |
| Alumno | solo lo suyo | solo a su nombre | no |
| Profesor | lo de sus alumnos, también los que se fueron | no (salvo que además sea alumno) | los de sus alumnos |

Nadie cambia ni borra nada desde la página. Quién llama se decide por el correo **confirmado** de la
cuenta, sea cual sea la forma de entrar. Por eso en Supabase ha de seguir activado «Confirm email».

## Qué se guarda

- **`pasadas`**: una por cada vez que se abre una ficha. Al terminar, los valores de la fila de la hoja.
- **`registros`**: cada «Comprobar» (`foto`) y cada suceso suelto. Lo común va en columnas; lo propio de
  la aplicación, en `datos`, y se rechaza si no cumple el formato declarado.
- **`errores`**: lo que falló al guardar.
- **`grupos`**, **`matriculas`** y **`listones`**.

Todo ello va con un código. Nombres y correos solo están en la zona `privado`, y en la lista de cuentas
del propio Supabase, de donde se borran a la vez.

## Órdenes de la página

`entrar` · `abrir_pasada` · `guardar_registro` · `terminar_pasada` · `apuntar_error` · `mi_liston`, y para el
profesor `nombres_de_mis_alumnos` y `entradas_rechazadas`. Repetir un envío con el mismo identificador no
duplica nada. Al retomar un ejercicio tras recargar, el número de intento continúa: el intento 1 que
llegó primero no se sustituye. Cada rechazo lleva en `details` un motivo fijo (`no_es_alumno`,
`faltan_ejercicios`, `formato_desconocido`…).
