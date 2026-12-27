// The poster/video use a reference camera, not an arbitrary object-fit scale.
// All coordinates match configureCamera, including the desktop camera offset.
export function previewRect(width:number,visibleHeight:number,portrait:boolean) {
  const height=Math.max(1,visibleHeight);
  const aspect=width/height;
  const scale=portrait?Math.max(1,aspect/(1080/2340)):Math.min(Math.max(.55,(height-(height<=540?100:86))/height),aspect/(16/9));
  const referenceScale=portrait?1:(1440-86)/1440;
  const h=height*scale/referenceScale;
  const w=h*(portrait?1080/2340:16/9);
  return {width:w,height:h,top:(height-h)*(portrait?.5:.4675)};
}
