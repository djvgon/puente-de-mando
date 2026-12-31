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
  label { font-size: .9rem; } input { display: block; font: inherit; font-size: max(1rem, 16px); padding: .4rem; width: 17rem; max-width: 100%; box-sizing: border-box; }
  button { font: inherit; font-weight: 600; padding: .5rem 1rem; border: 0; border-radius: .4rem; color: #fff; background: #1f4e9c; cursor: pointer; }
  button.leve { color: #1f4e9c; background: none; padding: .5rem .3rem; text-decoration: underline; }
  button:disabled { opacity: .6; } button:focus-visible, input:focus-visible { outline: 3px solid #f0a500; outline-offset: 2px; }
  .raya { display: none; } .puerta { flex-direction: column; align-items: start; padding: 1.2rem; } .puerta > p { flex: none; } .puerta form { max-width: 100%; } small[role=alert] { color: #a3261c; }`;

// Aspecto recogido, para quien lo pida con { aspecto: "armonizar" }: los colores de Armonizar y, mientras todo va bien, solo un
// círculo con las iniciales. Los avisos siguen saliendo enteros. Quien no lo pide se queda con el de siempre.
const ARMONIZAR = `
  :host { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #1b1720; }
  .caja { background: #f1e9f6; border-color: #e2dce8; border-radius: 10px; } .aviso { background: #fff4d6; border-color: #e0b13c; } .mal { background: #fbe4e2; border-color: #b3261e; }
  button { background: #b026ff; border-radius: 6px; } button.leve { color: #9412dc; background: none; }
  .puerta { background: #fff; padding: 1.2rem 1.3rem; } .puerta input { margin-top: .35rem; border: 1px solid #9e94ab; border-radius: 6px; padding: .55rem .6rem; }
  label { max-width: 100%; } h2 { margin: 0; font: 400 1.4rem/1.25 Georgia, "Times New Roman", serif; }
  .puerta .novedad { font: 1rem/1.45 Georgia, "Times New Roman", serif; background: #f1e9f6; border-left: 4px solid #b026ff; padding: .6rem .8rem; border-radius: 0 6px 6px 0; }
  .pasos { list-style: none; width: 100%; margin: .3rem 0 1.4rem; padding: 0; line-height: 1.25; color: #6b6474; }
  .pasos li { display: flex; align-items: center; gap: .7rem; margin: .45rem 0; } .pasos b { display: grid; place-content: center; flex: none; width: 1.9rem; height: 1.9rem; border-radius: 50%; background: #e2dce8; color: #1b1720; font-size: 1rem; }
  .pasos [aria-current] { color: #1b1720; font-weight: 600; } .pasos [aria-current] b { background: #b026ff; color: #fff; }
  .raya { display: block; flex: 1 1 100%; margin: 1.7rem 0 -.3rem; } .raya::before { content: ""; display: block; width: 4rem; border-top: 1px solid #b3a9c0; }
  .cuenta { position: relative; } .cuenta > button { display: block; position: relative; width: 28px; height: 28px; padding: 0; border-radius: 50%; font-size: .72rem; line-height: 28px; box-shadow: 0 0 0 2px #b3a9c0; }
  .cuenta > button::after { content: ""; position: absolute; inset: -8px; } .cuenta.al_dia > button { box-shadow: 0 0 0 2px #7fd6a0; }
  .menu { position: absolute; right: 0; top: 38px; z-index: 50; box-sizing: border-box; width: 15rem; max-width: calc(100vw - 20px); padding: .9rem 1rem; background: #fff; border: 1px solid #e2dce8; border-radius: 10px;
          box-shadow: 0 6px 24px rgb(20 10 30 / .25); font-size: .95rem; overflow-wrap: anywhere; }
  .menu[hidden] { display: none; } .menu p { margin: .2rem 0 .7rem; } .al_dia .menu p { color: #2e7d4f; } .al_dia .menu p::before { content: "✓ "; content: "✓ " / ""; }`;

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

function recinto(elemento, aspecto) {
  const raiz = elemento.shadowRoot ?? elemento.attachShadow({ mode: "open" });
  const hueco = crear("div");
  raiz.replaceChildren(crear("style", { textContent: ESTILO + (aspecto === "armonizar" ? ARMONIZAR : "") }), hueco);
  return hueco;
}

function botonEntrar(puente, aspecto) {
  const { texto, boton, campos, otras } = puente.formulario;
  const b = crear("button", { type: "submit", textContent: boton });
  const entradas = campos.map((c) => crear("input", { name: c.nombre, type: c.tipo, autocomplete: c.autocompletar,
    inputMode: c.teclado ?? "", placeholder: c.ejemplo ?? "", value: c.valor ?? "", required: true }));
  const botones = [b, ...otras.map((o) => crear("button", { type: "button", className: "leve", textContent: o.texto, alPulsar: () => mandar(o.accion) }))];
  const conRaya = botones.flatMap((x, i) => (otras[i - 1]?.aparte ? [crear("span", { className: "raya" }), x] : [x]));   // lo que no es para el alumno, separado
  const f = crear("form", {}, texto && crear("p", { role: "status", textContent: texto }), ...entradas.map((i, n) => crear("label", {}, aspecto === "armonizar" && campos[n].nombre === "correo" ? "Tu correo de estudiante" : campos[n].rotulo, i)), ...conRaya);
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

// Con el aspecto recogido, el estado no está a la vista: se dice de otra manera (Diego, 29-XII-2026).
const RECOGIDO = { ...GUARDADO, al_dia: () => "App en orden",
  sin_sitio: () => "Este navegador no deja guardar en el aparato. No cierres la página hasta que se quite este aviso." };
const PROFESOR = "Has entrado como profesor: tu práctica no se guarda.";
const iniciales = (nombre) => (nombre.match(/(?<!\p{L})\p{Lu}/gu) ?? [nombre.trim()[0] ?? "·"]).slice(0, 2).join("");

// El círculo con las iniciales y, al pulsarlo, el nombre, si está guardado y «Salir».
function crearCuenta(salir) {
  const nombre = crear("strong"), estado = crear("p");
  const menu = crear("div", { className: "menu", hidden: true }, nombre, estado, crear("button", { type: "button", textContent: "Salir", alPulsar: () => { abrir(false); salir(); } }));
  const boton = crear("button", { type: "button", alPulsar: () => abrir(menu.hidden) });
  const caja = crear("div", {}, boton, menu);
  function abrir(si) { menu.hidden = !si; boton.setAttribute("aria-expanded", si); }
  abrir(false);
  caja.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { abrir(false); boton.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (!e.composedPath().includes(caja)) abrir(false); });
  return { caja, cerrar: () => abrir(false), poner(e) {
    nombre.textContent = e.nombre;
    estado.textContent = e.alumno ? RECOGIDO[e.guardado](e) : PROFESOR;
    boton.textContent = iniciales(e.nombre);
    boton.setAttribute("aria-label", `Tu cuenta: ${e.nombre}`);
    caja.className = `cuenta ${e.alumno ? e.guardado : ""}`;
  } };
}

export function ponerBarra(puente, elemento, { aspecto } = {}) {
  const hueco = recinto(elemento, aspecto);
  const cuenta = aspecto === "armonizar" ? crearCuenta(() => salir()) : null;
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
    if (cuenta) {
      const recogida = e.dentro && !preguntando && !e.apartados && (!e.alumno || ["al_dia", "guardando"].includes(e.guardado));
      elemento.dataset.forma = recogida ? "cuenta" : "caja";      // la aplicación coloca cada una donde le va
      elemento.hidden = !e.dentro && e.enPuerta;                  // la puerta ya pide entrar
      if (recogida) {
        cuenta.poner(e);
        if (!cuenta.caja.isConnected) hueco.replaceChildren(cuenta.caja);
        return;
      }
      cuenta.cerrar();
    }
    let caja;
    if (!e.dentro) {
      caja = crear("div", { className: "caja aviso" },
        crear("p", {}, crear("strong", { textContent: "No has iniciado sesión: lo que practiques no se guarda." }), !e.enPuerta && porQue(e)),
        !e.enPuerta && botonEntrar(puente, aspecto));   // con la puerta delante, se entra por ella
    } else if (preguntando) {
      caja = crear("div", { className: "caja aviso", role: "alert" },
        crear("p", { textContent: `Queda por enviar ${cosas(preguntando)} de ${e.nombre}. Si sales, se queda en este aparato y se enviará cuando vuelvas a entrar en él con tu cuenta.` }),
        crear("button", { type: "button", textContent: "No salir", alPulsar: () => { preguntando = 0; pintar(puente.estado); } }),
        crear("button", { type: "button", className: "leve", textContent: "Salir igualmente", alPulsar: () => salir({ aunqueQuede: true }) }));
    } else {
      const guarda = cuenta && e.alumno && e.apartados && e.guardado === "al_dia" ? ""   // no decir a la vez que se guarda y que no
        : e.alumno ? (cuenta ? RECOGIDO : GUARDADO)[e.guardado](e) : PROFESOR;
      const apartado = e.apartados ? ` No se ha podido guardar ${cosas(e.apartados)}: avisa a tu profesor.` : "";
      caja = crear("div", { className: `caja ${e.guardado === "sin_sitio" || e.apartados ? "mal" : ["caducada", "sin_conexion"].includes(e.guardado) ? "aviso" : ""}` },
        crear("p", {}, "Practicas como ", crear("strong", { textContent: e.nombre }), crear("small", { role: "status", textContent: (guarda + apartado).trim() }), e.guardado === "caducada" && porQue(e)),
        e.guardado === "caducada" && botonEntrar(puente, aspecto),
        crear("button", { type: "button", className: "leve", textContent: "¿No eres tú?", alPulsar: () => salir() }),
        crear("button", { type: "button", textContent: "Salir", alPulsar: () => salir() }));
    }
    hueco.replaceChildren(caja);
  }
  pintar(puente.estado);
  return puente.alCambiar(pintar);
}

// Algo nuevo que contar a quien entra, hasta un día (incluido) en que deja de salir solo: { hasta: "2027-01-17", texto, guia, pasos }.
// Devuelve lo que va antes del título, cómo sigue el título y los pasos.
// De `pasos` se enciende el primero y, cuando ya se ha enviado el código, el último.
function contar(novedad, e) {
  if (!novedad || new Date().toLocaleDateString("sv") > novedad.hasta) return [];
  const aqui = e.paso?.startsWith("codigo") ? novedad.pasos.length - 1 : 0;
  const pasos = crear("ol", { className: "pasos" }, ...novedad.pasos.map((p, i) => crear("li", {}, crear("b", { textContent: i + 1 }), p)));
  pasos.children[aqui]?.setAttribute("aria-current", "step");
  return [crear("p", { className: "novedad" }, crear("strong", { textContent: "Novedad: " }), novedad.texto), novedad.guia, pasos];
}

export function ponerPuerta(puente, elemento, { aspecto, novedad } = {}) {
  if (puente.estado.dentro) return Promise.resolve("dentro");
  const hueco = recinto(elemento, aspecto);
  return new Promise((abrir) => {
    const cerrar = (como) => { dejar(); hueco.replaceChildren(); abrir(como); };
    function pintar(e) {
      if (e.dentro) return cerrar("dentro");
      const sinEntrada = e.motivo === "fallo" || e.motivo === "a_medias";
      const [antes, guia = "entra con tu cuenta.", pasos] = contar(novedad, e);
      const titulo = `${aspecto === "armonizar" ? "Para acceder a esta aplicación" : "Para hacer esta ficha"}, ${guia}`;
      hueco.replaceChildren(crear("div", { className: "caja puerta" },
        antes, ...(aspecto === "armonizar" ? [crear("h2", { textContent: titulo }), pasos, porQue(e)] : [crear("p", {}, crear("strong", { textContent: titulo }), porQue(e)), pasos]),
        botonEntrar(puente, aspecto),
        sinEntrada && crear("p", { textContent: "Si no consigues entrar, puedes practicar como visitante: esta práctica no se guardará." }),
        sinEntrada && crear("button", { type: "button", className: "leve", textContent: "Practicar sin guardar", alPulsar: () => cerrar("sin_guardar") })));
    }
    const dejar = puente.alCambiar(pintar);
    pintar(puente.estado);
    // Si la entrada está caída, que se sepa ya, y no después de intentarlo.
    if (!puente.estado.motivo) puente.comprobarEntrada();
  });
}
