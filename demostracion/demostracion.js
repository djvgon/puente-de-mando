// Una aplicación pequeña que usa la pieza común de principio a fin, como lo hará Armonizar.
// Hace de Armonizar ante la base de datos (sus modos y formatos), porque es la única declarada.
import { crearPuente } from "../pieza/1.0.0/puente.js";

const ver = (id) => document.getElementById(id);
const PREGUNTAS = [
  { fragmento: "demo-01", notas: [["Tríada en estado fundamental", "5"], ["Sexta", "6"]] },
  { fragmento: "demo-02", notas: [["Séptima de dominante", "7+"], ["Cuarta y sexta", "64"]] },
  { fragmento: "demo-03", notas: [["Sexta", "6"], ["Tríada en estado fundamental", "5"]] },
];
const CIFRAS = ["5", "6", "64", "7+"];
const FICHA = { modo: "Análisis", titulo: "Tema 7 · Demostración", lecciones: ["A-7"] };
const CLAVE = "demostracion.ficha";   // por dónde va la ficha: es de la aplicación, no de la pieza

const puente = await crearPuente({
  aplicacion: "armonizar", version: "demostracion-1",
  configuracion: globalThis.CONFIGURACION_DE_PRUEBAS ?? { metodo: /google|codigo/.exec(location.search)?.[0] ?? "clave" },
});
globalThis.puente = puente;
puente.ponerBarra(ver("barra"));

let pasada, marcha, reloj, enLaPuerta = false;

const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)); } catch { return null; } };
const anotar = () => { try { localStorage.setItem(CLAVE, JSON.stringify({ ...marcha, pasada: pasada.id, segundos: segundos() })); } catch { /* no se podrá retomar */ } };
const segundos = () => marcha.segundos + Math.round((Date.now() - reloj) / 1000);

async function empezar() {
  ver("ficha").hidden = true;
  enLaPuerta = true;
  await puente.ponerPuerta(ver("puerta"));
  enLaPuerta = false;
  // Lo que se hace aquí cuenta como una ficha de verdad y llegaría a la hoja: en la página publicada, solo el profesor.
  if (!globalThis.CONFIGURACION_DE_PRUEBAS && !puente.estado.profesor) {
    ver("ficha").hidden = false;
    ver("ficha").textContent = "Esta página es solo para las pruebas del profesor.";
    return;
  }
  const antes = leer();
  reloj = Date.now();
  // Si lo que hay a medias es de otra persona, la pieza dice que no y se empieza una ficha nueva.
  pasada = antes?.pasada ? puente.retomarFicha(antes.pasada, { ejercicio: antes.k + 1, segundos: antes.segundos }) : null;
  if (pasada) marcha = antes;
  else {
    marcha = { k: 0, segundos: 0, empezada: new Date().toISOString(), hechos: [] };
    pasada = puente.abrirFicha({ ...FICHA, repartida: true, filtro: { leccion: "A-7", n: PREGUNTAS.length }, fragmentos: PREGUNTAS.map((p) => p.fragmento) });
    controles();
  }
  anotar();
  pintar();
}
const controles = () => pasada.suceso("ejercicio", { ejercicio: marcha.k + 1, segundos: segundos(), datos: { controles: { instrumento: "piano" } } });

function pintar() {
  const caja = ver("ficha");
  caja.hidden = false;
  if (marcha.k >= PREGUNTAS.length) return pintarFinal(caja);
  const p = PREGUNTAS[marcha.k];
  caja.innerHTML = `<h2>Ejercicio ${marcha.k + 1} de ${PREGUNTAS.length}</h2><form>${p.notas.map(([nombre], i) => `
    <fieldset><legend>${nombre}</legend>${CIFRAS.map((c) => `<label><input type="radio" name="n${i}" value="${c}" required> ${c}</label>`).join("")}</fieldset>`).join("")}
    <button class="principal">Comprobar</button> <button type="button" id="ayuda">Ayuda</button> <button type="button" id="siguiente" hidden>Siguiente</button></form><p id="resultado" role="status"></p>`;
  const formulario = caja.querySelector("form");
  formulario.addEventListener("submit", (e) => { e.preventDefault(); comprobar(p, new FormData(formulario)); });
  ver("ayuda").addEventListener("click", () => {
    pasada.suceso("ayuda", { ejercicio: marcha.k + 1, segundos: segundos(), datos: { cual: "cifrados" } });
    ver("resultado").textContent = p.notas.map(([n, c]) => `${n}: ${c}`).join(" · ");
  });
  ver("siguiente").addEventListener("click", () => { marcha.k++; if (marcha.k < PREGUNTAS.length) controles(); else terminar(); anotar(); pintar(); });
  ver("siguiente").hidden = !marcha.hechos[marcha.k];
}

