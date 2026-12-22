// Quién entra y cómo. Es el ÚNICO archivo que sabe si se entra con Google o de otra forma:
// para cambiarlo se elige otro método en configuracion.js, o se añade aquí. El resto de la pieza
// solo usa lo que devuelve crearEntrada.

const METODOS = {
  google: {
    boton: "Entrar con Google",
    campos: [],
    // Se va a Google y se vuelve a esta página. select_account: pregunta siempre con qué cuenta.
    entrar: (auth) => auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } },
    }),
    saleDeLaPagina: true,
  },
  clave: {
    boton: "Entrar",
    campos: [
      { nombre: "correo", rotulo: "Correo del centro", tipo: "email", autocompletar: "username" },
      { nombre: "clave", rotulo: "Contraseña", tipo: "password", autocompletar: "current-password" },
    ],
    entrar: (auth, { correo, clave }) => auth.signInWithPassword({ email: correo, password: clave }),
  },
};

const MENSAJES = {
  invalid_credentials: "El correo o la contraseña no son correctos.",
  over_request_rate_limit: "Demasiados intentos seguidos. Espera un momento y vuelve a probar.",
};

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

export async function crearEntrada({ direccion, llavePublica, metodo }, prefijo) {
  const como = METODOS[metodo];
  if (!como) throw new Error(`Forma de entrar desconocida: ${metodo}`);
  await cargarBiblioteca();
  const claveSesion = `${prefijo}sesion`;
  const { auth } = globalThis.supabase.createClient(direccion, llavePublica, {
    auth: { flowType: "pkce", storageKey: claveSesion, detectSessionInUrl: false },
  });
  const enPestana = (hacer) => { try { return hacer(sessionStorage); } catch { return null; } };
  const claveVuelta = `${prefijo}volver`;
  const decir = (error) => MENSAJES[error.code] ?? error.message;

  // Al volver de Google: recoge la acreditación y repone la dirección tal como estaba, con su ficha.
  async function volver() {
    const de = enPestana((s) => s.getItem(claveVuelta));
    enPestana((s) => s.removeItem(claveVuelta));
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
    boton: como.boton,
    campos: como.campos,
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

    // Con Google la página se va y no vuelve de aquí; con los demás, dice si se ha entrado.
    async entrar(datos) {
      if (como.saleDeLaPagina) enPestana((s) => s.setItem(claveVuelta, location.pathname + location.search + location.hash));
      const { error } = await como.entrar(auth, datos);
      if (error) {
        enPestana((s) => s.removeItem(claveVuelta));
        return { fallo: decir(error), deLaPersona: error.code === "invalid_credentials" };
      }
      return como.saleDeLaPagina ? { sale: true } : { dentro: true };
    },

    // Sin conexión también: la sesión se borra del aparato antes de avisar al servicio.
    async salir() {
      await auth.signOut({ scope: "local" }).catch(() => {});
      try { localStorage.removeItem(claveSesion); } catch { /* sin almacenamiento */ }
    },
  };
}
