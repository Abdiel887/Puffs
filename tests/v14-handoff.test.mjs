import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { configureCamera } from '../src/features/home/scene/framing.ts';
import {previewRect} from '../src/features/home/scene/preview.ts';
function project(c,w,h,p){const q=new Vector3(...p).project(c);return[(q.x+1)*w/2,(1-q.y)*h/2];}
for(const [w,h,portrait] of [[390,664,true],[402,720,true],[430,810,true],[768,1024,true],[1920,919,false],[2560,1330,false],[844,390,false],[3840,2160,false]]) {
 const [rw,rh]=portrait?[1080,2340]:[2560,1440];const a=new PerspectiveCamera(),b=new PerspectiveCamera();
 configureCamera(a,w,h,h,portrait);configureCamera(b,rw,rh,rh,portrait);
 const rect=previewRect(w,h,portrait),k=rect.width/rw,left=(w-rect.width)/2;
 assert.ok(Math.abs(rect.height/rh-k)<1e-9);
 for(const point of [[0,0,0],[-.8,0,1],[.7,0,2.5]]) {
  const p=project(a,w,h,point),q=project(b,rw,rh,point);
  assert.ok(Math.hypot(left+q[0]*k-p[0],rect.top+q[1]*k-p[1])<.0001);
 }
}
console.log('V15 matching camera/poster/video projections: OK');
