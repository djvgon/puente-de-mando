# Cuestionarios de Armonía

La página del estudiante: tres pestañas (Escalas y acordes, Reglas de escritura, Sintaxis armónica) con sus candados.
Están construidas las reglas Y del tema 4 (se ve un acorde a cuatro voces) y las XN (dos acordes enlazados, en escritura
de piano o de coro): se dice si está bien escrito o qué regla rompe. Lo contestado se guarda en el registro con la [pieza común](../pieza/LEEME.md); sin entrar, se practica sin guardar.
Sintaxis armónica no tiene ejercicios propios: sus candados llevan a las fichas de Armonizar.

| Archivo | Para qué sirve |
|---|---|
| `acordes.js` | Las reglas: genera los acordes, dice qué regla rompe cada uno y redacta la explicación |
| `enlaces.js` | Lo mismo con los enlaces de dos acordes: quintas y octavas, seguidas y directas |
| `enlaces-xs.js` | Las XS: nota común, movimientos pequeños y notas tendenciales |
| `melodia.js` · `dibujo-melodia.js` | Las M: final, punto culminante, alteraciones en menor, saltos y extremos · cómo se dibujan |
| `repertorio.js` | Las cien melodías de los cuestionarios, veinte por regla. No salen otras: para cambiar una, se cambia aquí |
| `armonizadas.js` | Las otras tres voces de cada una de las cien, con su cifrado |
| `catalogo.js` | Qué se puede practicar: las reglas, sus prácticas y a qué regla cuenta cada error |
| `practica.js` | Qué acorde sale después |
| `repaso.js` | El repaso espaciado y cómo se lleva cada regla, a partir de lo contestado |
| `cuestionarios.js` · `principal.js` | Las pantallas · unirlas al registro |
| `fichas.js` | Los candados de Sintaxis armónica |
| `partitura.js` · `dibujo-enlaces.js` · `platillo.js` · `monstruo.js` · `sonido.js` · `piano.js` (Salamander Grand Piano, de Alexander Holm, CC BY 3.0) · `raton.js` | Los dibujos y el sonido |
| `ejemplo/` | Las mismas pantallas con datos inventados, para enseñarlas |
| `../base-de-datos/007-reglas.sql` | Lo que necesita en el registro. **Se pega antes de publicar esta página** |
| `../base-de-datos/008-sin-reglas.sql` | Deja fuera a los grupos de Análisis, que no escriben. Mientras no se pegue, los cuestionarios son para todos |
| `../base-de-datos/009-ultimas-respuestas.sql` | El candado se abre con las últimas respuestas. **Se pega antes de publicar la página que lo usa** |
| `../base-de-datos/018-menos-preguntas.sql` | Cuántas respuestas se miran: 10 en los candados y 15 en los monstruos. **Se pega antes de publicar la página que lo usa** |
| `../base-de-datos/020-cruces-y-unisonos.sql` | Las respuestas de cruzamiento melódico y de unísonos. **Se pega antes de publicar la página que la usa** |
| `../base-de-datos/013-melodia.sql` | Las tres respuestas del final de la melodía. **Se pega antes de publicar la página que abre ese grupo** |

- **Direcciones** para enlaces y QR: `#incompleto`, `#alienigena`, `#tesitura`, `#distancia`, `#cruce`, `#unisono`, `#jefe`,
  `#seguidas-piano`, `#seguidas-coro`, `#directas-piano`, `#directas-coro`, `#cruce_melodico-coro`, `#unisonos-coro`, `#jefe-xn`, `#comunes`, `#cercanas`, `#tendenciales`, `#jefe-xs`, `#reposo`, `#culminante`, `#menor`, `#saltos`, `#extremas`, `#jefe-m`, `#sintaxis`. `#muestra` saca acordes al azar con su respuesta, para revisarlos.
- **Respuestas**: en cada práctica salen solo las de su regla y las de las dos que se repasan en ella, las mismas en todas sus preguntas (si salieran solo en la de repaso, la delatarían); con los monstruos, todas (`respuestasDe`). Con una sola regla, la mitad de los ejemplos están bien.
- **Candados**: se abren con un 9 en las últimas respuestas (9 de 10 seguidas; los monstruos, 14 de 15), así que un mal comienzo no deja sin opciones. Como poco son 10 preguntas; pasadas 40, el primer fallo termina la práctica. Con todos los de un grupo abiertos se puede ir a por su monstruo, que lo mezcla todo: 18 de 20, y cae en cuanto se queda sin vidas.
- **Enlaces**: como mucho una pareja de voces en falta y, si la hay, ninguna otra que lo parezca, aunque se admita. La mitad de los correctos llevan algo que parece un error y que la
  pauta admite (XN1e, XN2e, XN3e, XNe1). Lo que la pauta deja dudoso, como la quinta directa del V–I, no sale nunca.
- **Enlaces de las XS**: rompen una regla como mucho, y nunca llevan nada de lo que miran las XN. Lo discutible no sale: una nota común que solo tiene el
  bajo, la sensible interior que baja a la quinta de la tónica, la séptima que sube en el V4/3–I6. El bajo solo es un error si bastaba con cambiarlo de octava.
- **Resolución indirecta**: si la sensible no sube pero otra voz da la tónica a esa misma altura, está bien; en otra octava, es un error.
- **El final de la melodía**: no se busca un error, sino cómo de conclusivo es, con tres respuestas (tónica, tercera, otra nota) en su candado, en los repasos y en el monstruo. Se guardan con la versión 2 de la foto (`013-melodia.sql`).
- **Anunciar un grupo sin abrirlo**: su letra en `enPreparacion`, en `principal.js`.
- **Melodías (M)**: cada una es una voz de un ejercicio de armonía (92 sopranos y 8 bajos), en negro, con las otras tres en gris y cifrada (`armonizadas.js`). En menor, el penúltimo compás es de dominante, porque la sensible solo se altera si es de la dominante. Fuera quedan la dirección
  (MG1b) y la variedad (MG1c), que no tienen una respuesta segura. Lo discutible no sale: la nota más aguda dos veces, volver de un salto con otro salto, una cuarta aumentada seguida de un grado conjunto, salvo la de Martínez-Oña (fa–sol–la–si–la, sin do), que es error. Un salto de séptima compensado es correcto.
- **Señalar las voces**: en los enlaces, tras acertar el error hay que pulsar las dos voces, y cuenta como acierto si están bien
  las dos cosas. En «distancia», a prueba solo en el ejemplo (`senalar` en `cuestionarios.js`).
- **Grupos**: cada uno acaba en su monstruo, y vencerlo abre el siguiente (`GRUPOS` en `catalogo.js`). Por un enlace o un QR se entra en cualquiera.
- **Repaso**: tres aciertos seguidos y la regla descansa 1 día; después 3, 7, 16 y 35. Un fallo la devuelve al principio.
  En cada práctica entran hasta tres acordes de reglas ya superadas.
- **Semáforo** (`../profesor/semaforo.js`): cada alumno y concepto, de 0 a 10. La última respuesta cuenta 1 y cada una hacia
  atrás, un 10 % menos. Con menos de cinco respuestas no hay color. La cuenta está en `repaso.js` y en `dominio_por_concepto`.

Pruebas: `node --test reglas/pruebas/reglas.test.mjs reglas/pruebas/sonido.test.mjs` y, contra una copia del registro,
`base-de-datos/pruebas/levantar.sh reglas/pruebas/registro.test.mjs`.
