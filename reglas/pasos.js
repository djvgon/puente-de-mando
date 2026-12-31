// Una partitura que se explica sola, paso a paso (Diego, 31-XII-2026: «una especie de pequeño vídeo que muestre el proceso»). Cada hijo con
// `data-paso` es una escena: se ven de una en una, avanza sola y al terminar vuelve a empezar. Solo corre mientras se ve en la pantalla.
const DURA = 6500;
const Base = globalThis.HTMLElement ?? class {};
export class PasosDePartitura extends Base {
  connectedCallback() {
    this.escenas = [...this.querySelectorAll("[data-paso]")]; this.i = 0;
    this.parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!this.querySelector(".mandos")) this.insertAdjacentHTML("beforeend", `<div class="mandos"><button type="button" data-ir="-1" aria-label="Paso anterior">‹</button><button type="button" data-parar></button><button type="button" data-ir="1" aria-label="Paso siguiente">›</button><span class="van">${this.escenas.map(() => "<i></i>").join("")}</span></div>`);
    this.onclick = (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      ev.stopPropagation();
      if (b.dataset.ir) { this.parado = true; this.ver(this.i + Number(b.dataset.ir)); } else { this.parado = !this.parado; this.ver(this.i + (this.parado ? 0 : 1)); }
    };
    this.ojo = new IntersectionObserver(([x]) => { const antes = this.seVe; this.seVe = x.isIntersecting; if (this.seVe !== antes) this.ver(this.i); }, { threshold: 0.4 });
    this.ojo.observe(this); this.ver(0);
  }
  disconnectedCallback() { clearTimeout(this.reloj); this.ojo?.disconnect(); }
  ver(i) {
    const n = this.escenas.length; this.i = (i + n) % n;
    this.escenas.forEach((e, k) => { e.classList.toggle("ahora", k === this.i); e.setAttribute("aria-hidden", k !== this.i); });
    this.querySelectorAll(".van i").forEach((e, k) => e.classList.toggle("va", k === this.i));
    this.querySelector("[data-parar]").textContent = this.parado ? "Seguir" : "Pausa";
    clearTimeout(this.reloj);
    if (!this.parado && this.seVe) this.reloj = setTimeout(() => this.ver(this.i + 1), DURA);
  }
}
if (globalThis.customElements && !customElements.get("pasos-de-partitura")) customElements.define("pasos-de-partitura", PasosDePartitura);
