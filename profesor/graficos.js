// Los dibujos: el calendario de la práctica y las barras. Cada marca dice su cifra al pasar por encima y
// al lector de pantalla; las barras la llevan además escrita.
import { h, tiempo, fechaLarga, fechaCorta, mesYAno, mesCorto, masDias, deLaSemana, lunesDe, mediodia } from "./piezas.js";

const TRAMOS = [[0, "nada"], [1, "menos de 10 min"], [600, "de 10 a 20"], [1200, "de 20 a 40"], [2400, "más de 40"]];
const tramo = (s) => TRAMOS.findLastIndex(([desde]) => s >= desde);
const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

const cuadro = (texto, segundos, dentro, clase = "") => h(`span.cuadro.t${tramo(segundos)}${clase}`, { title: texto, role: "img", ariaLabel: texto }, dentro);
const leyenda = (en) => h("p.leyenda", {}, `${en}: `, TRAMOS.map(([, nombre], i) => h("span", {}, h(`span.cuadro.t${i}`), nombre)));

// practica: [{ dia, hora, segundos }]. Tres miradas: una semana por horas, un mes, o el curso entero.
export function calendario(practica, hoy, comienzo) {
  const porDia = new Map(), porHora = new Map();
  for (const { dia, hora, segundos } of practica) {
    porDia.set(dia, (porDia.get(dia) ?? 0) + segundos);
    porHora.set(`${dia} ${hora}`, segundos);
  }
  const caja = h("div.calendario");
  let vista = "curso", dia = hoy;
  const del = (d) => porDia.get(d) ?? 0;
  const dice = (d) => `${fechaLarga(mediodia(d))}: ${del(d) ? tiempo(del(d)) : "no practicó"}`;
  const total = (dias) => tiempo(dias.reduce((s, d) => s + del(d), 0));
  const seguidos = (desde, n) => Array.from({ length: n }, (_, i) => masDias(desde, i));

  const VISTAS = {
    semana() {
      const dias = seguidos(lunesDe(dia), 7), horas = practica.filter((p) => dias.includes(p.dia)).map((p) => p.hora);
      const de = Math.min(16, ...horas), a = Math.max(21, ...horas);
      return [`Semana del ${fechaCorta(mediodia(dias[0]))} al ${fechaCorta(mediodia(dias[6]))}: ${total(dias)}`,
        h("div.rejilla.semana", {}, h("span"), dias.map((d, i) => h("span.rotulo", {}, `${DIAS[i]} ${+d.slice(8)}`)),
          Array.from({ length: a - de + 1 }, (_, i) => de + i).map((x) => [h("span.rotulo", {}, `${x} h`), dias.map((d) => {
            const s = porHora.get(`${d} ${x}`) ?? 0;
            return cuadro(`${fechaLarga(mediodia(d))}, de ${x} a ${x + 1}: ${s ? tiempo(s) : "no practicó"}`, s, s ? String(Math.max(1, Math.round(s / 60))) : "");
          })]))];
    },
    mes() {
      const primero = `${dia.slice(0, 8)}01`, dias = seguidos(primero, 31).filter((d) => d.slice(0, 7) === dia.slice(0, 7));
      return [`${mesYAno(mediodia(primero))}: ${total(dias)}`,
        h("div.rejilla.mes", {}, DIAS.map((d) => h("span.rotulo", {}, d)), Array.from({ length: deLaSemana(primero) }, () => h("span")),
          dias.map((d) => cuadro(dice(d), del(d), [h("small", {}, String(+d.slice(8))), del(d) ? h("b", {}, `${Math.max(1, Math.round(del(d) / 60))}′`) : ""], d > hoy ? ".futuro" : "")))];
    },
    curso() {
      const lunes = lunesDe(comienzo), semanas = Math.floor((Date.parse(hoy) - Date.parse(lunes)) / 604800000) + 1;
      const columnas = seguidos(lunes, semanas * 7), r = h("div.rejilla.curso");
      for (let s = 0; s < semanas; s++) {
        const d = columnas[s * 7], otro = s === 0 || d.slice(5, 7) !== columnas[s * 7 - 7].slice(5, 7);
        r.append(h("span.rotulo", {}, otro ? mesCorto(mediodia(d)) : ""), ...columnas.slice(s * 7, s * 7 + 7).map((x) => (x > hoy ? h("span") : cuadro(dice(x), del(x)))));
      }
      const dias = [...porDia.values()].filter(Boolean).length;
      return [`Desde el ${fechaCorta(mediodia(comienzo))}: ${total(columnas)} en ${dias} ${dias === 1 ? "día" : "días"}`, h("div.ancha", {}, r)];
    },
  };
  const mover = (n) => { dia = vista === "semana" ? masDias(dia, 7 * n) : masDias(`${masDias(`${dia.slice(0, 8)}15`, 30 * n).slice(0, 8)}01`, 14); if (dia > hoy) dia = hoy; pintar(); };
  function pintar() {
    const [titulo, dibujo] = VISTAS[vista](), quieto = vista === "curso";
    caja.replaceChildren(
      h("div.mandos", {}, h("div.opciones", { role: "group", ariaLabel: "Cómo mirarlo" }, [["semana", "Semana"], ["mes", "Mes"], ["curso", "Curso"]].map(([v, t]) =>
          h("button", { type: "button", ariaPressed: String(v === vista), onclick: () => { vista = v; pintar(); } }, t))),
        !quieto && h("button", { type: "button", ariaLabel: "Anterior", onclick: () => mover(-1) }, "‹"),
        !quieto && h("button", { type: "button", ariaLabel: "Siguiente", disabled: vista === "semana" ? lunesDe(dia) >= lunesDe(hoy) : dia.slice(0, 7) >= hoy.slice(0, 7), onclick: () => mover(1) }, "›"),
        h("strong.titulo", { role: "status" }, titulo)),
      dibujo, leyenda(vista === "semana" ? "Minutos en cada hora" : "En un día"));
  }
  pintar();
  return caja;
}

