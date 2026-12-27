// An independent circular timeline. Dragging changes only the angle,
// never the product index. Inverting the original eased motion allows
// autoplay to continue from exactly the angle chosen by the user.
const TAU = Math.PI * 2;
const mod = (n: number) => ((n % 1) + 1) % 1;
const eased = (p: number) => p - .82 * Math.sin(TAU * p) / TAU;
const inverse = (phase: number) => {
  let low = 0, high = 1;
  for (let i = 0; i < 26; i++) {
    const mid = (low + high) / 2;
    if (eased(mid) < phase) low = mid; else high = mid;
  }
  return (low + high) / 2;
};
const smooth = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

export class Rotation {
  product = 0;
  clock = 0;
  manual = false;
  armed = true;
  get phase() { return eased(this.clock); }
  get angle() { return -.27 + TAU * this.phase; }
  get amount() { return this.armed && !this.manual ? smooth((this.phase - .4) / .2) : 0; }
  get next() { return (this.product + 1) % 3; }
  get beat() { return Math.sin(Math.PI * this.clock) ** 2; }

  get time() { return (this.product + this.clock) * 6; }
  seek(seconds:number) {
    const t=((seconds%18)+18)%18; this.product=Math.floor(t/6); this.clock=(t%6)/6; this.manual=false; this.armed=true;
  }

  advance(seconds: number) {
    if (this.manual || seconds <= 0) return;
    this.clock += seconds / 6;
    while (this.clock >= 1) {
      this.clock -= 1;
      if (this.armed) this.product = this.next;
      this.armed = true;
    }
  }
  grab() {
    if (this.manual) return;
    // If grabbed during an ongoing dissolve, lock its dominant variant.
    // All subsequent manual angles use that single variant.
    if (this.amount >= .5) this.product = this.next;
    this.manual = true;
    this.armed = false;
  }
  rotate(deltaRadians: number) {
    if (!this.manual) return;
    this.clock = inverse(mod(this.phase + deltaRadians / TAU));
  }
  release() {
    if (!this.manual) return;
    this.manual = false;
    // If the rear transition point was already passed, postpone the
    // transition until the next turn, rather than jumping to another variant.
    this.armed = this.phase < .4;
  }
}
