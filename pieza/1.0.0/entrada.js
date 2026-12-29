// Quién entra y cómo. Es el ÚNICO archivo que sabe si se entra con un código, con Google o de otra forma:
// para cambiarlo se elige otro método en configuracion.js, o se añade aquí. El resto de la pieza
// solo usa lo que devuelve crearEntrada.

const CODIGO_CADUCA = 3600 * 1000;   // lo que vale un código en Supabase, si no se cambia allí

// Cada método dice qué se pregunta y qué se hace al contestar. `entrar` devuelve { error }, { dentro }, { sale }
// (la página se va), { espera } (falta otro paso) o { rechaza } (algo que la persona puede arreglar).
const METODOS = {
  // El código se teclea, en vez de pulsar un enlace, porque el correo puede abrirse en otro aparato.
  codigo: {
    formulario: ({ notas, ejemplo }) => (esperando(notas) ? {
      paso: `codigo ${notas.leer("codigo").envios}`,
      texto: notas.leer("codigo").envios > 1 ? `Te hemos enviado otro código a ${esperando(notas)}. Usa el último que te llegue.`
        : `Te hemos enviado un código a ${esperando(notas)}. Puede tardar un minuto. Si no lo ves, mira en el correo no deseado.`,
      boton: "Entrar",
      campos: [{ nombre: "codigo", rotulo: "Código", tipo: "text", autocompletar: "one-time-code", teclado: "numeric" }],
      otras: [{ accion: "reenviar", texto: "Enviar otro código" }, { accion: "otro_correo", texto: "Usar otro correo" }],
    } : {
      paso: "correo",
      boton: "Enviarme un código",
      campos: [{ nombre: "correo", rotulo: "Correo del centro", tipo: "email", autocompletar: "email", ejemplo, valor: notas.leer("correo") }],
      otras: [{ accion: "google", texto: "Entrar como profesor", aparte: true }],
    }),
    async entrar({ auth, notas, ejemplo }, { correo, codigo }, accion) {
      if (accion === "google") return METODOS.google.entrar({ auth, notas });
      if (accion === "otro_correo") { notas.poner("codigo", null); return { espera: true }; }
      const email = esperando(notas) ?? correo.trim().toLowerCase();
      if (esperando(notas) && accion !== "reenviar") {
        const { error } = await auth.verifyOtp({ email, token: codigo.replace(/\D/g, ""), type: "email" });
        if (error) return { error };
        for (const nota of ["codigo", "correo"]) notas.poner(nota, null);
        return { dentro: true };
      }
      notas.poner("correo", email);
      const { error } = await auth.signInWithOtp({ email });
      // Pedir dos veces seguidas no es una avería: el código de antes sigue valiendo.
      const segundos = error?.code === "over_email_send_rate_limit" && /after (\d+) second/.exec(error.message)?.[1];
      if (error?.message === "correo_de_fuera") return { rechaza: `Ese correo no es del centro. Escribe el tuyo, como ${ejemplo}.` };   // lo dice 005-entrada.sql
      if (error && !segundos) return { error };
      if (!segundos || !esperando(notas)) notas.poner("codigo", { correo: email, hasta: Date.now() + CODIGO_CADUCA,
        envios: esperando(notas) ? notas.leer("codigo").envios + 1 : 1 });
      return segundos ? { rechaza: `Ya te hemos enviado un código hace un momento: usa ese. Podrás pedir otro dentro de ${segundos} segundos.` } : { espera: true };
    },
  },
  google: {
    formulario: () => ({ boton: "Entrar con Google", campos: [] }),
    // Se va a Google y se vuelve a esta página. select_account: pregunta siempre con qué cuenta.
    async entrar({ auth, notas }) {
      notas.poner("volver", location.pathname + location.search + location.hash);
      const { error } = await auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } },
      });
      if (!error) return { sale: true };
      notas.poner("volver", null);
      return { error };
    },
  },
  clave: {
    formulario: () => ({ boton: "Entrar", campos: [
      { nombre: "correo", rotulo: "Correo del centro", tipo: "email", autocompletar: "username" },
      { nombre: "clave", rotulo: "Contraseña", tipo: "password", autocompletar: "current-password" },
    ] }),
    async entrar({ auth }, { correo, clave }) {
      const { error } = await auth.signInWithPassword({ email: correo, password: clave });
      return error ? { error } : { dentro: true };
    },
  },
};

function esperando(notas) {
  const c = notas.leer("codigo");
  return c && Date.now() < c.hasta ? c.correo : null;
}

// Lo que la persona puede arreglar. Lo demás es una avería, y se le deja practicar sin guardar.
const DE_LA_PERSONA = {
  invalid_credentials: "El correo o la contraseña no son correctos.",
  otp_expired: "Ese código no es correcto o ha caducado. Míralo otra vez o pide otro.",
  validation_failed: "Falta algo por escribir, o no está bien escrito. Míralo otra vez.",
  email_address_invalid: "Ese correo no parece bien escrito. Míralo otra vez.",
};
const MENSAJES = {
  over_request_rate_limit: "Demasiados intentos seguidos. Espera un momento y vuelve a probar.",
  over_email_send_rate_limit: "Se han pedido demasiados códigos. Espera un rato y vuelve a probar.",
  email_address_not_authorized: "El envío de códigos todavía no está preparado.",
  unexpected_failure: "El servicio ha fallado. Espera un momento y vuelve a probar.",
};

