// Lo que se ve de la pieza, igual en todas las aplicaciones: quién practica, si se está guardando
// y el botón de entrar. Va en un recinto aparte (shadow root) para que los estilos de la
// aplicación no la cambien, ni ella a la aplicación.

const ESTILO = `
  :host { display: block; font: 1rem/1.4 system-ui, sans-serif; color: #1d2530; }
  .caja { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .8rem; padding: .6rem .9rem; border-radius: .5rem;
          background: #eef2f8; border: 1px solid #c9d3e3; }
  .aviso { background: #fff4d6; border-color: #e0b13c; }
  .mal { background: #fde9e7; border-color: #c9564c; }
  p { margin: 0; flex: 1 1 14rem; overflow-wrap: anywhere; }
  small { display: block; font-size: .9rem; }
  form { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; } form p { flex: 1 1 100%; }
  label { font-size: .9rem; } input { display: block; font: inherit; padding: .4rem; width: 17rem; max-width: 100%; box-sizing: border-box; }
  button { font: inherit; font-weight: 600; padding: .5rem 1rem; border: 0; border-radius: .4rem; color: #fff; background: #1f4e9c; cursor: pointer; }
  button.leve { color: #1f4e9c; background: none; padding: .5rem .3rem; text-decoration: underline; }
  button:disabled { opacity: .6; } button:focus-visible, input:focus-visible { outline: 3px solid #f0a500; outline-offset: 2px; }
  .puerta { flex-direction: column; align-items: start; padding: 1.2rem; } .puerta > p { flex: none; } .puerta form { max-width: 100%; } small[role=alert] { color: #a3261c; }`;

export const MOTIVOS = {
  fuera_de_lista: "Esta cuenta no está en la lista de tu profesor. Si tienes otra, la del centro, prueba con ella. Si ya es esa, no te preocupes: tu profesor verá que has intentado entrar y podrá añadirte. Si te corre prisa, díselo tú también.",
  fallo: "Ahora mismo no se puede entrar.",
  a_medias: "No has terminado de entrar.",
};

const cosas = (n) => (n === 1 ? "1 cosa" : `${n} cosas`);
const GUARDADO = {
  al_dia: () => "Todo guardado.",
  guardando: () => "Guardando…",
  sin_conexion: (e) => `Sin conexión: ${cosas(e.pendientes)} por enviar. Se enviarán solas cuando vuelva; puedes seguir practicando.`,
  caducada: () => "Tu sesión se ha cerrado. Lo que hagas se queda en este aparato y se guardará cuando vuelvas a entrar.",
  sin_sitio: () => "Este navegador no deja guardar en el aparato. No cierres la página hasta que ponga «Todo guardado».",
};

function crear(etiqueta, { alPulsar, ...propiedades } = {}, ...hijos) {
  const e = Object.assign(document.createElement(etiqueta), propiedades);
  if (alPulsar) e.addEventListener("click", alPulsar);
  e.append(...hijos.filter(Boolean));
  return e;
}

function recinto(elemento) {
  const raiz = elemento.shadowRoot ?? elemento.attachShadow({ mode: "open" });
  const hueco = crear("div");
  raiz.replaceChildren(crear("style", { textContent: ESTILO }), hueco);
  return hueco;
}

function botonEntrar(puente) {
  const { texto, boton, campos, otras } = puente.formulario;
  const b = crear("button", { type: "submit", textContent: boton });
  const entradas = campos.map((c) => crear("input", { name: c.nombre, type: c.tipo, autocomplete: c.autocompletar,
    inputMode: c.teclado ?? "", placeholder: c.ejemplo ?? "", value: c.valor ?? "", required: true }));
  const botones = [b, ...otras.map((o) => crear("button", { type: "button", className: "leve", textContent: o.texto, alPulsar: () => mandar(o.accion) }))];
  const f = crear("form", {}, texto && crear("p", { role: "status", textContent: texto }), ...entradas.map((i, n) => crear("label", {}, campos[n].rotulo, i)), ...botones);
  async function mandar(accion) {
    const raiz = f.getRootNode();
    for (const x of botones) x.disabled = true;
    await puente.entrar(Object.fromEntries(new FormData(f)), accion);
    for (const x of botones) x.disabled = false;
    raiz.querySelector("input")?.focus();   // al pasar del correo al código, el cursor ya está en su sitio
  }
  f.addEventListener("submit", (e) => { e.preventDefault(); mandar(); });
  return f;
}

