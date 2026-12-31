// El botón «Escuchar»: node --test reglas/pruebas/sonido.test.mjs. Con un sonido de mentira que falla como el del iPhone.
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

let hechos, sinRed = 0, cuelga;                        // `cuelga`: de cuántos no contesta al reanudarlos
class Sonido {
  constructor() { this.state = "suspended"; this.numero = hechos.push(this); this.fuentes = [];  this.sampleRate = 100; this.reloj = 0; this.anda = true; this.desde = performance.now(); }
  get currentTime() { return this.anda ? (performance.now() - this.desde) / 1000 : this.reloj; }
  parar() { this.reloj = this.currentTime; this.anda = false; }
  resume() { return this.numero <= cuelga || this.colgado ? new Promise(() => {}) : Promise.resolve().then(() => { this.state = "running"; }); }
  close() { this.state = "closed"; return Promise.resolve(); }
  valor() { return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }; }
  pieza() { const p = { connect: (a) => a, gain: this.valor(), playbackRate: this.valor(), ...Object.fromEntries(["threshold", "knee", "ratio", "attack", "release"].map((x) => [x, {}])) }; return p; }
  createGain() { return this.pieza(); }
  createDynamicsCompressor() { return this.pieza(); }
  createConvolver() { return this.pieza(); }
  createBuffer(n, largo) { return { getChannelData: () => new Float32Array(largo) }; }
  createBufferSource() { const o = { ...this.pieza(), start: (t) => { o.empieza = t; }, stop: (t) => { o.acaba = t; } }; this.fuentes.push(o); return o; }
}
// El piano de verdad, sin descomprimir; `sinRed`: cuántas veces no se puede bajar.
class Aparte { decodeAudioData(b, bien, mal) { if (sinRed-- > 0) return mal(new Error("sin red")); assert.ok(b.byteLength > 20000); bien({ length: 200, sampleRate: 100, getChannelData: () => new Float32Array(200).fill(0.1) }); } }
const esperar = (ms) => new Promise((sigue) => setTimeout(sigue, ms)), vivos = (s) => s.fuentes.filter((o) => o.acaba > s.currentTime + 0.1).length;
let tocar, callar;
beforeEach(async (t) => { hechos = []; cuelga = 0; globalThis.window = { AudioContext: Sonido, OfflineAudioContext: Aparte }; ({ tocar, callar } = await import(`../sonido.js?${t.name}`)); });
const ACORDE = [[[60, 64, 67]]], SUYOS = 3;              // una tecla por nota

test("al pulsar otra vez, lo nuevo corta lo anterior; y al pasar de pregunta, se calla", async () => {
  await tocar(ACORDE); assert.equal(vivos(hechos[0]), SUYOS);
  await tocar(ACORDE); assert.equal(hechos[0].fuentes.length, 2 * SUYOS); assert.equal(vivos(hechos[0]), SUYOS);
  callar(); assert.equal(vivos(hechos[0]), 0); assert.equal(hechos.length, 1);
});
test("de varios toques muy seguidos solo suena el último", async () => {
  await Promise.all([1, 2, 3, 4].map(() => tocar(ACORDE)));
  assert.equal(hechos[0].fuentes.length, SUYOS);
});
test("los acordes de un enlace suenan uno detrás de otro", async () => {
  await tocar([[[60], 0], [[62], 1.3]]);
  const [a, b] = [0, 1].map((i) => hechos[0].fuentes[i].empieza); assert.ok(Math.abs(b - a - 1.3) < 1e-6);
});
test("si el sonido no contesta al reanudarlo, se empieza con otro", async () => {
  await tocar(ACORDE); hechos[0].state = "interrupted"; hechos[0].colgado = true;
  await tocar(ACORDE); assert.equal(hechos.length, 2); assert.equal(hechos[0].state, "closed"); assert.equal(vivos(hechos[1]), SUYOS);
});
test("si dice que suena pero su reloj está parado, también", async () => {
  await tocar(ACORDE); hechos[0].parar(); hechos[0].reloj = 0.0; await tocar(ACORDE);
  await esperar(600); await tocar(ACORDE); assert.equal(hechos.length, 2); assert.equal(vivos(hechos[1]), SUYOS);
});
test("si no hay manera, no suena, y al volver a tocar sí", async () => {
  cuelga = 2; await tocar(ACORDE); assert.ok(hechos.every((s) => !s.fuentes.length));
  cuelga = 0; hechos.at(-1).colgado = false; await tocar(ACORDE); assert.equal(vivos(hechos.at(-1)), SUYOS);
});
test("cada nota sale de la tecla más cercana, afinada, y la de arriba suena más que las de en medio", async () => {
  await tocar([[[60, 64, 67]], [[61], 0, 1, 0.6]]);
  assert.deepEqual(hechos[0].fuentes.map((o) => Math.round(12 * Math.log2(o.playbackRate.value))), [0, 1, 1, 1]);
});
test("si el piano no se puede bajar, no suena, y al volver a pulsar se intenta otra vez", async () => {
  sinRed = 1; await tocar(ACORDE); assert.equal(hechos[0].fuentes.length, 0);
  sinRed = 0; await tocar(ACORDE); assert.equal(vivos(hechos[0]), SUYOS);
});
test("flauta y oboe: primero la flauta, luego el oboe y luego los dos a la vez; y otro toque los corta", async () => {
  const { tocarPareja } = await import("../sonido.js?pareja");
  for (const cual of ["orden", "cruce"]) await tocarPareja(cual);
  const f = hechos[0].fuentes; assert.equal(f.length, 8); assert.equal(vivos(hechos[0]), 4);
  const [uno, otro, flauta, oboe] = f.slice(4); assert.ok(uno.acaba <= otro.empieza + 1e-6 && otro.acaba <= flauta.empieza + 1e-6); assert.equal(flauta.empieza, oboe.empieza);
  assert.equal(uno.buffer, flauta.buffer); assert.equal(otro.buffer, oboe.buffer); assert.notEqual(flauta.buffer, oboe.buffer);
});
