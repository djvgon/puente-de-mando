# Cuestionarios de Armonía

La página del estudiante: tres pestañas (Lenguaje musical, Reglas de escritura, Sintaxis armónica) con sus candados.
Están construidas las reglas Y del tema 4: se ve un acorde a cuatro voces y se dice si está bien escrito o qué regla
rompe. Lo contestado se guarda en el registro con la [pieza común](../pieza/LEEME.md); sin entrar, se practica sin guardar.
Sintaxis armónica no tiene ejercicios propios: sus candados llevan a las fichas de Armonizar.

| Archivo | Para qué sirve |
|---|---|
| `acordes.js` | Las reglas: genera los acordes, dice qué regla rompe cada uno y redacta la explicación |
| `practica.js` | Qué acorde sale después |
| `repaso.js` | El repaso espaciado y cómo se lleva cada regla, a partir de lo contestado |
| `cuestionarios.js` · `principal.js` | Las pantallas · unirlas al registro |
| `fichas.js` | Los candados de Sintaxis armónica |
| `partitura.js` · `platillo.js` · `monstruo.js` · `sonido.js` | Los dibujos y el sonido |
| `ejemplo/` | Las mismas pantallas con datos inventados, para enseñarlas |
| `../base-de-datos/007-reglas.sql` | Lo que necesita en el registro. **Se pega antes de publicar esta página** |

- **Direcciones** para enlaces y QR: `#incompleto`, `#alienigena`, `#tesitura`, `#distancia`, `#cruce`, `#unisono`, `#jefe`,
  `#sintaxis`. `#muestra` saca acordes al azar con su respuesta, para revisarlos.
- **Candados**: se abren con un 9 (14 de 15). Con los seis abiertos se puede ir a por el monstruo: 18 de 20.
- **Repaso**: tres aciertos seguidos y la regla descansa 1 día; después 3, 7, 16 y 35. Un fallo la devuelve al principio.
  En cada práctica entran hasta tres acordes de reglas ya superadas.
- **Semáforo** (`../profesor/semaforo.js`): cada alumno y concepto, de 0 a 10. La última respuesta cuenta 1 y cada una hacia
  atrás, un 10 % menos. Con menos de cinco respuestas no hay color. La cuenta está en `repaso.js` y en `dominio_por_concepto`.

Pruebas: `node --test reglas/pruebas/reglas.test.mjs` y, contra una copia del registro,
`base-de-datos/pruebas/levantar.sh reglas/pruebas/registro.test.mjs`.
