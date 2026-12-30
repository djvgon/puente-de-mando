// El botón «Escuchar»: node --test reglas/pruebas/sonido.test.mjs. Con un sonido de mentira que falla como el del iPhone.
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

let hechos, cuelga;                        // `cuelga`: de cuántos no contesta al reanudarlos
class Sonido {
  constructor() { this.state = "suspended"; this.numero = hechos.push(this); this.osciladores = []; this.reloj = 0; this.anda = true; this.desde = performance.now(); }
  get currentTime() { return this.anda ? (performance.now() - this.desde) / 1000 : this.reloj; }
  parar() { this.reloj = this.currentTime; this.anda = false; }
  resume() { return this.numero <= cuelga || this.colgado ? new Promise(() => {}) : Promise.resolve().then(() => { this.state = "running"; }); }
  close() { this.state = "closed"; return Promise.resolve(); }
  valor() { return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }; }
  pieza() { const p = { connect: (a) => a, gain: this.valor(), frequency: this.valor() }; return p; }
  createGain() { return this.pieza(); }
  createDynamicsCompressor() { return this.pieza(); }
  createOscillator() { const o = { ...this.pieza(), start: (t) => { o.empieza = t; }, stop: (t) => { o.acaba = t; } }; this.osciladores.push(o); return o; }
}
const esperar = (ms) => new Promise((sigue) => setTimeout(sigue, ms)), vivos = (s) => s.osciladores.filter((o) => o.acaba > s.currentTime + 0.1).length;
let tocar, callar;
beforeEach(async (t) => { hechos = []; cuelga = 0; globalThis.window = { AudioContext: Sonido }; ({ tocar, callar } = await import(`../sonido.js?${t.name}`)); });
const ACORDE = [[[60, 64, 67]]], SUYOS = 15;             // tres notas de cinco sonidos cada una

test("al pulsar otra vez, lo nuevo corta lo anterior; y al pasar de pregunta, se calla", async () => {
  await tocar(ACORDE); assert.equal(vivos(hechos[0]), SUYOS);
  await tocar(ACORDE); assert.equal(hechos[0].osciladores.length, 2 * SUYOS); assert.equal(vivos(hechos[0]), SUYOS);
  callar(); assert.equal(vivos(hechos[0]), 0); assert.equal(hechos.length, 1);
});
test("de varios toques muy seguidos solo suena el último", async () => {
  await Promise.all([1, 2, 3, 4].map(() => tocar(ACORDE)));
  assert.equal(hechos[0].osciladores.length, SUYOS);
});
test("los acordes de un enlace suenan uno detrás de otro", async () => {
  await tocar([[[60], 0], [[62], 1.3]]);
  const [a, b] = [0, 5].map((i) => hechos[0].osciladores[i].empieza); assert.ok(Math.abs(b - a - 1.3) < 1e-6);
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
  cuelga = 2; await tocar(ACORDE); assert.ok(hechos.every((s) => !s.osciladores.length));
  cuelga = 0; hechos.at(-1).colgado = false; await tocar(ACORDE); assert.equal(vivos(hechos.at(-1)), SUYOS);
});
