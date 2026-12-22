# Petición para Armonizar: que la práctica se guarde sola

Para quien lleva `djvgon/armonizar`. El cambio ya está escrito y probado sobre el commit `94ab2ae` (versión
`20261221-2045`): está en `enganche.patch`, en esta carpeta. Tu trabajo es aplicarlo, leerlo, adaptarlo a lo que
haya cambiado desde entonces y probarlo. Si prefieres escribirlo a tu manera, vale igual mientras cumpla el
apartado «Qué tiene que pasar».

**No lo publiques hasta que Diego te diga el día.** La pieza común apunta todavía al proyecto de pruebas: si
Armonizar sale antes, los alumnos de verdad encontrarían una puerta por la que no pueden pasar. Trabaja en una
rama y no la unas a la que publica GitHub Pages.

## Cómo aplicarlo

```bash
git clone https://github.com/djvgon/puente-de-mando      # al lado de tu carpeta armonizar
cd armonizar
git switch -c registro
git apply --3way ../puente-de-mando/armonizar/enganche.patch
git rm envio.json
```

Si esta carpeta no aparece en `puente-de-mando`, es que la propuesta aún no está unida: `git switch
claude/project-thread-m6vili`.

Después, lo que es tuyo y el parche no toca:

1. Pon la marca de versión nueva donde siempre. El parche añade `js/puente.js?v=20261221-2045` en `index.html` y
   en `contrapunto.html`: cámbiala con las demás.
2. Actualiza `BITACORA.md` y `ESPECIFICACION.md`, que todavía describen el envío por formulario y `envio.json`.

## Qué cambia, archivo por archivo

| Archivo | Cambio |
|---|---|
| `js/puente.js` | **Nuevo.** Lo único que habla con la pieza común. Su cabecera explica cómo se usa |
| `js/app.js` | Espera a la cuenta antes de leer la dirección; abre, retoma y termina la pasada; manda la foto de cada «Comprobar»; pantalla final sin envío |
| `js/contrapunto.js` | Lo mismo en su pantalla. Título que empieza por `Co-1`. «Ver la solución», solo tras el primer «Comprobar». La práctica libre también se registra, como ejercicios sueltos |
| `js/registro.js` | Conserva el ejercicio a medias, con su primer intento. Fuera el nombre del alumno, el informe para copiar y el CSV |
| `js/envio.js` | Se queda en `nombreDeModo` y `valores`, con el nombre vacío en `ALUMNO` y en `CODIGO` |
| `envio.json` | Se borra: ya no hay formulario, y los listones los da la pieza |
| `js/version.js` | No salta a la versión nueva mientras la dirección trae la vuelta de Google |
| `js/banco.js` | `codigoDeFicha` pasa aquí, porque ahora lo usan las dos pantallas |
| `js/estructuras.js`, `js/cifrados.js` | Lo que se oye en las ventanas de ayuda se apunta en la práctica que las abrió |
| `index.html`, `contrapunto.html`, `css/estilo.css` | El sitio de la barra, de la puerta y de los avisos |
| `configurar.html`, `js/configurador.js` | Fuera la plantilla del formulario y la descarga de `envio.json`. Siguen las direcciones de la hoja y del cuaderno |

**Un fallo que ya estaba**, arreglado de paso en una línea (`cargar`, en `js/app.js`): `estado.tocadas` se quedaba
con el tamaño del ejercicio anterior. Tras corregir un ejercicio, si otro posterior tenía más notas, al contestar
en las que sobraban la página daba un error, no avanzaba y no pintaba la respuesta. Se reproduce en `94ab2ae` con
una ficha de A-10. Puedes llevarlo ya a la versión publicada, sin esperar al resto.

## Qué tiene que pasar

**Entrar**
- Una ficha repartida (`#f=`) o un ejercicio repartido (`#e=`) piden haber entrado. La práctica libre y `#ej=`, no.
- Si la pieza no carga o la entrada falla, se practica igual, sin guardar y diciéndolo.
- `await Puente.preparar()` va antes de leer `location.hash`: al volver de Google, la ficha la repone la pieza.

