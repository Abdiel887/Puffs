import assert from 'node:assert/strict';
import { Rotation } from '../src/features/home/scene/rotation.ts';
import { PerspectiveCamera, Vector3 } from 'three';
import { configureCamera } from '../src/features/home/scene/framing.ts';
for (const t of [0,.33,2.95,5.999,6,8.5,12,17.999,18,19]) {
  const r=new Rotation();r.seek(t);
  assert.ok(Math.abs(r.time-((t%18)+18)%18)<.00001);
  assert.equal(r.product,Math.floor(((t%18)+18)%18/6));
  assert.ok(r.armed&&!r.manual);
  r.grab();const locked=r.product;
  r.rotate(4*Math.PI+.123);assert.equal(r.product,locked);
  const angle=r.angle;r.release();assert.equal(r.angle,angle);
}
function px(camera,w,h,p) {const q=new Vector3(...p).project(camera);return [(q.x+1)*w/2,(1-q.y)*h/2]}
for(const [w,h,portrait] of [[390,664,true],[402,720,true],[430,810,true],[768,1024,true],[1920,919,false],[2560,1330,false],[844,390,false],[3840,2160,false]]) {
  const [rw,rh]=portrait?[1080,2340]:[2560,1440];
  const a=new PerspectiveCamera(),b=new PerspectiveCamera();configureCamera(a,w,h,h,portrait);configureCamera(b,rw,rh,rh,portrait);
  const scale=portrait?Math.max(1,(w/h)/(1080/2340)):Math.min(Math.max(.55,(h-(h<=540?100:86))/h),(w/h)/(16/9));
  const refScale=portrait?1:(1440-86)/1440;
  const k=h*scale/(rh*refScale),left=(w-rw*k)/2,top=(h-rh*k)*(portrait?.5:.4675);
  for(const point of [[0,0,0],[-.8,0,1],[.7,0,2.5]]) {
    const p=px(a,w,h,point),q=px(b,rw,rh,point);
    assert.ok(Math.hypot(left+q[0]*k-p[0],top+q[1]*k-p[1])<.0001,JSON.stringify({w,h,portrait,p,q,k,left,top}));
  }
}
console.log('Video/studio scale and projected position, timeline seek, 360° lock and exact release: OK');
