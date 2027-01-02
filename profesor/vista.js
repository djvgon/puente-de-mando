// Las pantallas. Cada una pide lo suyo a `fuente` y se pinta entera.
import { h, hace, tiempo, reloj, cuantos, coma, numero, fechaLarga, fechaCorta, hora, diaDe, masDias, nombreEscucha, nombreAyuda, nombreControl, nombreInstrumento, nombreFalla, valorControl } from "./piezas.js";
import { calendario, barras, porHoras } from "./graficos.js";
import { pantallaLista } from "./lista.js";
import { leyenda, repasosDeHoy, semaforo } from "./semaforo.js";
import { cuentaDe, comoEsta } from "./presencia.js";
import { crearAnotador } from "./anotar.js";
import { mandoDelCamino } from "./camino.js";
import { pantallaTemas } from "./indice.js";
import { SIN_REGLAS, TITULOS } from "../reglas/catalogo.js";

const APLICACIONES = { armonizar: { nombre: "Armonizar", fragmento: (id) => `https://djvgon.github.io/armonizar/index.html#ej=${encodeURIComponent(id)}` } };
const MODOS = ["Análisis", "Audición", "Armonización de bajo", "Armonización de soprano", "Contrapunto"];
const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es");
const porTema = (a, b) => a.localeCompare(b, "es", { numeric: true });