const porQue = (e) => e.motivo && crear("small", { role: "alert" }, MOTIVOS[e.motivo] ?? "", e.detalle ? ` ${e.detalle}` : "");

export function ponerBarra(puente, elemento) {
  const hueco = recinto(elemento);
  let preguntando = 0;   // cuántas cosas quedan sin enviar, mientras se pregunta si salir
  let anterior = "";

  async function salir(opciones) {
    const r = await puente.salir(opciones);
    preguntando = r.fuera ? 0 : r.pendientes;
    pintar(puente.estado);
  }
  function pintar(e) {
    if (!e.dentro) preguntando = 0;
    // No se repinta mientras alguien escribe su correo, salvo que haya algo nuevo que decirle: se le borraría.
    const situacion = [e.dentro, e.motivo, e.detalle, e.guardado === "caducada", e.enPuerta, e.paso].join();
    if (situacion === anterior && hueco.getRootNode().activeElement?.matches("input")) return;
    anterior = situacion;
    let caja;
    if (!e.dentro) {
      caja = crear("div", { className: "caja aviso" },
        crear("p", {}, crear("strong", { textContent: "No has iniciado sesión: lo que practiques no se guarda." }), !e.enPuerta && porQue(e)),
        !e.enPuerta && botonEntrar(puente));   // con la puerta delante, se entra por ella
    } else if (preguntando) {
      caja = crear("div", { className: "caja aviso", role: "alert" },
        crear("p", { textContent: `Queda por enviar ${cosas(preguntando)} de ${e.nombre}. Si sales, se queda en este aparato y se enviará cuando vuelvas a entrar en él con tu cuenta.` }),
        crear("button", { type: "button", textContent: "No salir", alPulsar: () => { preguntando = 0; pintar(puente.estado); } }),
        crear("button", { type: "button", className: "leve", textContent: "Salir igualmente", alPulsar: () => salir({ aunqueQuede: true }) }));
    } else {
      const guarda = e.alumno ? GUARDADO[e.guardado](e) : "Has entrado como profesor: tu práctica no se guarda.";
      const apartado = e.apartados ? ` No se ha podido guardar ${cosas(e.apartados)}: avisa a tu profesor.` : "";
      caja = crear("div", { className: `caja ${e.guardado === "sin_sitio" || e.apartados ? "mal" : ["caducada", "sin_conexion"].includes(e.guardado) ? "aviso" : ""}` },
        crear("p", {}, "Practicas como ", crear("strong", { textContent: e.nombre }), crear("small", { role: "status", textContent: guarda + apartado }), e.guardado === "caducada" && porQue(e)),
        e.guardado === "caducada" && botonEntrar(puente),
        crear("button", { type: "button", className: "leve", textContent: "¿No eres tú?", alPulsar: () => salir() }),
        crear("button", { type: "button", textContent: "Salir", alPulsar: () => salir() }));
    }
    hueco.replaceChildren(caja);
  }
  pintar(puente.estado);
  return puente.alCambiar(pintar);
}

export function ponerPuerta(puente, elemento) {
  if (puente.estado.dentro) return Promise.resolve("dentro");
  const hueco = recinto(elemento);
  return new Promise((abrir) => {
    const cerrar = (como) => { dejar(); hueco.replaceChildren(); abrir(como); };
    function pintar(e) {
      if (e.dentro) return cerrar("dentro");
      const sinEntrada = e.motivo === "fallo" || e.motivo === "a_medias";
      hueco.replaceChildren(crear("div", { className: "caja puerta" },
        crear("p", {}, crear("strong", { textContent: "Para hacer esta ficha, entra con tu cuenta." }), porQue(e)),
        botonEntrar(puente),
        sinEntrada && crear("p", { textContent: "Si no consigues entrar, puedes practicar como visitante: esta práctica no se guardará." }),
        sinEntrada && crear("button", { type: "button", className: "leve", textContent: "Practicar sin guardar", alPulsar: () => cerrar("sin_guardar") })));
    }
    const dejar = puente.alCambiar(pintar);
    pintar(puente.estado);
    // Si la entrada está caída, que se sepa ya, y no después de intentarlo.
    if (!puente.estado.motivo) puente.comprobarEntrada();
  });
}
