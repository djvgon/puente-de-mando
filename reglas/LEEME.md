# Reglas de escritura

Se ve un acorde a cuatro voces y se dice si está bien escrito o qué regla rompe (reglas Y del tema 4). Primera
versión: **no está unida al registro**. Lo que recuerda (mejor marca y reglas que se fallan) se queda en el navegador.

| Archivo | Para qué sirve |
|---|---|
| `acordes.js` | Las reglas: genera los acordes, dice qué regla rompe cada uno y redacta la explicación |
| `practica.js` | Qué acorde sale después |
| `partitura.js` · `fuente/` | El dibujo, con la fuente Bravura (licencia OFL, incluida) |
| `platillo.js` | El platillo volante de la nota alienígena, dibujo propio |
| `principal.js` · `sonido.js` · `estilo.css` | Las pantallas y el sonido |
| `pruebas/` | `node --test reglas/pruebas/reglas.test.mjs` |

`#muestra` al final de la dirección enseña ocho acordes al azar de cada clase, para que el profesor los revise.

**De dónde sale cada cosa.** Las reglas, de la «Pauta de corrección» v5. Las respuestas y sus textos son del profesor:
van siempre en el mismo orden y no se barajan. El generador parte de `generar_acordes_Y.py`, con estos cambios:

- A un acorde al que solo le falta la quinta no se le llama incompleto, porque la pauta dice que puede omitirse. Sale
  como correcto uno de cada cuatro acordes sin error, con la fundamental tres veces. En los incompletos falta siempre la tercera, como en los ejemplos del profesor.
- La nota ajena es la segunda, la cuarta o la séptima del acorde, que están a distancia de segunda de una de sus notas.
  Se quita lo que forme otro acorde conocido (con la sexta, una inversión; con la séptima, un acorde de séptima completo).
- Los acordes correctos doblan siempre la fundamental.
- Las zonas de color de la tesitura (extremas, practicable y registro central) son del profesor: las de la
  soprano y, a partir de ellas, el contralto una quinta más grave, el tenor una octava y el bajo una quinta más grave que
  el tenor (`ZONAS`, en `acordes.js`). Por confirmar: si el tope practicable de contralto y bajo es si o si bemol.

**El globo.** Una sola frase corta, sin citas ni reglas: lo pidió el profesor, porque si es largo no se lee. Lo demás está en «Las seis reglas».

**Superada.** Una práctica se supera con un 9: 14 aciertos de 15, o 18 de 20 en la mezclada. No es una nota ni se envía.

**Repaso.** Al fallar una regla, o al verla donde no estaba, sale unas cuatro veces más hasta acertarla tres veces seguidas.