export function montar(pagina, fuente, { nombre, salir, ejemplo = false, almacen }) {
  const cuerpo = h("main");
  const enlace = (a, texto) => h("a", { href: `#${a}` }, texto);
  const menu = h("nav", {}, enlace("clase", "Grupos"), enlace("anotar", "Anotar"), enlace("conjunto", "Seguimiento"), enlace("semaforo", "Dominio"), enlace("lista", "Alumnado"), enlace("temas", "Contenido musical"));
  pagina.replaceChildren(h("header", {}, h("strong", {}, "Vista de profesor"), menu,
    h("span.quien", {}, nombre, " ", salir && h("button", { type: "button", onclick: salir }, "Salir"))), cuerpo);

  let vez = 0, repaso = null;
  const rpc = (f, cuerpo = {}) => fuente.pedir(`rpc/${f}`, cuerpo);

  // Quién es cada código y en qué grupos está. Se pide de nuevo en cada pantalla: la lista puede haber cambiado.
  async function cargarClase() {
    const [curso, personas, grupos, matriculas, listones] = await Promise.all([rpc("mi_curso"), rpc("nombres_de_mis_alumnos"),
      fuente.pedir("grupos?select=id,curso,asignatura,nombre"), fuente.pedir("matriculas?select=codigo,grupo_id,activa"), fuente.pedir("listones?select=asignatura,modo,leccion,minimo")]);
    for (const g of grupos) g.rotulo = g.nombre.startsWith(g.asignatura) ? g.nombre : `${g.asignatura} · ${g.nombre}`;
    const alumnos = new Map();
    for (const m of matriculas) {
      if (!alumnos.has(m.codigo)) {
        const p = personas.find((x) => x.codigo === m.codigo);
        alumnos.set(m.codigo, { codigo: m.codigo, nombre: p?.nombre ?? `Persona borrada (${m.codigo.slice(0, 4)})`, correo: p?.correo, borrada: !p, grupos: [] });
      }
      const g = grupos.find((x) => x.id === m.grupo_id);
      if (g && m.activa && g.curso === curso) alumnos.get(m.codigo).grupos.push(g);
    }
    const todos = [...alumnos.values()].sort(porNombre);
    const deEsteCurso = grupos.filter((g) => g.curso === curso)
      .map((g) => ({ ...g, alumnos: todos.filter((a) => a.grupos.includes(g)) }))
      .sort((a, b) => porTema(a.rotulo, b.rotulo));
    return { curso, grupos: deEsteCurso, alumnos, todos, listones, quien: (c) => alumnos.get(c) ?? { codigo: c, nombre: "Alguien", grupos: [] } };
  }
  // El mínimo de una ficha para ese alumno, con las mismas reglas que `mi_liston`. null: no tiene, o saldrían dos.
  function minimoDe(clase, alumno, { modo, lecciones }) {
    const suyos = new Set(alumno.grupos.map((g) => {
      const de = clase.listones.filter((l) => l.asignatura === g.asignatura && l.modo === modo);
      return ((lecciones.length === 1 && de.find((l) => l.leccion === lecciones[0])) || de.find((l) => l.leccion === null))?.minimo || null;   // 0: ese tema no tiene
    }));
    return suyos.size === 1 ? [...suyos][0] : null;
  }

  // ---------- La clase ----------
  async function pantallaClase() {
    const [clase, ahora, resumen, noCuadran, rechazadas, errores, [puenteALaHoja], caminos] = await Promise.all([cargarClase(), rpc("practicando_ahora"), rpc("resumen_de_alumnos"),
      fuente.pedir("notas_que_no_cuadran?order=terminada_en.desc"), rpc("entradas_rechazadas"), fuente.pedir("errores?order=ocurrido_en.desc&limit=50"), fuente.pedir("puente?select=ultima_vez,listones_copiados_en,avisos"),
      fuente.pedir("caminos?select=grupo_id,empieza,va").catch(() => null)]);   // null: falta pegar 019
    const de = new Map(resumen.map((r) => [r.codigo, r]));
    const directo = h("div", {}, practicando(clase, ahora));
    repaso = async () => renovar(directo, practicando(clase, await rpc("practicando_ahora")));

    const dobles = clase.todos.filter((a) => new Set(a.grupos.map((g) => g.asignatura)).size > 1);
    // El guion que lleva las fichas a la hoja pasa cada pocos minutos: media hora sin pasar es que se ha parado.
    const parado = puenteALaHoja && fuente.ahora() - new Date(puenteALaHoja.ultima_vez) > 1800000;
    const copiado = puenteALaHoja?.listones_copiados_en;
    const avisos = [
      parado && h("li", {}, h("strong", {}, "Las fichas no están pasando a tu hoja. "), `La última vez fue el ${fechaCorta(puenteALaHoja.ultima_vez)}, ${hora(puenteALaHoja.ultima_vez)}. No se pierde ninguna: siguen guardadas aquí.`),
      ...(puenteALaHoja?.avisos ?? []).map((a) => h("li", {}, h("strong", {}, "En tu hoja. "), a)),
      ...noCuadran.map((n) => h("li", {}, h("strong", {}, "Nota que no cuadra. "), `${clase.quien(n.codigo).nombre}, «${n.titulo}»: `,
        n.nota_enviada === n.nota_segun_intentos ? "la nota coincide, pero otro dato de la ficha no es el que sale de sus intentos. "
          : n.nota_segun_intentos === null ? `la ficha dice ${coma(n.nota_enviada)} y no hay intentos guardados. ` : `la ficha dice ${coma(n.nota_enviada)} y de sus intentos sale ${coma(n.nota_segun_intentos)}. `,
        enlace(`ficha-${n.pasada_id}`, "Ver la ficha"))),
      rechazadas.length && h("li", {}, h("strong", {}, "Fuera de la lista. "), `${cuantos(rechazadas.length, "cuenta ha intentado", "cuentas han intentado")} entrar sin estar en ella. `, enlace("lista", "Ver y decidir")),
      ...dobles.map((a) => h("li", {}, h("strong", {}, "En dos asignaturas. "), `${a.nombre} está en ${a.grupos.map((g) => g.rotulo).join(" y ")}. Si sus mínimos son distintos, no se le enseña ninguno.`)),
      errores.length && h("li", {}, h("details", {}, h("summary", {}, h("strong", {}, "Fallos al guardar. "), `${errores.length === 50 ? "Los 50 últimos" : cuantos(errores.length, "apuntado", "apuntados")}. Son para quien arregle la aplicación.`),
        h("ul", {}, errores.map((e) => h("li", {}, `${fechaCorta(e.ocurrido_en)}, ${hora(e.ocurrido_en)}, ${clase.quien(e.codigo).nombre}: `, h("code", {}, e.que)))))),
    ].filter(Boolean);

    const antiguos = clase.todos.filter((a) => !a.grupos.length);
    const tabla = (alumnos) => h("div.ancha", {}, h("table.clase", {}, h("thead", {}, h("tr", {}, ["Alumno", "Última vez", "Últimos 7 días", "Fichas en 7 días", "Fichas en total"].map((t, i) => h(i > 1 ? "th.n" : "th", { scope: "col" }, t)))),
      h("tbody", {}, alumnos.map((a) => { const r = de.get(a.codigo); return h("tr", {}, h("td", {}, enlace(`alumno-${a.codigo}`, a.nombre)), h("td", {}, hace(r?.ultima, fuente.ahora())),
        h("td.n", {}, r?.segundos_semana ? tiempo(r.segundos_semana) : "—"), h("td.n", {}, r?.fichas_semana || "—"), h("td.n", {}, r?.fichas ?? "—")); }))));
    return [h("h1", {}, "Grupos"), directo,
      h("section", {}, h("h2", {}, "Para revisar"), avisos.length ? h("ul.avisos", {}, avisos) : h("p.vacio", {}, "Nada que revisar.")),
      clase.grupos.filter((g) => g.alumnos.length).map((g) => h("section", {}, h("h2", {}, g.rotulo), caminos && mandoDelCamino(g, caminos.find((k) => k.grupo_id === g.id), rpc), tabla(g.alumnos))),
      antiguos.length && h("details.antiguos", {}, h("summary", {}, `Ya no están en la lista (${antiguos.length})`), tabla(antiguos)),
      h("p.pie", {}, puenteALaHoja && !parado && `Fichas pasadas a tu hoja por última vez: ${fechaCorta(puenteALaHoja.ultima_vez)}, ${hora(puenteALaHoja.ultima_vez)}. `, copiado ? `Mínimos copiados de tu hoja por última vez: ${fechaCorta(copiado)}, ${hora(copiado)}.` : "Los mínimos de tu hoja no se han copiado todavía.")];
  }
  function practicando(clase, ahora) {
    const de = new Map(ahora.map((x) => [x.codigo, x]));
    const grupos = clase.grupos.map((g) => [g, g.alumnos.filter((a) => de.has(a.codigo)), g.alumnos.filter((a) => !de.has(a.codigo))]).filter(([, x]) => x.length);
    const estados = new Map(ahora.map((x) => [x.codigo, comoEsta(x)]));
    return h("section.ahora", {}, h("h2", {}, "Practicando ahora"),
      grupos.length ? [h("p.cuenta", {}, cuentaDe([...new Set(grupos.flatMap(([, x]) => x))].map((a) => estados.get(a.codigo))).map(([clave, texto]) => h(`span.estado.${clave}`, {}, texto))),
        grupos.map(([g, suyos, faltan]) => h("div", {}, h("h3", {}, g.rotulo), h("ul", {}, suyos.map((a) => { const x = de.get(a.codigo), e = estados.get(a.codigo); return h("li", {}, enlace(`ficha-${x.pasada_id}`, a.nombre),
          e && h(`span.estado.${e.clave}`, {}, e.texto),
          h("small", {}, [x.modo, x.titulo, x.ejercicio && x.de > 1 && `ejercicio ${x.ejercicio}${x.modo === "Reglas de escritura" ? "" : ` de ${x.de}`}`, !e && hace(x.ultimo, fuente.ahora())].filter(Boolean).join(" · "))); })),
          faltan.length > 0 && h("p.faltan-ahora", {}, h("small", {}, `Sin practicar ahora: ${faltan.map((a) => a.nombre).join(", ")}.`)))),
      ] : h("p.vacio", {}, "Nadie en los últimos diez minutos."));
  }
  // Cambia cada pocos segundos: si están los mismos, solo se tocan los textos, para no quitar un nombre justo cuando se va a pulsar.
  function renovar(caja, nuevo) {
    const nombres = (x) => [...x.querySelectorAll("li a")].map((a) => a.href + a.textContent).join();
    const partes = (x) => [...x.querySelectorAll(".cuenta, li .estado, small")];
    const [viejas, nuevas] = [partes(caja), partes(nuevo)];
    if (!nuevas.length || nombres(caja) !== nombres(nuevo) || viejas.length !== nuevas.length) return caja.replaceChildren(nuevo);
    viejas.forEach((v, i) => { if (!v.isEqualNode(nuevas[i])) v.replaceWith(nuevas[i]); });
  }

  // ---------- Un alumno ----------
  const estadoDe = (p) => (p.terminada_en ? "Terminada" : p.tipo === "ejercicio" ? (p.hechos ? "Hecho" : "Sin comprobar") : `Sin terminar: ${p.aplicacion === "reglas" ? `${p.hechos} preguntas` : `${p.hechos} de ${p.fragmentos.length}`}`);
  const notaDe = (p) => (p.nota ? [h("strong", {}, p.nota), p.nota_final !== p.nota && h("small.debajo", {}, `${p.nota_final} tras corregir`)] : "—");

  async function pantallaAlumno(codigo) {
    const [clase, pasadas, practica, noCuadran, anotadas] = await Promise.all([cargarClase(), rpc("pasadas_de", { p_codigo: codigo }), rpc("practica", { p_codigo: codigo }), fuente.pedir("notas_que_no_cuadran?order=terminada_en.desc"),
      fuente.pedir(`anotaciones?codigo=eq.${codigo}&quitada_en=is.null&select=id,temas,marcas,leccion,nota,anotada_en&order=anotada_en.desc`).catch(() => null)]);   // null: falta pegar 012
    const a = clase.alumnos.get(codigo);
    if (!a) return [h("p.vacio", {}, "Esa persona no está entre tus alumnos. "), enlace("clase", "Volver a la clase")];
    const mal = new Set(noCuadran.map((n) => n.pasada_id)), hoy = diaDe(fuente.ahora());
    const terminadas = pasadas.filter((p) => p.tipo === "ficha" && p.terminada_en), aMedias = pasadas.filter((p) => p.tipo === "ficha" && !p.terminada_en);
    const inicio = `${clase.curso.slice(0, 4)}-09-15`, comienzo = [inicio, ...practica.map((p) => p.dia)].filter((d) => d >= inicio).sort()[0];
    const deEsteCurso = practica.filter((p) => p.dia >= inicio);

    // De cada tema y modo, la nota del primer intento de cada ficha, en el orden en que las hizo.
    const camino = new Map();
    for (const p of terminadas.filter((x) => x.nota).toReversed()) for (const l of p.lecciones) camino.set(`${l} ${p.modo}`, [...(camino.get(`${l} ${p.modo}`) ?? []), p]);
    const conNota = terminadas.filter((p) => p.nota);
    const temas = [...new Set(conNota.flatMap((p) => p.lecciones))].sort(porTema), modos = [...new Set([...MODOS, ...conNota.map((p) => p.modo)])].filter((m) => conNota.some((p) => p.modo === m));
    const casilla = (l, m) => {
      const fichas = camino.get(`${l} ${m}`);
      if (!fichas) return h("td.vacio", {}, "—");
      const minimo = minimoDe(clase, a, { modo: m, lecciones: [l] }), mejor = Math.max(...fichas.map((p) => numero(p.nota)));
      return h("td", {}, h("span.camino", {}, fichas.length > 5 && "… ", fichas.slice(-5).map((p, i) => [i > 0 && " → ", h("a", { href: `#ficha-${p.id}`, title: `${fechaLarga(p.empezada_en)}` }, p.nota)])),
        minimo !== null && h("small", {}, mejor >= minimo ? `✓ llega al ${coma(minimo)}` : `aún no llega al ${coma(minimo)}`));
    };

    const filas = h("tbody"), masFilas = h("div");
    let filtro = "todas", hasta = 25;
    const FILTROS = { todas: () => true, terminadas: (p) => p.tipo === "ficha" && p.terminada_en, medias: (p) => p.tipo === "ficha" && !p.terminada_en, sueltos: (p) => p.tipo === "ejercicio" };
    function pintarFilas() {
      const suyas = pasadas.filter(FILTROS[filtro]);
      filas.replaceChildren(...suyas.slice(0, hasta).map((p) => h("tr", {}, h("td.fecha", {}, `${fechaCorta(p.empezada_en)}, ${hora(p.empezada_en)}`), h("td", {}, enlace(`ficha-${p.id}`, p.titulo || p.fragmentos[0]), h("small.debajo", {}, p.tipo === "ficha" ? p.modo : `${p.modo} · ejercicio suelto`)),
        h("td", {}, estadoDe(p)), h("td", {}, notaDe(p)), h("td.n", {}, tiempo(p.segundos)),
        h("td", {}, [mal.has(p.id) && h("span.senal.mal", {}, "⚠ nota que no cuadra"), p.soluciones > 0 && h("span.senal", {}, `solución vista en ${p.soluciones}`), p.recargas > 0 && h("span.senal", {}, "retomada")]))));
      masFilas.replaceChildren(...(suyas.length > hasta ? [h("button", { type: "button", onclick: () => { hasta += 50; pintarFilas(); } }, `Ver más (quedan ${suyas.length - hasta})`)] : suyas.length ? [] : [h("p.vacio", {}, "Ninguna.")]));
    }
    pintarFilas();

    return [h("p.volver", {}, enlace("clase", "‹ Grupos")), h("h1", {}, a.nombre),
      h("p.datos", {}, [a.grupos.map((g) => g.rotulo).join(" y ") || "Ya no está en la lista de este curso", `última vez: ${hace(practica.length ? pasadas[0]?.empezada_en : null, fuente.ahora())}`,
        `${cuantos(terminadas.length, "ficha terminada", "fichas terminadas")} y ${aMedias.length} sin terminar`].join(" · ")),
      temas.length > 0 && h("section", {}, h("h2", {}, "Cómo va en cada tema"), h("p.explica", {}, "La nota del primer intento de cada ficha terminada, de la más antigua a la más reciente. Las fichas que mezclan temas salen en todos los suyos."),
        h("div.ancha", {}, h("table.temas", {}, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Tema"), modos.map((m) => h("th", { scope: "col" }, m)))), h("tbody", {}, temas.map((l) => h("tr", {}, h("th", { scope: "row" }, l), modos.map((m) => casilla(l, m)))))))),
      anotadas && anotador.anotado(anotadas),
      h("section", {}, h("h2", {}, "Cuándo practica"), calendario(deEsteCurso, hoy, comienzo)),
      h("section", {}, h("h2", {}, "A qué horas"), porHoras(deEsteCurso)),
      h("section", {}, h("h2", {}, "Todo lo que ha hecho"),
        h("label", {}, "Ver ", h("select", { onchange: (e) => { filtro = e.target.value; hasta = 25; pintarFilas(); } }, [["todas", "todo"], ["terminadas", "fichas terminadas"], ["medias", "fichas sin terminar"], ["sueltos", "ejercicios sueltos"]].map(([v, t]) => h("option", { value: v }, t)))),
        h("div.ancha", {}, h("table", {}, h("thead", {}, h("tr", {}, ["Cuándo", "Qué", "Estado", "Nota al primer intento", "Tiempo", ""].map((t, i) => h(i === 4 ? "th.n" : "th", { scope: "col" }, t)))), filas)), masFilas)];
  }

  // ---------- Una ficha, intento a intento ----------
  async function pantallaFicha(id) {
    const [p] = await fuente.pedir(`pasadas?id=eq.${id}&select=codigo`);
    if (!p) return [h("p.vacio", {}, "Esa ficha no existe o no es de un alumno tuyo. "), enlace("clase", "Volver a la clase")];
    const [clase, pasadas, noCuadran, registros] = await Promise.all([cargarClase(), rpc("pasadas_de", { p_codigo: p.codigo }), fuente.pedir("notas_que_no_cuadran?order=terminada_en.desc"), registrosDe(id)]);
    const f = pasadas.find((x) => x.id === id), a = clase.quien(p.codigo), aviso = noCuadran.find((n) => n.pasada_id === id), minimo = minimoDe(clase, a, f), app = APLICACIONES[f.aplicacion];
    return [h("p.volver", {}, enlace(`alumno-${a.codigo}`, `‹ ${a.nombre}`)), h("h1", {}, f.titulo || f.fragmentos[0]),
      h("p.datos", {}, [a.nombre, f.modo, f.tipo === "ejercicio" ? "ejercicio suelto" : f.repartida ? "ficha repartida" : "ficha de práctica libre", `${fechaLarga(f.empezada_en)}, ${hora(f.empezada_en)}`, tiempo(f.segundos), estadoDe(f)].join(" · ")),
      f.nota && h("p.nota", {}, "Nota al primer intento: ", h("strong", {}, f.nota), f.nota_final !== f.nota && ` · tras corregir: ${f.nota_final}`, minimo !== null && h("small", {}, numero(f.nota) >= minimo ? ` ✓ llega al mínimo, que es ${coma(minimo)}` : ` no llega al mínimo, que es ${coma(minimo)}`)),
      aviso && h("p.mal", {}, "⚠ Los datos con que se terminó esta ficha no cuadran con los intentos guardados", aviso.nota_enviada !== aviso.nota_segun_intentos && aviso.nota_segun_intentos !== null && `: de ellos sale un ${coma(aviso.nota_segun_intentos)}`, "."),
      // En las reglas, la práctica se abre con sitio para más preguntas de las que suelen hacer falta.
      (f.aplicacion === "reglas" ? f.fragmentos.slice(0, f.hechos) : f.fragmentos).map((fragmento, i) => ejercicio(i + 1, fragmento, registros.filter((r) => r.ejercicio === i + 1), app)),
      registros.some((r) => r.ejercicio === null) && h("section", {}, h("h2", {}, "Fuera de los ejercicios"), h("ol.sucesos", {}, sucesos(registros.filter((r) => r.ejercicio === null))))];
  }
  async function registrosDe(id) {
    const todos = [];
    for (let trozo; !trozo || trozo.length === 1000;) todos.push(...(trozo = await fuente.pedir(`registros?pasada_id=eq.${id}&select=ejercicio,tipo,intento,segundos,aciertos,total,datos,ocurrido_en&order=ocurrido_en,segundos,id&limit=1000&offset=${todos.length}`)));
    return todos;
  }
  function ejercicio(n, fragmento, registros, app) {
    const fotos = registros.filter((r) => r.tipo === "foto"), sinHacer = !fotos.length;
    const senales = [registros.some((r) => r.tipo === "reanudacion") && "retomado tras recargar", registros.some((r) => r.tipo === "solucion") && "solución vista", sinHacer && (registros.length ? "sin comprobar" : "no llegó")].filter(Boolean);
    const donde = app && !fragmento.startsWith("celula") ? h("a", { href: app.fragmento(fragmento), target: "_blank", rel: "noopener noreferrer", title: `Abrirlo en ${app.nombre}` }, fragmento) : fragmento;
    const inicio = registros.find((r) => r.tipo === "ejercicio")?.datos.controles;
    return h("section.ejercicio", {}, h("h2", {}, `Ejercicio ${n} `, h("small", {}, donde), senales.map((s) => h("span.senal", {}, s))),
      inicio && h("p.controles", {}, "Empezó con: ", Object.entries(inicio).filter(([k]) => k !== "instrumento_de_entrada").sort(([k]) => (k === "instrumento" ? -1 : 0)).map(([k, v]) => `${nombreControl(k).toLowerCase()}, ${valorControl(k, v)}${k === "instrumento" ? (inicio.instrumento_de_entrada ? " (el que viene puesto)" : " (elegido)") : ""}`).join(" · ")),
      h("ol.sucesos", {}, sucesos(registros)));
  }
  function sucesos(registros) {
    const lista = [];
    for (const r of registros) {
      if (r.tipo === "ejercicio") continue;
      const texto = r.tipo === "foto" ? null : { escucha: () => `Escucha: ${nombreEscucha(r.datos.cual).toLowerCase()}${r.datos.instrumento ? `, ${nombreInstrumento(r.datos.instrumento)}` : ""}`, ayuda: () => `Abre una ayuda: ${nombreAyuda(r.datos.cual)}`,
        control: () => `Cambia ${nombreControl(r.datos.cual).toLowerCase()}: ${valorControl(r.datos.cual, r.datos.valor)}`, solucion: () => "Pulsa «Ver la solución»", reanudacion: () => `Vuelve a empezar este ejercicio tras recargar la página (${fechaCorta(r.ocurrido_en)}, ${hora(r.ocurrido_en)})` }[r.tipo]?.() ?? r.tipo;
      const antes = lista.at(-1);
      if (texto && antes?.texto === texto) antes.veces++;     // tres escuchas seguidas de lo mismo, en una línea
      else lista.push({ texto, veces: 1, r });
    }
    return lista.map(({ texto, veces, r }) => (texto ? h(`li.${["solucion", "reanudacion"].includes(r.tipo) ? "importa" : "leve"}`, {}, h("time", {}, reloj(r.segundos)), h("span", {}, texto, veces > 1 && ` (${veces} veces)`))
      : h("li.intento", {}, h("time", {}, reloj(r.segundos)), h("div", {}, h("p", {}, h("strong", {}, `Intento ${r.intento}`), `: ${r.aciertos === r.total ? "todo bien" : `${r.aciertos} de ${r.total} bien`}`), respuesta(r.datos)))));
  }
  // Lo respondido. Lo que no se sepa leer se enseña tal como se guardó, para no callar nada.
  const cifra = (c) => (/^\d\d$/.test(c) ? `${c[0]}/${c[1]}` : c === "65d" ? "6/5 dism." : c);
  const sedaba = (d) => [`Se daba ${{ retardada: "la nota retardada", real: "la nota real" }[d.nota_dada] ?? "una voz entera"}, ${d.voz_dada === "alta" ? "arriba" : "abajo"}`,
    { facil: "nivel fácil", dificil: "nivel difícil" }[d.nivel]].filter(Boolean).join(" · ");
  function respuesta(d) {
    const escrita = (bien, partes, falla = []) => h(`li.${bien ? "bien" : "fallo"}`, {}, h("span.marca", { ariaLabel: bien ? "bien" : "mal" }, bien ? "✓" : "✗"), partes.length ? partes.map((x) => h("span", {}, x)) : h("span.vacio", {}, "sin responder"), falla.length > 0 && h("small", {}, falla.join(", ")));
    if (Array.isArray(d.notas)) return h("ol.notas", {}, d.notas.map((n) => escrita(n.bien,
      [[n.romano, n.romano2].filter(Boolean).join(" = "), n.cifra && cifra(n.cifra), [n.funcion, n.funcion2].filter(Boolean).join(" = "), n.tonalidad].filter(Boolean), n.falla)));
    if (Array.isArray(d.momentos)) return h("div", {}, d.voz_dada && h("p", {}, sedaba(d)), h("ol.notas", {}, d.momentos.map((m) => h("li", {}, h("span", {}, m.alta ?? "·"), h("span", {}, m.baja ?? "·")))), d.falla?.length > 0 && h("p.falla", {}, `✗ Falla: ${d.falla.map(nombreFalla).join(", ")}`));
    // El final de una melodía no es un error: se dice cómo concluye. `final` es de antes de que tuviera tres respuestas.
    if (/^fin/.test(d.tipo) && d.acorde && d.marcada) return h("p", {}, `El final de la melodía: ${(TITULOS[d.tipo] ?? "No es conclusivo").toLowerCase()}`, d.marcada !== d.tipo && [". Contestó: ", (TITULOS[d.marcada] ?? "No es conclusivo").toLowerCase()], ".");
    if (d.acorde && d.marcada) return h("p", {}, `${d.acorde.startsWith("X") ? "El enlace" : d.acorde.startsWith("M") ? "La melodía" : "El acorde"} ${d.tipo === "correcto" ? "estaba bien" : `tenía este error: ${TITULOS[d.tipo].toLowerCase()}`}`,
      d.senaladas === false && `. Acertó el error, pero no ${d.tipo === "incompleto" ? "la nota que falta" : "señaló bien las voces"}`,
      d.marcada !== d.tipo && [". Contestó: ", (TITULOS[d.marcada] ?? "No es conclusivo").toLowerCase()], ".");
    return h("code", {}, JSON.stringify(d));
  }

  // ---------- En conjunto ----------
  let grupoVisto = "todos", periodo = "30";
  async function pantallaConjunto() {
    const clase = await cargarClase(), grupos = clase.grupos.filter((g) => g.alumnos.length);
    const caja = h("div");
    const elegir = (rotulo, opciones, valor, al) => h("label", {}, rotulo, h("select", { onchange: (e) => { al(e.target.value); pintar(); } }, opciones.map(([v, t]) => h("option", { value: v, selected: v === valor }, t))));
    let turno = 0;
    async function pintar() {
      const mio = ++turno, hoy = diaDe(fuente.ahora()), desde = periodo === "curso" ? `${clase.curso.slice(0, 4)}-09-01` : masDias(hoy, 1 - Number(periodo));
      const [practica, uso] = await Promise.all([rpc("practica", { p_desde: desde }), rpc("uso_de_la_escucha", { p_desde: desde })]);
      if (mio !== turno) return;
      const visto = grupos.find((g) => String(g.id) === grupoVisto);
      const alumnos = visto?.alumnos ?? [...new Set(grupos.flatMap((g) => g.alumnos))].sort(porNombre), dentro = new Set(alumnos.map((a) => a.codigo));
      const p = practica.filter((x) => dentro.has(x.codigo)), u = uso.filter((x) => dentro.has(x.codigo));
      const suma = (filas, campo) => filas.reduce((s, x) => s + x[campo], 0), cuenta = (clase_, si = () => true) => suma(u.filter((x) => x.clase === clase_ && si(x)), "n");
      const total = suma(p, "segundos"), ejercicios = cuenta("ejercicios"), silencio = cuenta("en_silencio"), sonando = ejercicios - silencio;
      const parte = (n) => `${n} (${ejercicios ? Math.round((100 * n) / ejercicios) : 0} %)`;
      const nombres = (clase_, conocidos) => [...new Set([...conocidos, ...u.filter((x) => x.clase === clase_).map((x) => x.cual)])];
      const deUso = (clase_, traducir, todos) => nombres(clase_, todos).map((c) => { const n = cuenta(clase_, (x) => x.cual === c); return { nombre: traducir(c), valor: n, dice: n ? parte(n) : "nunca" }; }).sort((x, y) => y.valor - x.valor);
      const instrumentos = nombres("instrumento", []).map((c) => { const de = cuenta("instrumento", (x) => x.cual === c && x.de_entrada), si = cuenta("instrumento", (x) => x.cual === c && !x.de_entrada);
        return { nombre: nombreInstrumento(c), valor: de + si, partes: [si, de], dice: [si && cuantos(si, "elegido", "elegidos"), de && `${de} de entrada`].filter(Boolean).join(" · ") }; }).sort((x, y) => y.valor - x.valor);
      const porAlumno = alumnos.map((a) => { const s = suma(p.filter((x) => x.codigo === a.codigo), "segundos"); return { nombre: enlace(`alumno-${a.codigo}`, a.nombre), dequien: a.nombre, valor: s, dice: tiempo(s) }; });
      caja.replaceChildren(...[
        alumnos.length < 5 && h("p.aviso", {}, "Son menos de cinco alumnos: aquí se reconoce a cada uno. No enseñes esta pantalla a nadie más."),
        h("section", {}, h("h2", {}, `Cuánto han practicado: ${tiempo(total)}`), h("p.explica", {}, "Solo para ti. Los alumnos no ven esta comparación."), barras(porAlumno)),
        h("section", {}, h("h2", {}, "A qué horas"), porHoras(p)),
        h("section", {}, h("h2", {}, ejercicios ? `Escuchan en ${Math.round((100 * sonando) / ejercicios)} de cada 100 ejercicios` : "La escucha"), ejercicios ? [barras([{ nombre: "Escuchando algo", valor: sonando, dice: parte(sonando) }, { nombre: "En silencio", valor: silencio, dice: parte(silencio) }], { mayor: ejercicios }),
          h("h3", {}, "Qué escuchan"), h("p.explica", {}, "En cuántos ejercicios suena cada cosa. En un mismo ejercicio pueden sonar varias."), barras(deUso("escucha", nombreEscucha, nombreEscucha.todos), { mayor: ejercicios }),
          instrumentos.length > 0 && [h("h3", {}, "Con qué instrumento"), h("p.leyenda", {}, h("span", {}, h("span.muestra.s1"), "lo ha elegido el alumno"), h("span", {}, h("span.muestra.s2"), "es el que viene puesto")), barras(instrumentos)]] : h("p.vacio", {}, "Todavía no hay ejercicios comprobados en este tiempo.")),
        h("section", {}, h("h2", {}, "Las ayudas"), h("p.explica", {}, "En cuántos ejercicios se abre cada una."), barras(nombres("ayuda", nombreAyuda.todos).map((c) => { const n = cuenta("ayuda", (x) => x.cual === c); return { nombre: nombreAyuda(c), valor: n, dice: n ? cuantos(n, "ejercicio", "ejercicios") : "nunca" }; }).sort((x, y) => y.valor - x.valor), { mayor: Math.max(ejercicios, 1) })),
      ].filter(Boolean));
    }
    await pintar();
    return [h("h1", {}, "Seguimiento"), h("div.mandos", {}, elegir("Grupo ", [["todos", "Todos"], ...grupos.map((g) => [String(g.id), g.rotulo])], grupoVisto, (v) => { grupoVisto = v; }),
      elegir("Tiempo ", [["7", "Últimos 7 días"], ["30", "Últimos 30 días"], ["curso", "Todo el curso"]], periodo, (v) => { periodo = v; })), caja];
  }

  // ---------- El semáforo ----------
  // El orden de las columnas se recuerda en este navegador. Si no deja guardar, vale mientras la página siga abierta.
  const ORDEN = "profesor.dominio.al-reves";
  let cursoVisto = "todos", alReves = false;
  try { alReves = localStorage.getItem(ORDEN) === "1"; } catch { /* sin almacén */ }
  async function pantallaSemaforo() {
    const [clase, filas, repasos] = await Promise.all([cargarClase(), rpc("dominio_por_concepto"), rpc("repasos_de_la_clase").then((x) => repasosDeHoy(x))]);
    const grupos = clase.grupos.filter((g) => g.alumnos.length), asignaturas = [...new Set(grupos.map((g) => g.asignatura))];
    // Un curso entero y, si tiene varios grupos, también cada uno.
    const opciones = [["todos", "Todos"], ...asignaturas.flatMap((x) => { const suyos = grupos.filter((g) => g.asignatura === x); return [[x, x], ...(suyos.length > 1 ? suyos.map((g) => [String(g.id), `\u2003${g.rotulo}`]) : [])]; })];
    if (!opciones.some(([v]) => v === cursoVisto)) cursoVisto = "todos";
    const caja = h("div");
    const pintar = () => {
      const vistos = grupos.filter((g) => ["todos", g.asignatura, String(g.id)].includes(cursoVisto)), alumnos = [...new Set(vistos.flatMap((g) => g.alumnos))].sort(porNombre);
      const conReglas = !vistos.length || vistos.some((g) => !SIN_REGLAS.test(g.asignatura));
      caja.replaceChildren(semaforo(alumnos, filas, (a) => enlace(`alumno-${a.codigo}`, a.nombre), repasos, conReglas, alReves));
      orden.setAttribute("aria-pressed", alReves);
    };
    const orden = h("button", { type: "button", title: "Cambia el orden de las columnas: de los acordes al último tema, o al revés", onclick: () => {
      alReves = !alReves;
      try { localStorage.setItem(ORDEN, alReves ? "1" : "0"); } catch { /* sin almacén */ }
      pintar();
    } }, "Invertir");
    pintar();
    return [h("h1", {}, "Dominio"), h("div.dominio", {},
      h("div.mandos", {}, h("label", {}, "Curso ", h("select", { onchange: (e) => { cursoVisto = e.target.value; pintar(); } }, opciones.map(([v, x]) => h("option", { value: v, selected: v === cursoVisto }, x)))), orden),
      leyenda(), h("div.primero", {}, caja),
      h("p.explica", {}, "De 0 a 10. Lo reciente pesa más: la última respuesta cuenta entera y cada una hacia atrás, un 10 % menos. En las fichas de Armonizar se mira el primer intento de cada ejercicio. El borde morado es lo que hoy le toca repasar, de las reglas de escritura ya superadas: lo mismo que ve cada alumno al entrar."))];
  }

  // ---------- Ir de una a otra ----------
  const anotador = crearAnotador({ rpc, fuente, cargarClase });
  const PANTALLAS = { clase: pantallaClase, anotar: anotador.pantalla, alumno: pantallaAlumno, ficha: pantallaFicha, conjunto: pantallaConjunto, semaforo: pantallaSemaforo, lista: () => pantallaLista({ rpc, cargarClase, fuente, enlace, ejemplo, repintar: ir }), temas: () => pantallaTemas(APLICACIONES.armonizar.fragmento, almacen) };
  async function ir() {
    const mio = ++vez, [, cual = "clase", dato] = /^#(clase|anotar|alumno|ficha|conjunto|semaforo|lista|temas)(?:-([0-9a-f-]{36}))?$/.exec(location.hash) ?? [];
    repaso = null;
    cuerpo.setAttribute("aria-busy", "true");
    for (const a of menu.children) a.toggleAttribute("data-aqui", a.hash === `#${cual}`);
    let contenido;
    try { contenido = await PANTALLAS[cual](dato); }
    catch (error) {
      if (!error.motivo) console.error(error);
      contenido = [h("p.mal", { role: "alert" }, "No se ha podido cargar. ", error.message), h("button", { type: "button", onclick: ir }, "Volver a intentarlo")];
    }
    if (mio !== vez) return;          // mientras cargaba se ha ido a otra pantalla
    cuerpo.removeAttribute("aria-busy");
    cuerpo.replaceChildren(...contenido.flat(9).filter(Boolean));
  }
  const alCambiar = () => { scrollTo(0, 0); ir(); };
  const cada = setInterval(() => { if (!document.hidden) repaso?.().catch(() => {}); }, 5000);   // si falla una vez, a la siguiente
  addEventListener("hashchange", alCambiar);
  ir();
  return () => { vez++; anotador.quitar(); clearInterval(cada); removeEventListener("hashchange", alCambiar); };
}