**Guardar**
- Toda ficha terminada se guarda, llegue o no al listón. Con ella van los valores de `Envio.valores`.
- El tema va como dato, en `lecciones`: `["A-7"]`, `["Co-1"]`; si la ficha mezcla temas, todos los que han tocado.
- Nunca un nombre ni un correo.
- Los `datos` de la foto cumplen el formato declarado en `base-de-datos/002-armonizar.sql`. **Un campo de más y la
  base de datos rechaza la foto**: si necesitas otro, pídelo antes.
- Un ejercicio suelto abre su pasada al primer uso, no al aparecer, para no dejar pasadas vacías.

**Retomar**
- `pasada.id` se guarda en `armonizar.ficha`. Si `retomarFicha` da `null`, se empieza otra ficha sin enseñar la
  anterior: en un ordenador compartido puede ser de otro alumno.
- El ejercicio que estaba a medias conserva su primer intento, también si era el primero de la ficha y si se
  recarga dos veces. Sus casillas salen vacías.
- Contrapunto sigue empezando otra ficha al recargar. Diego lo ha dejado para más adelante.

**Apuntar**
- «Ver la solución», al pulsar el botón, no por `mostrarSolucion`, que se activa también solo.
- Escuchas: `tono`, `propuesta`, `propio`, `acorde`. Ayudas: `estructuras`, `cifrados`, `estructuras_oir`,
  `cifrados_oir`, `por_que`, `partitura_obra`. Controles: instrumento, posición melódica, sonar al elegir y leer en voz
  alta, al empezar cada ejercicio y al cambiarlos.

**Listón**
- `Puente.liston()` da el mínimo de la hoja de Diego para ese alumno, modo y tema. Con `null` (no tiene, o no se ha
  podido saber) no se dice nada de mínimos ni sale el dragón.

**Textos** (aprobados por Diego el 22 de diciembre de 2026; ya están así en el parche)

| Dónde | Texto |
|---|---|
| Enunciado | Se guarda sola. Contará como entregada cuando termines los N ejercicios. |
| Llega al mínimo | ¡Ficha superada! |
| No llega | Para que cuente hay que llegar al 9. Al repetirla salen fragmentos nuevos y cuenta tu mejor intento. |
| Debajo de la nota | Se guarda sola: no tienes que enviar nada. |
| Ha entrado un profesor | Has entrado como profesor: esta práctica no se guarda. |
| Se empezó sin cuenta | Esta práctica no se guarda, porque la empezaste sin entrar con tu cuenta. |
| Contrapunto, sin comprobar todo | Has comprobado X de N: para que cuente como terminada hay que comprobarlos todos. |

El aviso a quien entra con una cuenta que no está en la lista también está aprobado. Lo enseña la barra de la pieza
común, así que en Armonizar no hay que escribirlo ni cambiarlo:

> Esta cuenta no está en la lista de tu profesor. Si tienes otra, la del centro, prueba con ella. Si ya es esa, no te
> preocupes: tu profesor verá que has intentado entrar y podrá añadirte. Si te corre prisa, díselo tú también.

## Cómo probarlo

Con Docker y Playwright, desde la carpeta `puente-de-mando`, contra tu propia carpeta:

```bash
ARMONIZAR=../armonizar base-de-datos/pruebas/levantar.sh armonizar/pruebas/armonizar.test.mjs
```

Levanta una copia local de la base de datos con alumnos inventados y hace 18 comprobaciones en un navegador.
Para probar el parche tal como está aquí, `ARMONIZAR=$(armonizar/pruebas/preparar.sh)`.

Con Google de verdad solo se puede probar en una dirección publicada que esté admitida en Supabase. De la de
Armonizar se encarga Diego.

## El día de la publicación

1. Diego confirma que la pieza apunta al proyecto definitivo y que está admitida la dirección de Armonizar.
2. Publicas. Las páginas abiertas se actualizan solas.
3. Las fichas que alguien tuviera a medias con la versión anterior empiezan de nuevo.
4. Si algo va mal, se vuelve a `v2026.12.21-estable`, que conserva el formulario. Mientras se pueda necesitar, el
   formulario no debe cerrarse.

## Lo que se sabe y se deja así

- Si la pieza no carga justo al volver de Google, la ficha se pierde de la dirección: hay que abrir otra vez el enlace.
- Quien empieza sin cuenta y entra a mitad sigue sin guardar esa ficha; se le ofrece «Empezar de nuevo y guardarlo».
