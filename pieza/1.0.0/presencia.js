// Quién está trabajando de verdad. Mientras hay una ficha abierta, avisa de cuánto hace que se tocó la página y de si sigue
// delante. Qué cuenta como «parado» o «fuera» no se decide aquí, sino en la vista de profesor.
//
// No sabe ni puede saber qué se mira en lugar de la página. No pasa por la cola: un aviso atrasado no sirve de nada, así que el que
// se pierde, se pierde. Y no guarda nada en el aparato.

const CADA = 20000;            // con la página delante
const TRAS_UNA_AYUDA = 3000;   // las ayudas de Armonizar se abren en otra ventana: salir justo después de pedir una no es irse

// `enviar({ quieto, fuera, ayuda })`, en segundos. Contesta false si no sirve de nada seguir avisando.
export function crearPresencia(enviar) {
  let toque = 0, salida = null, ayuda = false, pedida = -Infinity, avisando = false, reloj = null, enCurso = 0, otro = false;
  const segundos = (desde) => Math.round((Date.now() - desde) / 1000);

  async function avisar() {
    clearTimeout(reloj);
    if (!avisando) return;
    enCurso++;
    otro = false;
    const sigue = await enviar({ quieto: segundos(toque), fuera: salida === null ? null : segundos(salida), ayuda });
    enCurso--;
    if (sigue === false) avisando = false;
    else if (enCurso) return;  // sigue el último que termine
    else if (otro) avisar();
    else programar();
  }
  // Fuera no hace falta repetirlo: el tiempo lo cuenta la base de datos.
  function programar() {
    clearTimeout(reloj);
    if (avisando && salida === null) reloj = setTimeout(avisar, CADA);
  }
  // De uno en uno, para que no lleguen cambiados de orden.
  const cuandoSePueda = () => { if (enCurso) otro = true; else avisar(); };

  function tocar() {
    if (salida !== null) return volver();
    const llevaba = Date.now() - toque;
    toque = Date.now();
    if (llevaba > CADA) cuandoSePueda();
  }
  function salir() {
    if (salida !== null) return;
    salida = Date.now();
    ayuda = salida - pedida < TRAS_UNA_AYUDA;
    const habia = enCurso;
    avisar();                  // sin esperar turno: el teléfono puede dormir la página en cuanto deja de verse
    if (habia) otro = true;    // el que ya iba puede llegar después de este y decir que aún se está: se repite cuando acaben los dos
  }
  function volver() {
    if (salida === null || document.hidden) return;
    salida = null;
    ayuda = false;
    toque = Date.now();
    cuandoSePueda();
  }

  for (const que of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(que, tocar, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? salir() : volver()));
  addEventListener("blur", () => { if (!document.hasFocus()) salir(); });   // con dos ventanas a la vista, solo se está en una
  addEventListener("focus", volver);
  addEventListener("pagehide", salir);
  addEventListener("pageshow", volver);

  return {
    empezar() {
      toque = Date.now();
      avisando = true;
      cuandoSePueda();
    },
    ayudaPedida() { pedida = Date.now(); },
  };
}
