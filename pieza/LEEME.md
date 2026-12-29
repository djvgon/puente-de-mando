# La pieza común

Se añade a una página para que el alumno entre con su cuenta y su actividad se guarde sola. No sabe nada
de armonía. `../demostracion/` es una aplicación pequeña que la usa de principio a fin.

| Archivo | Para qué sirve |
|---|---|
| `configuracion.js` | A qué proyecto se conecta y cómo se entra. Vale para todas las aplicaciones a la vez |
| `1.0.0/puente.js` | Lo que usa la aplicación |
| `1.0.0/entrada.js` | Entrar y salir. Lo único que hay que cambiar para entrar de otra forma |
| `1.0.0/cola.js`, `almacen.js`, `servicio.js` | Guardar en el aparato y enviar sin perder ni repetir |
| `1.0.0/presencia.js` | Avisar de si se está trabajando, parado o fuera de la página, para la vista de profesor |
| `1.0.0/barra.js` | Lo que se ve: quién practica, si se está guardando, entrar y salir |
| `pruebas/` | Las comprobaciones, en un navegador de verdad y provocando los fallos |

**Versiones.** Cada aplicación carga la carpeta de una versión. Cuando una aplicación ya usa una versión, esa
carpeta no se toca: los cambios van en otra (`1.0.1/`…), y cada aplicación pasa a ella cuando está probada.
La 1.0.0 está en borrador hasta que se apruebe.

## Cómo se usa

```js
const { crearPuente } = await import("https://djvgon.github.io/puente-de-mando/pieza/1.0.0/puente.js");
const puente = await crearPuente({ aplicacion: "armonizar", version: "20270105-0900", formatos: { foto: 1 } });
puente.ponerBarra(document.querySelector("#barra"));
```

Hay que esperar a `crearPuente` **antes de leer la dirección de la página**: al volver de Google repone la
que había, con su ficha. Tarda como mucho unos segundos aunque no haya red. Si el propio `import` falla, la
aplicación ha de seguir como para un visitante, con el aviso de que no se guarda.

| | |
|---|---|
| `puente.estado` · `puente.alCambiar(f)` | `dentro`, `alumno`, `profesor`, `nombre`, `pendientes`, `guardado`… |
| `await puente.ponerPuerta(elemento)` | Fichas repartidas: espera a que entre. `"dentro"`, o `"sin_guardar"` si la entrada falla y prefiere practicar como visitante |
| `{ aspecto: "armonizar" }`, segundo dato de `ponerBarra` y `ponerPuerta` | Los colores de Armonizar y, mientras todo va bien, solo un círculo con las iniciales. Sin él, el aspecto de siempre. El elemento lleva `data-forma="cuenta"` o `"caja"` para que la aplicación lo coloque |
| `{ novedad: { hasta, texto, guia, pasos, pie } }`, en `ponerPuerta` | Un aviso en la entrada que deja de salir solo pasado el día `hasta` |
| `puente.abrirFicha({ repartida, modo, titulo, lecciones, filtro, fragmentos })` | Empieza una pasada y la devuelve. `tipo: "ejercicio"` para uno suelto |
| `puente.retomarFicha(id, { ejercicio, segundos })` | Tras recargar. **`null` si es de otra persona, está terminada o no se conoce** |
| `pasada.foto({ ejercicio, segundos, aciertos, total, datos })` | Cada «Comprobar» |
| `pasada.suceso(tipo, { ejercicio, segundos, datos })` | Ayudas, escuchas, controles, solución |
| `pasada.terminar({ valores })` | Al llegar al final |
| `await puente.liston(modo, leccion)` | El mínimo; `null` si no tiene; `undefined` si ahora no se puede saber. Conviene pedirlo al abrir la ficha |
| `puente.apuntarError(texto)` | Un fallo de la aplicación |
| `await puente.pedir(ruta, cuerpo)` | Preguntar o mandar algo a la base de datos. La usa la vista de profesor; una aplicación de práctica no la necesita |

Ninguna función de guardar espera a la red ni lanza un error: se puede seguir en el acto. Al visitante se le da
una pasada con las mismas funciones, que no guardan nada.

**Lo que le toca a la aplicación**

- Guardar ella `pasada.id` con su ficha a medias, y al recargar llamar a `retomarFicha`. Si da `null`, empezar
  una ficha nueva **sin enseñar la anterior**: en un ordenador compartido puede ser de otro alumno.
- Si `alCambiar` dice que ahora hay otra persona dentro, empezar una ficha nueva.
- `ejercicio` cuenta desde 1. El número de intento lo pone la pieza y continúa tras recargar; el primer
  intento que use la nota ha de ser también el primero de verdad.
- Toda ficha lleva título y lecciones (`["A-7"]`, `["Co-1"]`). Los `datos` cumplen el formato declarado en
  `../base-de-datos/`. Nunca un nombre ni un correo.

## Quién está trabajando

Desde que se abre una ficha, la pieza avisa sola de cuánto hace que se tocó la página y de si sigue delante: la aplicación no tiene que
hacer nada. Si se sale justo después de un suceso `ayuda`, se entiende que se está mirando la ayuda en su ventana. No puede saber qué
se mira en lugar de la página, y con la pantalla del móvil apagada también consta como fuera.

## Cómo se evita perder el trabajo

1. Todo se escribe en el aparato antes de intentar enviarlo, y solo se borra cuando el servicio contesta con su
   identificador. Una respuesta que no se entiende (el filtro de una red, por ejemplo) no cuenta.
2. Se envía en orden y se reintenta solo: a los pocos segundos, al volver la conexión y al volver a la página.
   Repetir un envío no duplica nada.
3. Cada envío lleva a su dueño, y solo sale con la sesión de su dueño. Si Ana sale dejando algo pendiente, se
   le avisa, y se envía cuando ella vuelva a entrar en ese aparato.
4. Lo que el servicio rechaza se aparta sin borrarse, para que no frene lo demás; se apunta en `errores` y se
   reintenta al abrir la página pasadas 12 horas.

**Lo que no puede evitar**: que se borren los datos del navegador antes de que vuelva la conexión (a mano, en una
ventana privada, o Safari tras días sin visitar la página), ni abrir la página sin conexión.

## Cambiar la forma de entrar

`metodo` en `configuracion.js`: `"codigo"` (llega al correo y se teclea; con un enlace a Google para el profesor),
`"google"` o `"clave"` (correo y contraseña). Se usa el código porque Google bloquea las cuentas de alumno mientras
el administrador del centro no autorice la aplicación. La vista de profesor pide Google por su cuenta. Lo que hay
que preparar en Supabase está en `../base-de-datos/LEEME.md`. Otra forma se añade en `METODOS`, en `entrada.js`. Lo guardado no cambia, porque la base de datos reconoce a cada
persona por su correo confirmado. Con Google, Supabase ha de tener en **Redirect URLs** la dirección de cada
página desde la que se entra.

## Comprobaciones

`base-de-datos/pruebas/levantar.sh pieza/pruebas/pieza.test.mjs`, con Docker y Playwright. Se pasan solas en cada
propuesta de cambio, en los motores de Chrome, Safari y Firefox.
