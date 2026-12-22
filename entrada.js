"use strict";

const ver = (id) => document.getElementById(id);

function mostrar(estado) {
  for (const id of ["cargando", "fuera", "dentro"]) ver(id).hidden = id !== estado;
}

function mostrarFallo(texto) {
  ver("mensaje").textContent = texto;
  ver("fallo").hidden = false;
}

function describir(error) {
  return [error.message, error.code && `código: ${error.code}`, error.status && `estado: ${error.status}`]
    .filter(Boolean)
    .join("\n");
}

// Si Google o Supabase rechazan la entrada, devuelven el motivo en la dirección de la página.
function leerFalloDeLaDireccion() {
  const partes = [location.search.slice(1), location.hash.slice(1)].map((t) => new URLSearchParams(t));
  const lineas = new Set();
  for (const p of partes) {
    for (const campo of ["error", "error_code", "error_description"]) {
      if (p.get(campo)) lineas.add(`${campo}: ${p.get(campo)}`);
    }
  }
  return [...lineas].join("\n");
}

function mostrarPersona(usuario) {
  const datos = usuario.user_metadata || {};
  ver("nombre").textContent = datos.full_name || datos.name || "(Google no ha dado el nombre)";
  ver("correo").textContent = usuario.email || "(Google no ha dado el correo)";
  mostrar("dentro");
}

async function empezar() {
  if (!CONFIGURACION.direccion || !CONFIGURACION.llavePublica) {
    mostrar(null);
    mostrarFallo("Falta poner en configuracion.js la dirección y la llave pública del proyecto de pruebas.");
    return;
  }

  const paginaLimpia = location.origin + location.pathname;
  const falloRecibido = leerFalloDeLaDireccion();
  const cliente = supabase.createClient(CONFIGURACION.direccion, CONFIGURACION.llavePublica, {
    auth: { flowType: "pkce" },
  });

  ver("entrar").addEventListener("click", async () => {
    ver("fallo").hidden = true;
    ver("entrar").disabled = true;
    const { error } = await cliente.auth.signInWithOAuth({
      provider: "google",
      // select_account: Google pregunta siempre con qué cuenta se quiere entrar.
      options: { redirectTo: paginaLimpia, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      ver("entrar").disabled = false;
      mostrarFallo(describir(error));
    }
  });

  // Al volver atrás desde Google, el navegador puede enseñar la página tal como quedó.
  window.addEventListener("pageshow", () => { ver("entrar").disabled = false; });

  ver("salir").addEventListener("click", async () => {
    ver("fallo").hidden = true;
    const { error } = await cliente.auth.signOut({ scope: "local" });
    if (error) mostrarFallo(describir(error));
    const { data } = await cliente.auth.getSession();
    if (!data.session) mostrar("fuera");
  });

  const inicio = await cliente.auth.initialize();
  if (falloRecibido) {
    mostrarFallo(falloRecibido);
    history.replaceState(null, "", paginaLimpia);
  } else if (inicio.error) {
    mostrarFallo(describir(inicio.error));
  }

  const { data: guardada } = await cliente.auth.getSession();
  if (!guardada.session) {
    mostrar("fuera");
    return;
  }

  // Se pregunta al servicio, no al navegador: una cuenta ya borrada no aparece como dentro.
  const { data, error } = await cliente.auth.getUser();
  if (error) {
    mostrar("fuera");
    mostrarFallo(describir(error));
    return;
  }
  mostrarPersona(data.user);
}

empezar().catch((error) => {
  mostrar("fuera");
  mostrarFallo(describir(error));
});
