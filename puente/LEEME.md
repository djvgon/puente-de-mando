# El puente a la hoja

Un guion de Google (Apps Script) que corre en la cuenta del profesor. Es provisional: desaparece cuando las notas
se calculen en la base de datos.

| Archivo | Para qué sirve |
|---|---|
| `puente.gs` | El guion |
| `pruebas/pruebas.gs` | Solo para probar en Google: crea una hoja y un formulario con alumnos inventados y lo comprueba todo |
| `pruebas/puente.test.mjs`, `pruebas/google-de-mentira.mjs` | Las comprobaciones de fuera de Google, con sus servicios imitados y la base de datos de verdad |
| `../base-de-datos/004-puente.sql`, `012-anotaciones.sql` | Las órdenes a las que puede llamar, y su llave |

## Qué hace

**Cada 5 minutos** (`pasar`)
1. Pide las fichas repartidas y terminadas que aún no están en la hoja, lleguen o no al listón. Los ejercicios sueltos y la
   práctica libre no pasan.
2. Añade una fila por ficha al final de `Form Responses 1`, buscando cada columna por su rótulo. No toca nada más.
3. Comprueba en la columna `Pasada` que están escritas, y solo entonces las marca. Si se corta por medio, la vez
   siguiente ve las que ya estaban y no las repite.
4. Copia los listones de `Ponderación` y deja los avisos en la vista de profesor.
5. Añade al final de `Anotaciones` lo anotado en clase, con el mismo formato que la pantalla de la hoja y con la evaluación que diga la
   pestaña `Evaluación`. La columna `id` sirve para no repetir. Si se deshace una anotación, le borra allí la nota y deja la fila.

**Cada noche** (`noche`): copia de seguridad en una carpeta de Drive (se guardan 30) y un correo de resumen, solo si
hay algo nuevo.

## Lo que conviene saber

- **La llave** va en las propiedades del guion (`LLAVE`), nunca en el código. Solo sirve para las órdenes de
  `004-puente.sql`: leer, marcar, sustituir los listones y anotar avisos. No borra ni cambia actividad. Puede leer nombres y
  correos, así que es tan delicada como la copia. Para cambiarla: `select privado.crear_llave('puente', código del profesor)`
  en el panel de Supabase; la anterior deja de valer. Con `'lectura'` se crea otra que solo ve la actividad, sin nombres.
- **Si algo no cuadra, avisa y no elige**: falta una columna o está dos veces (no escribe nada hasta que se arregle), un
  listón mal escrito, un modo que no existe, dos bloques para el mismo modo.
- **Si falla la lectura de `Ponderación`**, sigue la última copia. Si el puente lleva una hora fallando, un correo.
- **El título pasa tal cual**, salvo en Contrapunto, donde se le pone delante su código si no lo lleva. Una ficha con
  título propio que no diga el tema llega sin tema a la hoja, igual que hoy.
- **Los textos se escriben como texto.** Un título que empiece por `=` no se ejecuta.
- **Borrar una fila de la hoja a mano** no la hace volver.
- **Al borrar a un alumno**, su nombre sigue en las copias de seguridad hasta que caduquen, a los 30 días.

## Listón por tema

`A-7 a A-20: 9 · A-5: 6`. También `Co-1 a Co-3: 6`. Son las mismas reglas que en los dos guiones que calculan las notas:

- El prefijo, `A-` o `Co-`, va **delante de cada número**. No valen `7: 9`, `A-7 a 20: 9` ni `7 a A-20: 9`.
- Separan `·`, `;` y el salto de línea. No separan la coma, `/` ni `|`.
- `A-5: 0` deja ese tema sin listón, aunque haya uno general.
- Un trozo mal escrito da aviso y no estropea los demás; en esos temas vale el general. Igual si un tema sale con dos
  listones distintos.

## Rehacer la base de datos desde una copia

Cada `.json` de la copia es una tabla, o un trozo. Se cargan en el orden de `TABLAS` (en `puente.gs`) con
`insert into tabla overriding system value select * from jsonb_populate_recordset(null::tabla, '…')`.

## Comprobaciones

`base-de-datos/pruebas/levantar.sh puente/pruebas/puente.test.mjs`, desde la raíz. En Google, `probarTodo`.
