// Run with Node 22+ (native TS stripping), or with the Node version used
// for the production build here. No browser/GPU needed.
import assert from 'node:assert/strict';
import { Rotation } from '../src/features/home/scene/rotation.ts';
const tau = 2 * Math.PI;
const circ = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const near=(a,b)=>assert.ok(circ(a,b)<1e-5, `${a} != ${b}`);
const r=new Rotation();
assert.equal(r.product,0);
r.advance(3);assert.ok(r.amount>.49&&r.amount<.51);
r.advance(3);assert.equal(r.product,1);near(r.angle,-.27);
r.advance(6);assert.equal(r.product,2);
r.advance(6);assert.equal(r.product,0);near(r.angle,-.27);
for(const index of [0,1,2]){
  const model=new Rotation();model.product=index;model.advance(.5);model.grab();
  const starting=model.angle;
  for(let k=0;k<24;k++){model.rotate(tau/12);model.advance(.8);assert.equal(model.product,index);assert.equal(model.amount,0);}
  near(model.angle,starting);
  model.rotate(-tau*.31);const last=model.angle;model.release();near(model.angle,last);
  assert.equal(model.product,index);assert.equal(model.amount,0);
  model.advance(.01);assert.ok(circ(model.angle,last)<.04);
  model.advance(6); // deferred or normal next crossing, never skips variants
  assert.ok([index,(index+1)%3].includes(model.product));
}
// During a dissolve the dominant existing variant is locked immediately.
const blend=new Rotation();blend.advance(3.2);assert.ok(blend.amount>.5&&blend.amount<1);blend.grab();assert.equal(blend.product,1);
blend.rotate(tau*10);assert.equal(blend.product,1);
const last=blend.angle;blend.release();near(blend.angle,last);
console.log('Rotation: complete loop, each locked product, multiple full turns, backwards rotation, release continuity, deferred transitions: OK');