// filas: [{ nombre, valor, dice, partes?: [valor…] }]. Con partes, la barra se reparte en dos.
export function barras(filas, { mayor = Math.max(1, ...filas.map((f) => f.valor)) } = {}) {
  return h("div.barras", {}, filas.map((f) => h("div.fila", { title: `${typeof f.nombre === "string" ? f.nombre : f.dequien}: ${f.dice}` }, h("span.nombre", {}, f.nombre),
    h("span.carril", {}, (f.partes ?? [f.valor]).map((v, i) => { const b = h(`span.barra.s${i + 1}`); b.style.width = `${(100 * v) / mayor}%`; return v ? b : null; })),
    h("span.cifra", {}, f.dice))));
}

// Las veinticuatro horas, o las que hagan falta, en columnas.
export function porHoras(practica) {
  const h24 = Array(24).fill(0);
  for (const { hora, segundos } of practica) h24[hora] += segundos;
  const total = h24.reduce((a, b) => a + b, 0);
  if (!total) return h("p.vacio", {}, "Todavía no hay práctica en este tiempo.");
  const de = Math.min(8, h24.findIndex(Boolean)), mayor = Math.max(...h24);
  return h("div.columnas", {}, h24.slice(de).map((s, i) => {
    const x = de + i, texto = `De ${x} a ${x + 1}: ${tiempo(s)}${s ? ` (${Math.round((100 * s) / total)} %)` : ""}`;
    const b = h("span.barra.s1"); b.style.height = `${(100 * s) / mayor}%`;
    return h("div.columna", { title: texto, role: "img", ariaLabel: texto }, h("span.pozo", {}, h("span.cifra", {}, s && s === mayor ? tiempo(s) : ""), s ? b : null), h("span.rotulo", {}, String(x)));
  }));
}