function comprobar(p, respuestas) {
  const notas = p.notas.map(([, buena], i) => ({ cifra: respuestas.get(`n${i}`), bien: respuestas.get(`n${i}`) === buena }));
  const aciertos = notas.filter((n) => n.bien).length;
  pasada.foto({ ejercicio: marcha.k + 1, segundos: segundos(), aciertos, total: notas.length, datos: { notas } });
  const h = marcha.hechos[marcha.k] ??= { primero: aciertos, intentos: 0, total: notas.length };
  h.ultimo = aciertos; h.intentos++;
  anotar();
  ver("resultado").innerHTML = notas.map((n, i) => `<span class="${n.bien ? "bien" : "fallo"}">${p.notas[i][0]}: ${n.bien ? "bien" : "mal"}</span>`).join(" · ");
  ver("siguiente").hidden = false;
}

const suma = (campo) => marcha.hechos.reduce((a, h) => a + h[campo], 0);
const nota = (aciertos) => Math.round(100 * aciertos / suma("total")) / 10;
function terminar() {
  const coma = (n) => String(n).replace(".", ",");
  const pri = suma("primero"), fin = suma("ultimo"), total = suma("total"), n = PREGUNTAS.length, s = segundos();
  const d = new Date(marcha.empezada), z = (x) => String(x).padStart(2, "0");
  const fecha = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
  const reint = suma("intentos") - n;
  pasada.terminar({ valores: {
    ALUMNO: "", PRACTICA: FICHA.titulo, MODO: FICHA.modo, FECHA: fecha, NOTA: coma(nota(pri)), NOTAFIN: coma(nota(fin)), HECHOS: n, PREVISTOS: n,
    COMPLETA: "sí", TOTAL: total, ACPRI: pri, ACFIN: fin, REINT: reint, SEGUNDOS: s, CONTENIDOS: "", CURSO: "",
    CODIGO: ["", FICHA.titulo, fecha, n, n, "si", coma(nota(pri)), coma(nota(fin)), total, pri, Math.round(100 * pri / total), fin, Math.round(100 * fin / total), reint, s].join(";"),
  } });
}

function pintarFinal(caja) {
  caja.innerHTML = `<h2>Ficha terminada</h2><p>Nota al primer intento: <strong>${String(nota(suma("primero"))).replace(".", ",")}</strong></p>
    <p id="liston"></p><button type="button" id="otra">Hacer otra vez</button>`;
  puente.liston(FICHA.modo, "A-7").then((minimo) => {
    if (minimo) ver("liston").textContent = nota(suma("primero")) >= minimo ? "Llegas al mínimo." : `No llega al mínimo, que es ${String(minimo).replace(".", ",")}. La ficha se guarda igual.`;
  });
  ver("otra").addEventListener("click", () => { localStorage.removeItem(CLAVE); empezar(); });
}

ver("mirar").addEventListener("click", async () => {
  const caja = ver("guardado");
  if (!puente.estado.dentro) { caja.textContent = "Entra primero: cada uno solo ve lo suyo."; return; }
  const filas = await puente.leer("pasadas?select=titulo,empezada_en,terminada_en,valores,registros(tipo,ejercicio,intento,aciertos,total,ocurrido_en)&order=empezada_en.desc&limit=3");
  if (!filas) { caja.textContent = "Ahora no se puede consultar."; return; }
  const h = (t) => new Date(t).toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "short", timeStyle: "medium" });
  caja.replaceChildren(...filas.flatMap((p) => {
    const titulo = document.createElement("p"), tabla = document.createElement("table");
    titulo.textContent = `${p.titulo}, empezada ${h(p.empezada_en)}: ${p.terminada_en ? `terminada, nota ${p.valores.NOTA}` : "sin terminar"}`;
    tabla.innerHTML = "<tr><th>Hora</th><th>Qué</th><th>Ejercicio</th><th>Intento</th><th>Aciertos</th></tr>";
    for (const r of p.registros.sort((a, b) => a.ocurrido_en.localeCompare(b.ocurrido_en))) {
      const fila = tabla.insertRow();
      for (const t of [h(r.ocurrido_en).split(", ")[1], r.tipo === "foto" ? "comprobar" : r.tipo, r.ejercicio ?? "", r.intento ?? "", r.total ? `${r.aciertos} de ${r.total}` : ""]) fila.insertCell().textContent = t;
    }
    return [titulo, tabla];
  }));
  if (!filas.length) caja.textContent = "Todavía nada.";
});

// Si cambia quién está dentro, la ficha que hay en pantalla ya no es suya: se empieza de nuevo.
// En la puerta no hace falta: ella misma se abre cuando alguien entra.
let nombre = puente.estado.nombre;
puente.alCambiar((e) => { if (e.nombre !== nombre) { nombre = e.nombre; if (!enLaPuerta) empezar(); } });
empezar();
