// Al salir una pregunta nueva, ninguna respuesta puede verse distinta: parecería una pista (Diego). En el móvil, la que cae donde se ha tocado
// «Siguiente» se quedaba con el borde del ratón; en el ordenador, la que cae bajo la flecha. Ese borde solo sale si el ratón se mueve después de pulsar.
export function vigilarRaton() {
  const clases = document.documentElement.classList;
  clases.add("raton-quieto");
  document.addEventListener("click", () => clases.add("raton-quieto"), true);
  document.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && (e.movementX || e.movementY)) clases.remove("raton-quieto"); }, { passive: true });
}
