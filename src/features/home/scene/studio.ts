import * as THREE from 'three';
import { studioVertex, studioFragment, productVertex, productFragment } from './shaders';
import { Rotation } from './rotation';
import { DragMotion, RenderBudget } from './drag';
import { configureCamera } from './framing';

type Kind = 'box' | 'body' | 'mouth';
type TextureKey = 'box' | 'back' | 'side0' | 'side1' | 'body' | 'body-side' | 'mouth';
type Textures = Record<TextureKey, THREE.Texture[]>;
type RGB = [number, number, number];
type Piece = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial[]>; kind: Kind };
export type StudioHandle = { renderAt: (seconds:number) => void; time: () => number; canonical: () => boolean; manual: () => boolean };
type StudioOptions = { enabled: () => boolean; ready: () => void; fail: (reason: unknown) => void; signal: AbortSignal; offline?: boolean; onController?: (handle:StudioHandle)=>void; onActivate?: ()=>number|null; onManualRelease?:()=>void };
const color: RGB[] = [[.055,.38,.20],[.40,.67,.83],[.96,.41,.53]];
const top: RGB[] = [[.042,.048,.055],[.58,.78,.85],[.96,.49,.59]];
const mouth: RGB[] = [[.021,.024,.029],[.58,.78,.85],[.96,.49,.59]];
const bottom: RGB[] = [[.025,.03,.035],[.20,.38,.58],[.06,.48,.61]];
const keys: Record<Kind, (TextureKey | null)[]> = {
  box: ['box','back','side0','side1',null,null],
  body: ['body','body-side','body-side','body-side',null,null],
  mouth: ['mouth',null,null,null,null,null],
};
const path = '/media/hero-v14/';

function cuboidGeometry(mobile:boolean) {
  const vertices:number[]=[],normals:number[]=[],uvs:number[]=[],indices:number[]=[];
  // Indexed tessellation: 1,014 unique vertices instead of V11's 11,664
  // per mesh. Keep dense samples at the curved corners.
  const grid=mobile?[-1,-.98,-.94,-.88,-.79,-.65,0,.65,.79,.88,.94,.98,1]:
    [-1,-.995,-.985,-.97,-.95,-.925,-.90,-.86,-.81,-.75,-.67,-.55,0,.55,.67,.75,.81,.86,.90,.925,.95,.97,.985,.995,1];
  const faces=[[1,-1,0,2],[1,1,0,2],[0,-1,1,2],[0,1,1,2],[2,-1,0,1],[2,1,0,1]];
  const g=new THREE.BufferGeometry(), n=grid.length;
  faces.forEach(([axis,sign,uax,vax],face)=>{
    const base=vertices.length/3,start=indices.length;
    for(const u of grid)for(const v of grid){
      const pos=[0,0,0],normal=[0,0,0];pos[axis]=sign;pos[uax]=u;pos[vax]=v;normal[axis]=sign;
      let uu=(u+1)/2;if((axis===1&&sign===1)||(axis===0&&sign===-1))uu=1-uu;
      vertices.push(...pos);normals.push(...normal);uvs.push(uu,(v+1)/2);
    }
    for(let i=0;i<n-1;i++)for(let j=0;j<n-1;j++){
      const a=base+i*n+j,b=a+n,c=b+1,d=a+1;
      indices.push(a,b,c,a,c,d);
    }
    g.addGroup(start,indices.length-start,face);
  });
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  g.setIndex(indices);return g;
}

