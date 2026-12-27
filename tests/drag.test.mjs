import assert from 'node:assert/strict';
import {DragMotion,RenderBudget} from '../src/features/home/scene/drag.ts';
import {Rotation} from '../src/features/home/scene/rotation.ts';
const drag=new DragMotion(),rotation=new Rotation();
drag.start();rotation.grab();
let n=0;
for(let i=0;i<60;i++){
  drag.add(.001); // a fraction of a CSS pixel
  n+=1000/60;
  rotation.rotate(drag.step(1/60,n));
}
assert.ok(rotation.angle>-.27+.04);assert.ok(rotation.angle<-.27+.061);
assert.equal(rotation.product,0);
drag.add(2*Math.PI*2+.5); // two more complete turns
drag.finish(n);
for(let i=0;i<7;i++){n+=1000/60;rotation.rotate(drag.step(1/60,n));}
assert.equal(drag.settling,false);assert.ok(Math.abs(drag.position-drag.target)<1e-10);
const last=rotation.angle;rotation.release();assert.ok(Math.abs(rotation.angle-last)<1e-10);assert.equal(rotation.product,0);
const budget=new RenderBudget(true,3);const before=budget.ratio(393,852);
for(let i=1;i<=100;i++)budget.sample(33,1400+i*33);
assert.equal(budget.ratio(393,852),before); // stable 30 Hz is not a slow GPU
for(let i=1;i<=100;i++)budget.sample(48,5000+i*48);
assert.ok(budget.ratio(393,852)<before);
for(let i=1;i<=500;i++)budget.sample(16.67,12000+i*16.67);
assert.ok(budget.ratio(393,852)>.8);
assert.ok(budget.ratio(430,932)**2*430*932<=1500000+.01);
console.log('Fractional drag, 360°, final angle, locked product, adaptive resolution and pixel ceiling: OK');
