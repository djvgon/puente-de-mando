// Una partitura que se explica sola, como un pequeño vídeo (Diego, 31-XII-2026): cada hijo con `data-paso` es una escena, y lo que hay dentro se va
// dibujando (las animaciones están en estilo.css). El tiempo lo lleva el tramo de arriba: al llenarse, sale la escena siguiente, y tras la última vuelve
// a empezar. Pausa lo congela todo donde esté; las flechas pasan de escena sin cambiar si se está reproduciendo o no (Diego), y también se para solo si no se ve en la pantalla. Quien pide menos movimiento ve cada escena acabada y pasa a mano.
const Base = globalThis.HTMLElement ?? class {};
const PAUSA = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 0h3v10H1zM6 0h3v10H6z"/></svg>Pausa', REPRODUCIR = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 0l9 5-9 5z"/></svg>Reproducir';
export class PasosDePartitura extends Base {
  connectedCallback() {
    this.escenas = [...this.querySelectorAll("[data-paso]")]; this.parado = false; this.seVe = false;
    const sinMover = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!this.querySelector(".mandos")) this.insertAdjacentHTML("beforeend", `<div class="van" aria-hidden="true">${this.escenas.map((e) => `<i style="${e.getAttribute("style")}"></i>`).join("")}</div><div class="mandos"><button type="button" data-ir="-1" aria-label="Paso anterior">‹</button><button type="button" data-parar${sinMover ? " hidden" : ""}></button><button type="button" data-ir="1" aria-label="Paso siguiente">›</button></div>`);
    this.onclick = (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      ev.stopPropagation();
      if (b.dataset.ir) { this.ver(this.i + Number(b.dataset.ir)); if (this.parado) this.acabar(); } else { this.parado = !this.parado; this.poner(); }
    };
    this.onanimationend = (ev) => { if (ev.animationName === "correr") this.ver(this.i + 1); };
    this.ojo = new IntersectionObserver(([x]) => { this.seVe = x.isIntersecting; this.poner(); }, { threshold: 0.4 });
    this.ojo.observe(this); this.ver(0);
  }
  disconnectedCallback() { this.ojo?.disconnect(); }
  // Paso a paso con el vídeo parado: la escena sale ya dibujada entera, y «Reproducir» sigue con la siguiente.
  acabar() { const fin = parseFloat(this.escenas[this.i].style.getPropertyValue("--escena")) * 1000 - 1; for (const a of this.getAnimations({ subtree: true })) a.currentTime = fin; }
  poner() { this.classList.toggle("quieto", this.parado || !this.seVe); this.querySelector("[data-parar]").innerHTML = this.parado ? REPRODUCIR : PAUSA; }
  ver(i) {
    const n = this.escenas.length; this.i = (i + n) % n;
    this.escenas.forEach((e, k) => { e.classList.toggle("ahora", k === this.i); e.setAttribute("aria-hidden", k !== this.i); });
    this.querySelectorAll(".van i").forEach((e, k) => { e.classList.toggle("va", k === this.i); e.classList.toggle("vista", k < this.i); });
    this.poner();
  }
}
if (globalThis.customElements && !customElements.get("pasos-de-partitura")) customElements.define("pasos-de-partitura", PasosDePartitura);
