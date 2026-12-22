// Pointer events can arrive in batches (especially on mobile). Keep a precise
// unwrapped angular target and approach it on rendering frames, independently
// of pointer delivery cadence. No quantization, inertia, or product skipping.
export class DragMotion {
  target=0;
  position=0;
  settling=false;
  private settleStart=0;
  private settleFrom=0;

  start() { this.target=0; this.position=0; this.settling=false; }
  add(radians:number) { if(Number.isFinite(radians))this.target+=radians; }
  finish(now:number) {this.settleStart=now;this.settleFrom=this.position;this.settling=true;}
  step(dt:number,now:number) {
    const previous=this.position;
    if(this.settling){
      // Finish exactly at the finger's final position, gently, within 90 ms.
      const t=Math.max(0,Math.min(1,(now-this.settleStart)/90));
      const k=1-(1-t)*(1-t)*(1-t);
      this.position=this.settleFrom+(this.target-this.settleFrom)*k;
      if(t===1||Math.abs(this.target-this.position)<.00015){this.position=this.target;this.settling=false;}
    } else {
      const diff=this.target-this.position;
      this.position+=Math.abs(diff)<.00015?diff:diff*(1-Math.exp(-Math.max(0,dt)/.022));
    }
    return this.position-previous;
  }
  snap() {const delta=this.target-this.position;this.position=this.target;this.settling=false;return delta;}
}

// Independent of user-agent guesses: pixel budget + measured cadence.
// A device restricted by the OS to 30 Hz is not forced into an endless
// quality-reduction loop: the budget has a hard floor and a cooldown.
export class RenderBudget {
  readonly max: number;
  readonly min: number;
  level: number;
  private slow=0;
  private fast=0;
  private lastChange=0;
  readonly mobile:boolean;
  constructor(mobile:boolean, dpr:number) {
    this.mobile=mobile;
    // Phones preserve the proven V12 budget. On desktop, aim for native
    // display resolution (including QHD/4K) and supersample on fast GPUs.
    this.max=mobile?Math.min(dpr,1.65):Math.min(2.5,Math.max(1.5,dpr*1.25));
    this.min=Math.min(this.max,mobile?.75:.75);
    this.level=Math.min(this.max,mobile?1.25:Math.max(1.25,dpr));
  }
  ratio(width:number,height:number) {
    const pixels=this.mobile?900000:10500000;
    return Math.min(this.level,Math.sqrt(pixels/Math.max(1,width*height)));
  }
  sample(ms:number,now:number) {
    if(ms<=0||ms>1000)return false;
    ms=Math.min(ms,120);
    // Count bad frames conservatively; never oscillate every frame.
    const bad=ms>22;
    this.slow=bad?this.slow+ms:Math.max(0,this.slow-ms*1.6);
    this.fast=ms<18.7?this.fast+ms:0;
    if(now-this.lastChange<1400)return false;
    const before=this.level;
    if(this.slow>350&&this.level>this.min+.01){
      this.level=Math.max(this.min,this.level*(this.mobile?.82:.90));
    }else if(this.fast>3500&&this.level<this.max-.01){
      this.level=Math.min(this.max,this.level*1.12);
    }
    if(before!==this.level){this.lastChange=now;this.slow=0;this.fast=0;return true;}
    return false;
  }
  clear(){this.slow=0;this.fast=0;}
}