export async function mountStudio(host: HTMLElement, options: StudioOptions) {
  const loader = new THREE.TextureLoader();
  const ownedTextures = new Set<THREE.Texture>();
  const materials: THREE.RawShaderMaterial[] = [];
  const rotation = new Rotation();
  const drag=new DragMotion();
  const mobile=!options.offline&&(matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0);
  const budget=new RenderBudget(mobile,window.devicePixelRatio||1);
  let studioTarget:THREE.WebGLRenderTarget|undefined;
  let renderer: THREE.WebGLRenderer | undefined;
  let geom: THREE.BufferGeometry | undefined, bgGeom: THREE.BufferGeometry | undefined;
  let frame = 0, dead = false;
  const disposers: (()=>void)[] = [];
  const dispose = () => {
    if(dead) return; dead=true;
    cancelAnimationFrame(frame);
    disposers.forEach(fn=>fn());
    materials.forEach(m=>m.dispose());
    ownedTextures.forEach(t=>t.dispose());
    geom?.dispose();bgGeom?.dispose();studioTarget?.dispose();
    renderer?.dispose();renderer?.forceContextLoss();renderer?.domElement.remove();
  };
  options.signal.addEventListener('abort',dispose,{once:true});
  disposers.push(()=>options.signal.removeEventListener('abort',dispose));
  if(options.signal.aborted){dispose();return dispose;}
  try {
    // Use local resources only. A failed or unavailable WebGL context
    // switches to the original responsive MP4/poster implementation.
    renderer = new THREE.WebGLRenderer({antialias:!mobile,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:!!options.offline,stencil:false});
    const r=renderer;
    r.autoClear=false;
    r.toneMapping=THREE.NoToneMapping;
    r.debug.onShaderError=(_gl,_program,vs,fs)=>{
      throw new Error('Error de shader: '+_gl.getShaderInfoLog(vs)+' '+_gl.getShaderInfoLog(fs));
    };
    const canvas=r.domElement;
    canvas.className='hero-canvas';
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','Vista tridimensional. Arrastrá horizontalmente o usá las flechas izquierda y derecha para girar el producto.');
    canvas.setAttribute('role','img');
    let ready=false;
    const fail=(error:unknown)=>{if(dead)return; dispose(); options.fail(error);};
    const lost=(e:Event)=>{e.preventDefault();fail(new Error('Contexto WebGL perdido'));};
    canvas.addEventListener('webglcontextlost',lost);
    disposers.push(()=>canvas.removeEventListener('webglcontextlost',lost));
    const maxAniso=Math.min(mobile?2:16,r.capabilities.getMaxAnisotropy());
    const gl=r.getContext();
    const maxBufferSize=Math.min(r.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number);
    const fetchTexture=async (file:string)=>{
      const tex=await loader.loadAsync(path+file+'.webp');
      if(dead){tex.dispose();throw new Error('Carga cancelada');}
      tex.colorSpace=THREE.NoColorSpace;
      tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
      tex.anisotropy=maxAniso;
      tex.minFilter=THREE.LinearMipmapLinearFilter;
      tex.magFilter=THREE.LinearFilter;
      ownedTextures.add(tex);
      return tex;
    };
    const entries=await Promise.all((Object.keys({box:1,back:1,side0:1,side1:1,body:1,'body-side':1,mouth:1}) as TextureKey[]).map(async key=>{
      if(key==='back'||key==='mouth'){const t=await fetchTexture(key+'-0');return [key,[t,t,t]] as const;}
      return [key,await Promise.all([0,1,2].map(i=>fetchTexture(key+'-'+i)))] as const;
    }));
    if(dead)return dispose;
    const textures=Object.fromEntries(entries) as Textures;
    const fallback=textures.body[0];
    const camera=new THREE.PerspectiveCamera(20,1,.1,45);
    camera.up.set(0,0,1);
    const eye=camera.position;
    const bgScene=new THREE.Scene(), scene=new THREE.Scene(), reflection=new THREE.Scene();
    const bgCamera=new THREE.Camera(), compositeScene=new THREE.Scene();
    // The studio and reflection are deliberately soft. Render only those
    // passes at reduced resolution; the actual labels/model stay at the
    // adaptive full canvas resolution. This reduces fragment/GPU bandwidth.
    studioTarget=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    studioTarget.texture.generateMipmaps=false;
    geom=cuboidGeometry(mobile);
    bgGeom=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
    const bgUniforms={
      invVP:{value:new THREE.Matrix4()},eye:{value:eye},
      p0:{value:new THREE.Vector2()},p1:{value:new THREE.Vector2()},
      p2:{value:new THREE.Vector2(100,100)},p3:{value:new THREE.Vector2(100,100)},beat:{value:0},frameScale:{value:1}
    };
    const bgMaterial=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:studioVertex,fragmentShader:studioFragment,uniforms:bgUniforms,depthTest:false,depthWrite:false});
    materials.push(bgMaterial);
    const bg=new THREE.Mesh(bgGeom,bgMaterial);bg.frustumCulled=false;bgScene.add(bg);
    const compositeMaterial=new THREE.RawShaderMaterial({
      glslVersion:THREE.GLSL3,vertexShader:studioVertex,
      fragmentShader:`precision highp float; in vec2 ndc; out vec4 frag; uniform sampler2D studioImage; void main(){frag=texture(studioImage,ndc*.5+.5);}`,
      uniforms:{studioImage:{value:studioTarget.texture}},depthTest:false,depthWrite:false,
    });
    materials.push(compositeMaterial);
    const composite=new THREE.Mesh(bgGeom,compositeMaterial);composite.frustumCulled=false;compositeScene.add(composite);
    function createRoot(mirror:boolean,target:THREE.Scene){
      const root=new THREE.Group();target.add(root);
      const pieces=(['box','body','mouth'] as Kind[]).map(kind=>{
        const mats=keys[kind].map(()=>{
          const material=new THREE.RawShaderMaterial({
            glslVersion:THREE.GLSL3,vertexShader:productVertex,fragmentShader:productFragment,
            side:THREE.DoubleSide,forceSinglePass:true,transparent:mirror,depthWrite:true,
            uniforms:{
              dims:{value:new THREE.Vector3()},radius:{value:0},mirror:{value:mirror?1:0},
              t0:{value:fallback},t1:{value:fallback},eye:{value:eye},tint:{value:new THREE.Vector3()},
              mixV:{value:0},textureOn:{value:0},rough:{value:.4},beat:{value:0},metal:{value:.06},gloss:{value:.4},
              mipBias:{value:mobile?0:-.32},
            },
          });
          materials.push(material);return material;
        });
        const mesh=new THREE.Mesh(geom!,mats);mesh.frustumCulled=false;
        root.add(mesh);return {mesh,kind};
      });
      return {root,pieces};
    }
    const object=createRoot(false,scene), mirrored=createRoot(true,reflection);
    let width=1,height=1,portrait=false,bx=.89,dx=-.96;
    let ratio=0,bufferWidth=0,bufferHeight=0,geometryDirty=true;
    let dirty=true;
    function resize(){
      width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
      portrait=window.matchMedia('(orientation: portrait)').matches;
      const visibleHeight=Math.min(height,Math.max(1,parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--puffs-height'))||height));
      // Compute the same apparent product size as V12 in the visible
      // viewport, extending the projection into any additional iOS area.
      configureCamera(camera,width,height,visibleHeight,portrait);
      bgUniforms.frameScale.value=height/visibleHeight;
      camera.updateMatrixWorld(true);
      bgUniforms.invVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert();
      bx=portrait?.69:.89;dx=portrait?-.77:-.96;
      setResolution();
      geometryDirty=true;dirty=true;
    }
    function setResolution(){
      const dpr=Math.min(options.offline?1:budget.ratio(width,height),maxBufferSize/Math.max(width,height));
      const w=Math.max(1,Math.floor(width*dpr)),h=Math.max(1,Math.floor(height*dpr));
      if(w===bufferWidth&&h===bufferHeight&&dpr===ratio)return;
      ratio=dpr;bufferWidth=w;bufferHeight=h;
      r.setPixelRatio(dpr);r.setSize(width,height,false);
      const floorScale=options.offline?.52:mobile?.48:Math.min(.65,Math.sqrt(1800000/(w*h)));
      studioTarget!.setSize(Math.max(1,Math.floor(w*floorScale)),Math.max(1,Math.floor(h*floorScale)));
      canvas.dataset.renderScale=dpr.toFixed(2);
      canvas.dataset.renderPixels=String(w*h);
      dirty=true;
    }
    // Coalesce Safari address-bar resize bursts into the next frame.
    let resizePending=false;
    const scheduleResize=()=>{resizePending=true;};
    const ro=new ResizeObserver(scheduleResize);ro.observe(host);
    disposers.push(()=>ro.disconnect());
    window.addEventListener('resize',scheduleResize);
    window.visualViewport?.addEventListener('resize',scheduleResize);
    disposers.push(()=>{window.removeEventListener('resize',scheduleResize);window.visualViewport?.removeEventListener('resize',scheduleResize);});
    function updatePiece(piece:Piece, a:number,b:number,t:number){
      const {mesh,kind}=piece;
      const param=(values:number[])=>THREE.MathUtils.lerp(values[a],values[b],t);
      const tint=(values:RGB[])=>new THREE.Vector3(...values[a]).lerp(new THREE.Vector3(...values[b]),t);
      const bh=param([1.72,1.76,1.76]), bw=param([1.02,1.05,1.05]), bd=param([.42,.47,.47]);
      const mh=param([.49,.43,.43]),mw=param([.49,.46,.46]);
      let dims:number[],radius:number,rough:number,gloss:number,base:THREE.Vector3;
      if(kind==='box'){
        mesh.position.set(bx,.08,1.325);mesh.rotation.z=.07;
        dims=[1.23,param([.77,.73,.74]),2.65];radius=.025;rough=.48;gloss=.4;base=new THREE.Vector3(.09,.09,.1);
      } else if(kind==='body'){
        mesh.position.set(dx,-.05,bh/2);mesh.rotation.z=-.045;
        dims=[bw,bd,bh];radius=param([.055,.105,.105]);rough=.33;gloss=.57;base=tint(color);
      }else{
        const offset=param([-.20,-.16,-.16]);
        mesh.position.set(dx+offset*Math.cos(-.045),-.05+offset*Math.sin(-.045),bh+mh/2-param([.07,.065,.065]));
        mesh.rotation.z=-.045;
        dims=[mw,param([.30,.47*.73,.47*.73]),mh];radius=param([.135,.10,.10]);rough=param([.15,.22,.22]);gloss=param([1.16,.83,.83]);base=tint(mouth);
      }
      mesh.material.forEach((m,face)=>{
        const u=m.uniforms,key=keys[kind][face];
        u.dims.value.set(...dims);u.radius.value=radius;u.rough.value=rough;u.gloss.value=gloss;
        u.tint.value.copy(kind==='body'&&face===5?tint(top):kind==='body'&&face===4?tint(bottom):base);
        u.mixV.value=t;u.beat.value=rotation.beat;
        u.textureOn.value=kind==='mouth'&&face===0?(a===0?1-t:0)+(b===0?t:0):key?1:0;
        if(key){u.t0.value=textures[key][a];u.t1.value=textures[key][b];}
      });
    }
    let inView=true,suspended=document.hidden,last=0,lastFrame=0,pointer:number|null=null,previousX=0;
    let previousA=-1,previousB=-1,previousBlend=-1;
    let activeRender=false;
    function release(immediate=false){
      if(pointer===null&&!rotation.manual)return;
      const id=pointer;pointer=null;
      if(id!==null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
      canvas.classList.remove('is-dragging');
      if(immediate){rotation.rotate(drag.snap());rotation.release();options.onManualRelease?.();}
      else drag.finish(performance.now());
      dirty=true;last=0;
    }
    function down(e:PointerEvent){
      if(!ready||pointer!==null||(e.pointerType==='mouse'&&e.button!==0))return;
      const time=options.onActivate?.(); if(time!=null)rotation.seek(time);
      pointer=e.pointerId;previousX=e.clientX;
      rotation.grab();drag.start();
      render();
      try{canvas.setPointerCapture(pointer);}catch{/* event delivery still works inside the canvas */}
      canvas.classList.add('is-dragging');dirty=true;last=0;
      if(e.cancelable)e.preventDefault();
    }
    function move(e:PointerEvent){
      if(e.pointerId!==pointer)return;
      // Coalesced samples retain tiny, fractional CSS-pixel movements.
      // Absolute displacement avoids rounding or accumulating event timing errors.
      const samples=typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():[];
      const x=samples.length?samples[samples.length-1].clientX:e.clientX;
      const delta=x-previousX;previousX=x;
      drag.add(delta*(Math.PI*2)/Math.min(650,Math.max(260,width*.95)));
      dirty=true;
      if(e.cancelable)e.preventDefault();
    }
    function end(e:PointerEvent){
      if(e.pointerId!==pointer)return;
      if(e.type==='pointerup')move(e);
      release(e.type!=='pointerup');
    }
    function keyboard(e:KeyboardEvent){
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();release(true);const time=options.onActivate?.();if(time!=null)rotation.seek(time);rotation.grab();rotation.rotate(e.key==='ArrowRight'?Math.PI/12:-Math.PI/12);
      rotation.release();options.onManualRelease?.();dirty=true;last=0;
    }
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
    canvas.addEventListener('keydown',keyboard);
    disposers.push(()=>{canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',end);canvas.removeEventListener('lostpointercapture',end);canvas.removeEventListener('keydown',keyboard);});
    const io=new IntersectionObserver(([e])=>{inView=e.isIntersecting;if(!inView)release(true);dirty=true;last=0;lastFrame=0;budget.clear();},{threshold:.01});
    io.observe(host);disposers.push(()=>io.disconnect());
    const hide=()=>{suspended=true;release(true);last=0;lastFrame=0;budget.clear();};
    const show=()=>{suspended=document.hidden;dirty=true;last=0;lastFrame=0;budget.clear();scheduleResize();};
    const blur=()=>release(true);
    const visibility=()=>document.hidden?hide():show();
    document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);window.addEventListener('focus',show);window.addEventListener('blur',blur);
    disposers.push(()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);window.removeEventListener('focus',show);window.removeEventListener('blur',blur);});
    const render=()=>{
      const angle=rotation.angle,a=rotation.product,b=rotation.next,t=rotation.amount;
      const cs=Math.cos(angle),sn=Math.sin(angle);
      bgUniforms.p0.value.set(bx*cs-.08*sn,bx*sn+.08*cs);
      bgUniforms.p1.value.set(dx*cs+.05*sn,dx*sn-.05*cs);
      bgUniforms.beat.value=rotation.beat;
      const changed=geometryDirty||a!==previousA||b!==previousB||t!==previousBlend;
      for(const model of [object,mirrored]){
        model.root.rotation.z=angle;
        // During manual rotation and stable segments only update transforms.
        if(changed)model.pieces.forEach(piece=>updatePiece(piece,a,b,t));
      }
      previousA=a;previousB=b;previousBlend=t;geometryDirty=false;
      r.setRenderTarget(studioTarget!);r.clear();r.render(bgScene,bgCamera);r.render(reflection,camera);
      r.setRenderTarget(null);r.clear();r.render(compositeScene,bgCamera);r.render(scene,camera);
      canvas.dataset.product=String(a);canvas.dataset.angle=String(angle);canvas.dataset.blend=String(t);
      canvas.dataset.dragging=String(rotation.manual);
    };
    function tick(now:number){
      if(dead)return;
      try{
        if(resizePending){resizePending=false;resize();}
        const visible=!suspended&&inView;
        const dt=lastFrame?Math.min(.1,Math.max(0,(now-lastFrame)/1000)):1/60;
        if(visible&&rotation.manual){
          const delta=drag.step(dt,now);
          if(delta!==0){rotation.rotate(delta);dirty=true;}
          if(pointer===null&&!drag.settling){rotation.release();options.onManualRelease?.();last=0;dirty=true;}
        }
        const running=visible&&options.enabled()&&!rotation.manual;
        if(running&&last)rotation.advance(Math.min(.15,Math.max(0,(now-last)/1000)));
        last=running?now:0;
        const draw=visible&&(running||dirty);
        if(draw){
          if(activeRender&&lastFrame&&budget.sample(now-lastFrame,now))setResolution();
          render();dirty=false;
        }else if(activeRender)budget.clear();
        activeRender=draw;lastFrame=visible?now:0;
        frame=requestAnimationFrame(tick);
      }catch(error){fail(error);}
    }
    host.append(canvas);
    resize();render();ready=true;
    options.onController?.({renderAt(seconds){rotation.seek(seconds);render();last=0;},time:()=>rotation.time,canonical:()=>rotation.armed&&!rotation.manual,manual:()=>rotation.manual});
    options.ready();
    if(!options.offline)frame=requestAnimationFrame(tick);
    return dispose;
  }catch(error){
    if(!dead){dispose();options.fail(error);}
    return dispose;
  }
}
