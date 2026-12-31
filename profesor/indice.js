// «Temas»: el índice de Armonía, con un cuadrito por fragmento, y las preguntas de los cuestionarios. No pide nada de los alumnos.
import { h, cuantos, fechaCorta, mediodia } from "./piezas.js";
import { CUENTAN, INDICE, PROCEDENCIAS, aplicar, esDe, cuenta as seSuma, juntar, resumirBanco, reunir } from "./indice/temas.js";
import { crearBuscador } from "./material.js";
import { deArchivos } from "./almacen.js";

const TOPE = 600;                 // hasta dónde llegan las barras de preguntas: las que pasan acaban en punta
const LISTA = Object.keys(PROCEDENCIAS), POR_ESTADO = CUENTAN;
const traer = async (donde) => { const r = await fetch(donde); if (!r.ok) throw new Error(`No se ha podido leer ${donde}.`); return r.json(); };
const propio = (f) => traer(new URL(`indice/${f}`, import.meta.url));
const conMiles = new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format;

const pieza = (procedencia, estado, dice) => { const e = h(`span.pieza.${procedencia}.${estado}`); if (dice) leyendas.set(e, dice); return e; };
// La leyenda de cada cuadrito: sale al pasar el ratón y, donde no hay ratón, al tocarlo.
const leyendas = new WeakMap();
const REVISADO = { publicado: "Revisado y publicado", preparado: "Revisado, vale; sin publicar", revisar: "Sin revisar" };
const leyendaDe = (f) => [["Estado", f.abierto ? "Publicado, pero sin cerrar: a los alumnos no les sale" : REVISADO[f.estado]], ["Fuente", [f.obra, PROCEDENCIAS[f.procedencia]].filter(Boolean).join(" · ")], ["Número", f.estado === "publicado" && f.id], ["Aviso", f.revision && `Vuelve a mirarlo. ${f.revision.motivo}`]];
function conLeyendas(caja) {
  const globo = h("div.globo", { role: "tooltip", hidden: true });
  const mostrar = (e) => {
    const p = e.target.closest?.(".pieza"), dice = p && leyendas.get(p); if (!dice) { globo.hidden = true; return; }
    globo.replaceChildren(h("dl", {}, dice.filter(([, v]) => v).map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))))); globo.hidden = false;
    const r = p.getBoundingClientRect(), g = globo.getBoundingClientRect(), ancho = document.documentElement.clientWidth;
    globo.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - g.width / 2, ancho - g.width - 8))}px`;
    globo.style.top = `${r.top - g.height - 8 >= 8 ? r.top - g.height - 8 : r.bottom + 8}px`;
  };
  caja.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") mostrar(e); });
  caja.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") globo.hidden = true; });
  caja.addEventListener("click", mostrar);
  const quitar = () => { if (!caja.isConnected) return removeEventListener("scroll", quitar, true); globo.hidden = true; };
  addEventListener("scroll", quitar, { capture: true, passive: true });
  caja.append(globo); return caja;
}
// Los apartados que se pliegan (uno por curso, y el de los cuestionarios). El navegador recuerda cuáles quedaron plegados.
const PLEGADOS = "indice-plegados";
let plegados = new Set();
try { plegados = new Set([].concat(JSON.parse(localStorage.getItem(PLEGADOS)) ?? [])); } catch { /* sin memoria: salen todos abiertos */ }
function plegable(cual, titulo, resumen, ...dentro) {
  const caja = h("details.curso", { open: !plegados.has(cual) }, h("summary", { onclick: () => {
    // Se apunta al pulsar, y no con el aviso «toggle», que llega más tarde: si entre medias la pantalla se rehace, se perdería.
    plegados[caja.open ? "add" : "delete"](cual);
    try { localStorage.setItem(PLEGADOS, JSON.stringify([...plegados])); } catch { /* vale solo hasta recargar */ }
  } }, h("h2", {}, titulo), resumen && h("span.suave", {}, resumen)), dentro);
  return h("section", {}, caja);
}
const nombreDe = (f) => f.obra || (f.procedencia === "sin" ? "Sin procedencia anotada" : PROCEDENCIAS[f.procedencia]);
const cuenta = (lista, si) => lista.filter(si).length;
const enPalabras = (lista) => LISTA.map((p) => [cuenta(lista, (f) => f.procedencia === p), PROCEDENCIAS[p].toLowerCase()]).filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(", ");

// `almacen` (almacen.js): el material que no es público y las correcciones de las fichas. Sin él, solo se consulta.
export async function pantallaTemas(direccion, almacen) {
  const de = almacen?.leer ? almacen : deArchivos; let falla = null;
  const [datos, preparados, material, vivo] = await Promise.all([propio("datos.json"), propio("preparados.json"),
    de.fichas().catch((e) => { falla = e; return null; }),            // lo que no está en el repositorio, que es público: partituras, lo que dijo Diego y lo descartado
    traer("/armonizar/banco.json").then(resumirBanco).catch(() => null)]);            // Armonizar está publicado en el mismo sitio
  const origen = reunir(juntar(vivo ?? datos.publicados, preparados), material), conMaterial = !!material;
  const buscador = crearBuscador(origen, material?.colecciones ?? [], direccion, de.leer, material && almacen);

  function porTemasDe(reunido) {
    const abiertos = reunido.filter((f) => f.abierto).length;
    const todos = reunido.filter((f) => seSuma(f) && (f.tema || f.leccion))
      .sort((a, b) => POR_ESTADO.indexOf(a.estado) - POR_ESTADO.indexOf(b.estado) || LISTA.indexOf(a.procedencia) - LISTA.indexOf(b.procedencia));
    const de = (estado) => cuenta(todos, (f) => f.estado === estado), sueltos = todos.filter((f) => !f.tema);

    function tema({ id, n, titulo }, cuentan = todos.filter((f) => esDe(f, id))) {
      const reservados = id ? reunido.filter((f) => f.estado === "reservado" && !f.aparte && esDe(f, id)) : [], suyos = [...cuentan, ...reservados];          // se ven en su tema, sin sumar en el total
      const ya = cuenta(suyos, (f) => f.estado === "publicado"), listos = cuenta(suyos, (f) => f.estado === "preparado"), porVer = cuenta(suyos, (f) => f.estado === "revisar");
      const contenidos = [...new Set(cuentan.map((f) => f.resumen).filter(Boolean))].map((c) => { const n = cuenta(cuentan, (f) => f.resumen === c); return `${n} ${!/^(al|del) /.test(c) ? "con" : n === 1 ? "modula" : "modulan"} ${c}`; });
      return h("li.tema", {}, h("span.orden", {}, n), h("span.titulo", {}, titulo, contenidos.length > 0 && h("small", {}, contenidos.join(" · "))),
        h("span.piezas", { role: "img", ariaLabel: suyos.length ? enPalabras(suyos) : "Ningún fragmento" }, suyos.map((f) => pieza(f.procedencia, f.revision ? `${f.estado}.otra-vez` : f.estado, leyendaDe(f)))),
        h("span.cifra", {}, h("b", {}, ya), h("small", {}, ya === 1 ? "publicado" : "publicados"), listos > 0 && h("small", {}, `+ ${listos} sin publicar`), porVer > 0 && h("small", {}, `+ ${porVer} sin revisar`), reservados.length > 0 && h("small", {}, `+ ${cuantos(reservados.length, "reservado", "reservados")}`)),
        conMaterial && suyos.length > 0 && h("button.enlace", { type: "button", onclick: () => ver("material", { tema: id ?? "sin" }) }, "Ver las partituras"),
        !conMaterial && suyos.length > 0 && h("details", {}, h("summary", {}, cuantos(suyos.length, "Ver el fragmento", "Ver los fragmentos").replace(/^\d+ /, "")),
          h("ul", {}, suyos.map((f) => h("li", {}, pieza(f.procedencia, f.estado), h("span", {}, f.estado === "publicado" && [h("a", { href: direccion(f.id), target: "_blank", rel: "noopener" }, f.id), " "], nombreDe(f), f.estado === "revisar" && " (sin revisar)"))))));
    }

    const delCurso = (temas) => {
      const suyos = todos.filter((f) => temas.some((t) => esDe(f, t.id))), n = (estado) => cuenta(suyos, (f) => f.estado === estado);
      return [cuantos(n("publicado"), "publicado", "publicados"), n("preparado") > 0 && `${n("preparado")} sin publicar`, n("revisar") > 0 && `${n("revisar")} sin revisar`].filter(Boolean).join(" · ");
    };
    const ejercicio = (e) => h("div.cuestionario", {}, h("span", {}, e.titulo),
      h("span.dibujo", { title: `${e.titulo}: ${cifra(e)} preguntas distintas` }, largo(h(`span.barra.${e.estado}${e.n > TOPE || (e.mas && e.n >= TOPE) ? ".sigue" : ""}`), e.n),
        e.melodias > 0 && h("span.piezas", { role: "img", ariaLabel: cuantos(e.melodias, "melodía", "melodías") }, Array.from({ length: e.melodias }, () => pieza(e.de, e.estado, [["Estado", e.estado === "publicado" ? "Publicada" : "Sin publicar"], ["Fuente", e.de === "real" ? "Melodía conocida" : "Escrita para la aplicación"]])))),
      h("span.cifra", {}, h("b", {}, cifra(e)), e.a3 && h("small", {}, `en A3, ${cifra(e.a3)}`), e.melodias > 0 && h("small", {}, `${e.melodias} melodías`), e.estado === "preparado" && h("small", {}, "sin publicar")));
    const cifra = (e) => `${e.mas ? "más de " : ""}${conMiles(e.n)}`;
    const largo = (barra, n) => { barra.style.width = `${Math.min(100, (100 * n) / TOPE)}%`; return barra; };

    const otraVez = cuenta(reunido, (f) => f.revision);
    return conLeyendas(h("div.indice", {},
      otraVez > 0 && h("section.volver-a-mirar", {}, h("h2", {}, cuantos(otraVez, "fragmento necesita que lo vuelvas a mirar", "fragmentos necesitan que los vuelvas a mirar")), h("p.explica", {}, "Ya los habías visto y después ha salido algo que tienes que decidir. En cada uno pone qué. En los cuadritos llevan un punto rojo."), h("button.principal", { type: "button", onclick: () => ver("material", { aviso: "otra" }) }, "Verlos")),
      h("section", {}, h("h2", {}, `${de("publicado")} fragmentos publicados y ${de("preparado")} aprobados sin publicar`),
        h("p.explica", {}, "Cada cuadrito es un fragmento. El color dice de dónde sale; el relleno, si los alumnos ya lo tienen. Pasa el ratón por encima, o tócalo, para ver cuál es."),
        abiertos > 0 && h("p.explica", {}, `De los publicados, ${abiertos} están sin cerrar en el Configurador: a los alumnos no les salen.`),
        h("div.claves", {}, h("ul", {}, LISTA.map((p) => h("li", {}, h("b", {}, cuenta(todos, (f) => f.procedencia === p)), pieza(p, "publicado"), PROCEDENCIAS[p]))),
          h("ul", {}, POR_ESTADO.map((e) => h("li", {}, h("b", {}, de(e)), pieza("neutra", e), { publicado: "Publicado en Armonizar", preparado: "Aprobado por ti, sin publicar", revisar: "Hecho, sin que lo hayas revisado" }[e])), h("li", {}, h("b", {}, cuenta(reunido, (f) => f.estado === "reservado" && !f.aparte && f.tema)), pieza("neutra", "reservado"), "Reservado por ti para más adelante"))),
        !vivo && h("p.aviso", {}, `No se ha podido leer Armonizar ahora mismo. Lo publicado es lo que había el ${fechaCorta(mediodia(datos.al))}.`)),
      INDICE.map(({ curso, materia = "Armonía", temas, nota }) => plegable(curso, `${materia} ${curso}`, delCurso(temas), h("ol", {}, temas.map((t) => tema(t))), h("p.explica", {}, nota))),
      sueltos.length > 0 && h("section", {}, h("h2", {}, "Sin tema en el índice"), h("ol", {}, tema({ n: "", titulo: [...new Set(sueltos.map((f) => f.leccion))].join(", ") }, sueltos))),
      !conMaterial && h("section", {}, h("h2", {}, "Aparte, sin contar arriba"), h("ul", {}, preparados.aparte.map((x) => h("li", {}, h("b", {}, x.n), " ", x.texto)))),
      plegable("cuestionarios", "Los demás cuestionarios", null,
        h("p.explica", {}, `Cuántas preguntas distintas puede sacar cada ejercicio. Las prepara un programa: donde pone «más de», seguían saliendo nuevas al dejar de contar. Las barras llegan hasta ${TOPE}; las que pasan de ahí acaban en punta. Los cuadritos son melodías.`),
        h("div.claves", {}, h("ul", {}, h("li", {}, pieza("real", "publicado"), "Melodías conocidas"), h("li", {}, pieza("app", "publicado"), "Melodías escritas para la aplicación")),
          h("ul", {}, h("li", {}, pieza("neutra", "publicado"), "Relleno: publicado"), h("li", {}, pieza("neutra", "preparado"), "Hueco o a rayas: sin publicar"))),
        datos.cuestionarios.map((g) => [h("h3", {}, g.titulo, " ", h("small.suave", {}, g.curso)), g.ejercicios.map(ejercicio)]),
        h("p.explica", {}, `Los monstruos y los ejercicios mezclados no salen: repiten las preguntas de su grupo. Contado el ${fechaCorta(mediodia(datos.al))}.`))));
  }
  let porTemas = porTemasDe(origen);
  if (conMaterial) almacen?.escuchar((apuntes) => {
    const ahora = aplicar(origen, apuntes), nuevo = porTemasDe(ahora);
    nuevo.hidden = porTemas.hidden; porTemas.replaceWith(nuevo); porTemas = nuevo;
    buscador.actualizar(ahora);
  }, buscador.sinGuardar);

  // Las dos caras: por temas, para ver cuánto hay; todo el material, para buscar.
  const pestanas = [["temas", "Por temas"], ["material", "Buscar en todo el material"]].map(([cual, texto]) => h("button", { type: "button", onclick: () => ver(cual) }, texto));
  function ver(cual, filtro) {
    if (filtro) buscador.poner(filtro);
    [porTemas, buscador.nodo].forEach((x, i) => { x.hidden = i !== (cual === "temas" ? 0 : 1); pestanas[i].setAttribute("aria-pressed", String(!x.hidden)); });
    if (filtro) buscador.nodo.scrollIntoView({ block: "start" });
  }
  ver("temas");
  return [h("h1", {}, "Índice de temas y fragmentos"), h("div.caras", { role: "group", ariaLabel: "Cómo verlo" }, pestanas), falla && almacen?.leer && h("p.aviso", {}, "No se han podido abrir las partituras sin publicar ni tus correcciones. Lo demás está al día."), porTemas, buscador.nodo];
}
