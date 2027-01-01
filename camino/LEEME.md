# El camino de los alumnos

Lo primero que ve quien entra, si su grupo lo tiene abierto: las reglas de escritura y las cuatro fichas de cada tema, una parada
detrás de otra. Cada parada abre el cuestionario (`../reglas/`) o la ficha de Armonizar de siempre.

| Archivo | Para qué sirve |
|---|---|
| `principal.js` | Quién entra, y pedir y recordar lo suyo |
| `camino.js` | Qué está hecho, dónde sigue y los dibujos |
| `pruebas/camino.test.mjs` | Las comprobaciones, contra la copia local |

- **Se abre por grupos**, en «Grupos» de la vista de profesor (`../base-de-datos/019-camino.sql`). Cerrado, o sin pegar 019, nadie nota
  nada: esta página lleva a `../reglas/#inicio`.
- La dirección de los alumnos sigue siendo `/reglas/`: quien tiene camino y llega sin pedir nada concreto pasa aquí. Un enlace o un QR
  con su cuestionario va directo a él.
- Los temas, los cuestionarios y los códigos de las fichas salen de `../reglas/catalogo.js` y `../reglas/fichas.js`. Aquí solo están los colores, que
  deciden también qué temas salen: los de A3.
- El tema siguiente aparece cuando llega la clase o al superar las cuatro fichas del anterior, lo que ocurra antes.
- El anillo de un grupo cuenta los cuestionarios hechos de verdad; el borde dorado, solo la esfinge (Diego, 2-I-2027).
- «Dominio» no está diseñado, y por eso no sale.
