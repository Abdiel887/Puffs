import { MathUtils, type PerspectiveCamera } from 'three';

// Keep the V12 subject scale in the visible viewport. When Safari provides
// extra document-backed height, extend the perspective downward, with the
// same camera and pixel-space positions in the unobscured area.
export function configureCamera(camera:PerspectiveCamera,width:number,height:number,visibleHeight:number,portrait:boolean) {
  const aspect=width/visibleHeight;
  const scale=portrait ? Math.max(1,aspect/(1080/2340)) :
    Math.min(Math.max(.55,(visibleHeight-(visibleHeight<=540?100:86))/visibleHeight),aspect/(16/9));
  const base=portrait?47:20;
  camera.aspect=aspect;
  camera.fov=MathUtils.radToDeg(2*Math.atan(Math.tan(MathUtils.degToRad(base/2))/scale));
  camera.position.set(0,portrait?-8.5:-11,portrait?2.4:2.62);
  camera.up.set(0,0,1);
  camera.lookAt(0,0,portrait?1.22:1.25);
  if(height>visibleHeight+1)camera.setViewOffset(width,visibleHeight,0,0,width,height);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  if(!portrait){
    camera.projectionMatrix.elements[9]-=.065*(visibleHeight/height);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  camera.updateMatrixWorld(true);
}
