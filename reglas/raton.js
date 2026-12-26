// Al salir una pregunta nueva, ninguna respuesta puede verse distinta: parecería una pista (Diego). En el móvil, la que cae donde se ha tocado
// «Siguiente» se quedaba con el borde del ratón; en el ordenador, la que cae bajo la flecha. Ese borde solo sale si el ratón se mueve después de pulsar.
export function vigilarRaton() {
  const clases = document.documentElement.classList;
  // Se compara dónde estaba, y no `movementX`, que Safari puede dejar en cero.
  let donde = null;
  const quieto = () => clases.add("raton-quieto"), sitio = (e) => `${e.clientX},${e.clientY}`;
  quieto();
  document.addEventListener("click", quieto, true);
  document.addEventListener("pointerdown", (e) => { donde = sitio(e); }, true);
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    if (donde !== null && donde !== sitio(e)) clases.remove("raton-quieto");
    donde = sitio(e);
  }, { passive: true });
}
