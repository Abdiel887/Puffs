import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {RenderBudget} from '../src/features/home/scene/drag.ts';
import {configureCamera} from '../src/features/home/scene/framing.ts';

function screen(camera,width,height,world) {
  const point=new Vector3(...world).project(camera);
  return [(point.x+1)*width/2,(1-point.y)*height/2];
}
const points=[[-.8,0,1], [.7,0,2.5],[0,0,0],[.5,.2,1.8]];
for(const [width,visible,extra,portrait] of [[393,680,172,true],[390,700,144,true],[430,760,172,true],[844,320,70,false],[1920,920,80,false]]) {
  const old=new PerspectiveCamera(),extended=new PerspectiveCamera();
  configureCamera(old,width,visible,visible,portrait);
  configureCamera(extended,width,visible+extra,visible,portrait);
  for(const p of points) {
    const a=screen(old,width,visible,p), b=screen(extended,width,visible+extra,p);
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.001,JSON.stringify({width,visible,extra,a,b}));
  }
  configureCamera(extended,width,visible,visible,portrait);
  assert.equal(extended.view?.enabled??false,false);
  for(const p of points)assert.deepEqual(screen(old,width,visible,p),screen(extended,width,visible,p));
}
const desktop=new RenderBudget(false,1);
for(const [w,h] of [[1920,1080],[2560,1440],[3840,2160]]) {
  const pixels=desktop.ratio(w,h)**2*w*h;
  assert.ok(pixels>=w*h-.1,JSON.stringify({w,h,pixels}));
  assert.ok(pixels<=10500000+.1);
  console.log(`${w}×${h}: ${Math.round(pixels).toLocaleString()} initial render pixels`);
}
const retina=new RenderBudget(false,2);
assert.ok(retina.ratio(1920,1080)>=2);
const mobile=new RenderBudget(true,3);
assert.equal(mobile.ratio(393,852),1.25);
assert.ok(mobile.ratio(430,932)**2*430*932<=900000+.01);
const initial=desktop.ratio(3840,2160);
for(let i=1;i<=150;i++)desktop.sample(34,1500+i*34);
assert.ok(desktop.ratio(3840,2160)<initial);
console.log('Projected product positions preserved with extended viewport; mobile pixel ceiling preserved; desktop quality adapts: OK');