// Notas de esta pestaña. Aguantan una recarga (el móvil la hace a veces al volver del correo) y se van al
// cerrarla: el correo de alguien no se queda en un ordenador compartido.
function crearNotas(prefijo) {
  const memoria = new Map();
  return {
    leer(clave) {
      if (memoria.has(clave)) return memoria.get(clave);
      try { return JSON.parse(sessionStorage.getItem(prefijo + clave)); } catch { return null; }
    },
    poner(clave, valor) {
      memoria.delete(clave);
      try {
        if (valor === null) sessionStorage.removeItem(prefijo + clave);
        else sessionStorage.setItem(prefijo + clave, JSON.stringify(valor));
      } catch { memoria.set(clave, valor); }
    },
  };
}

async function cargarBiblioteca() {
  if (globalThis.supabase?.createClient) return;
  await new Promise((bien, mal) => {
    const s = document.createElement("script");
    s.src = new URL("../../externo/supabase-2.121.0.js", import.meta.url).href;
    s.onload = bien;
    const falla = () => { s.remove(); mal(new Error("No se ha podido cargar la entrada.")); };
    s.onerror = falla;
    setTimeout(falla, 10000);
    document.head.append(s);
  });
}

export async function crearEntrada({ direccion, llavePublica, metodo, ejemploDeCorreo }, prefijo) {
  const como = METODOS[metodo];
  if (!como) throw new Error(`Forma de entrar desconocida: ${metodo}`);
  await cargarBiblioteca();
  const claveSesion = `${prefijo}sesion`;
  const { auth } = globalThis.supabase.createClient(direccion, llavePublica, {
    auth: { flowType: "pkce", storageKey: claveSesion, detectSessionInUrl: false },
  });
  const notas = crearNotas(prefijo);
  const contexto = { auth, notas, ejemplo: ejemploDeCorreo };
  const decir = (error) => DE_LA_PERSONA[error.code] ?? MENSAJES[error.code]
    ?? (error.status >= 500 ? MENSAJES.unexpected_failure : error.message);

  // Al volver de Google: recoge la acreditación y repone la dirección tal como estaba, con su ficha.
  async function volver() {
    const de = notas.leer("volver");
    notas.poner("volver", null);
    const trae = new URLSearchParams(location.search);
    for (const [k, v] of new URLSearchParams(location.hash.slice(1))) if (k.startsWith("error")) trae.set(k, v);
    let esperaba = de !== null;
    try { esperaba ||= localStorage.getItem(`${claveSesion}-code-verifier`) !== null; } catch { /* sin almacenamiento */ }
    const codigo = trae.get("code"), error = trae.get("error_description") ?? trae.get("error");
    if (!esperaba || (!codigo && !error)) return de === null ? null : { a_medias: true };
    history.replaceState(history.state, "", de ?? location.pathname);
    if (error) return { fallo: error };
    const r = await auth.exchangeCodeForSession(codigo);
    return r.error ? { fallo: decir(r.error) } : { dentro: true };
  }

  return {
    // { paso, texto, boton, campos, otras }: lo que toca preguntar ahora.
    get formulario() { return como.formulario(contexto); },
    // Se fue a Google y no ha vuelto por su camino, sino con el botón de atrás.
    get aMedias() { return notas.leer("volver") !== null; },
    volver,

    // { uid, ficha } si hay sesión; "red" si no se puede saber ahora; null si no hay o ha dejado de valer.
    async sesion({ renovar = false } = {}) {
      const { data, error } = renovar ? await auth.refreshSession() : await auth.getSession();
      if (data?.session) return { uid: data.session.user.id, ficha: data.session.access_token };
      if (!error) return null;
      const definitivo = error.status >= 400 && error.status < 500 && error.status !== 429 && error.status !== 408;
      return definitivo || error.name === "AuthSessionMissingError" ? null : "red";
    },

    async disponible() {
      try {
        const r = await fetch(`${direccion}/auth/v1/health`, {
          headers: { apikey: llavePublica }, cache: "no-store", signal: AbortSignal.timeout?.(8000) });
        return r.ok;
      } catch { return false; }
    },

    // Con Google la página se va y no vuelve de aquí; con los demás, dice si se ha entrado o falta otro paso.
    async entrar(datos, accion) {
      const { error, rechaza, ...resto } = await como.entrar(contexto, datos, accion);
      if (rechaza) return { fallo: rechaza, deLaPersona: true };
      return error ? { fallo: decir(error), deLaPersona: error.code in DE_LA_PERSONA } : resto;
    },

    // Sin conexión también: la sesión se borra del aparato antes de avisar al servicio.
    async salir() {
      await auth.signOut({ scope: "local" }).catch(() => {});
      try { localStorage.removeItem(claveSesion); } catch { /* sin almacenamiento */ }
    },
  };
}
