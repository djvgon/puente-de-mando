// Lo justo de un ZIP: guardar un archivo dentro de otro y sacar uno. Hace falta para ir y volver de MuseScore (.mxl y .mscz son ZIP).
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const pasar = async (bytes, por) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(por)).arrayBuffer());
export const comprimir = (bytes) => pasar(bytes, new CompressionStream("gzip"));
export const descomprimir = (bytes) => pasar(bytes, new DecompressionStream("gzip"));

export function empaquetar(nombre, texto) {
  const n = new TextEncoder().encode(nombre), d = new TextEncoder().encode(texto), hoy = new Date();
  const fecha = ((hoy.getFullYear() - 1980) << 9) | ((hoy.getMonth() + 1) << 5) | hoy.getDate(), hora = (hoy.getHours() << 11) | (hoy.getMinutes() << 5);
  const comun = [[20, 2], [0x800, 2], [0, 2], [hora, 2], [fecha, 2], [crc(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
  const junta = (l) => { const b = new Uint8Array(l.reduce((s, [, t]) => s + t, 0)), v = new DataView(b.buffer); let i = 0; for (const [x, t] of l) { t === 2 ? v.setUint16(i, x, true) : v.setUint32(i, x, true); i += t; } return b; };
  const local = junta([[0x04034b50, 4], ...comun]), indice = junta([[0x02014b50, 4], [20, 2], ...comun, [0, 2], [0, 2], [0, 2], [0, 4], [0, 4]]);
  return new Blob([local, n, d, indice, n, junta([[0x06054b50, 4], [0, 2], [0, 2], [1, 2], [1, 2], [indice.length + n.length, 4], [local.length + n.length + d.length, 4], [0, 2]])], { type: "application/zip" });
}

export async function sacar(bytes, coincide) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = bytes.length - 22; while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) return null;
  for (let k = v.getUint16(fin + 10, true), p = v.getUint32(fin + 16, true); k > 0; k--) {
    const largo = v.getUint16(p + 28, true), nombre = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + largo));
    if (coincide(nombre)) {
      const de = v.getUint32(p + 42, true), ini = de + 30 + v.getUint16(de + 26, true) + v.getUint16(de + 28, true), datos = bytes.subarray(ini, ini + v.getUint32(p + 20, true));
      return v.getUint16(p + 10, true) ? pasar(datos, new DecompressionStream("deflate-raw")) : datos;
    }
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return null;
}
