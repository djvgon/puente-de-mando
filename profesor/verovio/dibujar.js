// Dibuja una partitura MusicXML con Verovio (LGPL 3, sin cambios: https://www.verovio.org). Corre aparte de la página, en su propio hilo:
// así la página, que enseña nombres de alumnos, sigue sin poder ejecutar más que lo suyo, y no se queda parada mientras dibuja.
import crear from "./modulo.js";
import { VerovioToolkit } from "./verovio.js";
const modulo = crear();
onmessage = async ({ data: { n, xml } }) => {
  let t;
  try {
    t = new VerovioToolkit(await modulo);
    t.setOptions({ pageWidth: 1700, pageHeight: 60000, adjustPageHeight: true, adjustPageWidth: true, scale: 50, header: "none", footer: "none", svgViewBox: true, breaks: "auto", pageMarginLeft: 30, pageMarginRight: 30, pageMarginTop: 30, pageMarginBottom: 30 });
    if (!t.loadData(xml)) throw new Error("no se ha podido leer");
    postMessage({ n, svg: t.renderToSVG(1) });
  } catch { postMessage({ n, svg: null }); }
  finally { t?.destroy(); }
};
