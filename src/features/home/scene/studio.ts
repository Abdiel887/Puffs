import * as THREE from 'three';
import { studioVertex, studioFragment, productVertex, productFragment } from './shaders';
import { Rotation } from './rotation';

type Kind = 'box' | 'body' | 'mouth';
type TextureKey = 'box' | 'back' | 'side0' | 'side1' | 'body' | 'body-side' | 'mouth';
type Textures = Record<TextureKey, THREE.Texture[]>;
type RGB = [number, number, number];
type Piece = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial[]>; kind: Kind };
type StudioOptions = { enabled: () => boolean; ready: () => void; fail: (reason: unknown) => void; signal: AbortSignal };
const color: RGB[] = [[.055,.38,.20],[.40,.67,.83],[.96,.41,.53]];
const top: RGB[] = [[.042,.048,.055],[.58,.78,.85],[.96,.49,.59]];
const mouth: RGB[] = [[.021,.024,.029],[.58,.78,.85],[.96,.49,.59]];
const bottom: RGB[] = [[.025,.03,.035],[.20,.38,.58],[.06,.48,.61]];
const keys: Record<Kind, (TextureKey | null)[]> = {
  box: ['box','back','side0','side1',null,null],
  body: ['body','body-side','body-side','body-side',null,null],
  mouth: ['mouth',null,null,null,null,null],
};
const path = '/media/hero-3d/';

function cuboidGeometry() {
  const vertices:number[] = [], normals:number[] = [], uvs:number[] = [];
  const grid = [-1,-.98,-.95,-.91,-.86,-.80,-.70,-.55,-.30,0,.30,.55,.70,.80,.86,.91,.95,.98,1];
  const faces = [[1,-1,0,2],[1,1,0,2],[0,-1,1,2],[0,1,1,2],[2,-1,0,1],[2,1,0,1]];
  const g = new THREE.BufferGeometry();
  faces.forEach(([axis,sign,uax,vax],face) => {
    const start = vertices.length/3;
    const vertex = (u:number,v:number) => {
      const pos = [0,0,0], n = [0,0,0];
      pos[axis] = sign; pos[uax] = u; pos[vax] = v; n[axis] = sign;
      let uu = (u+1)/2;
      if ((axis===1 && sign===1)||(axis===0 && sign===-1)) uu=1-uu;
      vertices.push(...pos); normals.push(...n); uvs.push(uu,(v+1)/2);
    };
    for(let i=0;i<grid.length-1;i++) for(let j=0;j<grid.length-1;j++) {
      const [a,b]=[grid[i],grid[i+1]], [c,d]=[grid[j],grid[j+1]];
      vertex(a,c);vertex(b,c);vertex(b,d);vertex(a,c);vertex(b,d);vertex(a,d);
    }
    g.addGroup(start, vertices.length/3-start, face);
  });
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  return g;
}

export async function mountStudio(host: HTMLElement, options: StudioOptions) {
  const loader = new THREE.TextureLoader();
  const ownedTextures = new Set<THREE.Texture>();
  const materials: THREE.RawShaderMaterial[] = [];
  const rotation = new Rotation();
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
    geom?.dispose();bgGeom?.dispose();
    renderer?.dispose();renderer?.forceContextLoss();renderer?.domElement.remove();
  };
  options.signal.addEventListener('abort',dispose,{once:true});
  disposers.push(()=>options.signal.removeEventListener('abort',dispose));
  if(options.signal.aborted){dispose();return dispose;}
  try {
    // Use local resources only. A failed or unavailable WebGL context
    // switches to the original responsive MP4/poster implementation.
    renderer = new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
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
    const maxAniso=Math.min(8,r.capabilities.getMaxAnisotropy());
    const fetchTexture=async (file:string)=>{
      const tex=await loader.loadAsync(path+file+'.png');
      if(dead){tex.dispose();throw new Error('Carga cancelada');}
      tex.colorSpace=THREE.NoColorSpace;
      tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
      tex.anisotropy=maxAniso;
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
    const bgCamera=new THREE.Camera();
    geom=cuboidGeometry();
    bgGeom=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
    const bgUniforms={
      invVP:{value:new THREE.Matrix4()},eye:{value:eye},
      p0:{value:new THREE.Vector2()},p1:{value:new THREE.Vector2()},
      p2:{value:new THREE.Vector2(100,100)},p3:{value:new THREE.Vector2(100,100)},beat:{value:0}
    };
    const bgMaterial=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:studioVertex,fragmentShader:studioFragment,uniforms:bgUniforms,depthTest:false,depthWrite:false});
    materials.push(bgMaterial);
    const bg=new THREE.Mesh(bgGeom,bgMaterial);bg.frustumCulled=false;bgScene.add(bg);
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
    let dirty=true;
    function resize(){
      width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
      portrait=window.matchMedia('(orientation: portrait)').matches;
      const aspect=width/height;
      // Full-bleed camera, not CSS scaling. Preserve the old product scale:
      // mobile matches native V10 portrait cover; desktop reserves the same
      // visual clearance as V10 while the studio itself fills the viewport.
      const scale=portrait ? Math.max(1,aspect/(1080/2340)) :
        Math.min(Math.max(.55,(height-(height<=540?100:86))/height),aspect/(16/9));
      const base=portrait?47:20;
      camera.aspect=aspect;
      camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(base/2))/scale));
      camera.position.set(0,portrait?-8.5:-11,portrait?2.4:2.62);
      camera.lookAt(0,0,portrait?1.22:1.25);
      camera.updateProjectionMatrix();
      if(!portrait){
        // Shift the composition slightly up into the space above the CTA.
        camera.projectionMatrix.elements[9]=-.065;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
      camera.updateMatrixWorld(true);
      bgUniforms.invVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).invert();
      bx=portrait?.69:.89;dx=portrait?-.77:-.96;
      const dpr=Math.max(.5,Math.min(window.devicePixelRatio||1,2.5,Math.sqrt(3500000/(width*height))));
      r.setPixelRatio(dpr);
      r.setSize(width,height,false);
      dirty=true;
    }
    const ro=new ResizeObserver(resize);ro.observe(host);
    disposers.push(()=>ro.disconnect());
    window.addEventListener('resize',resize);
    disposers.push(()=>window.removeEventListener('resize',resize));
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
    let inView=true,suspended=document.hidden, last=0, pointer:number|null=null, previousX=0;
    function release(){
      if(pointer===null)return;
      const id=pointer;pointer=null;
      rotation.release();if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
      canvas.classList.remove('is-dragging');dirty=true;last=0;
    }
    function down(e:PointerEvent){
      if(!ready||pointer!==null||(e.pointerType==='mouse'&&e.button!==0))return;
      pointer=e.pointerId;previousX=e.clientX;
      rotation.grab();canvas.setPointerCapture(pointer);
      canvas.classList.add('is-dragging');dirty=true;
      if(e.pointerType==='mouse')e.preventDefault();
    }
    function move(e:PointerEvent){
      if(e.pointerId!==pointer)return;
      const delta=e.clientX-previousX;previousX=e.clientX;
      rotation.rotate(delta*(Math.PI*2)/Math.min(650,Math.max(260,width*.95)));dirty=true;
    }
    function end(e:PointerEvent){if(e.pointerId===pointer)release();}
    function keyboard(e:KeyboardEvent){
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();rotation.grab();rotation.rotate(e.key==='ArrowRight'?Math.PI/12:-Math.PI/12);
      rotation.release();dirty=true;last=0;
    }
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
    canvas.addEventListener('keydown',keyboard);
    disposers.push(()=>{canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',end);canvas.removeEventListener('lostpointercapture',end);canvas.removeEventListener('keydown',keyboard);});
    const io=new IntersectionObserver(([e])=>{inView=e.isIntersecting;if(!inView)release();dirty=true;last=0;},{threshold:.01});
    io.observe(host);disposers.push(()=>io.disconnect());
    const hide=()=>{suspended=true;release();last=0;};
    const show=()=>{suspended=document.hidden;dirty=true;last=0;};
    const visibility=()=>document.hidden?hide():show();
    document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);window.addEventListener('focus',show);window.addEventListener('blur',release);
    disposers.push(()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);window.removeEventListener('focus',show);window.removeEventListener('blur',release);});
    const render=()=>{
      const angle=rotation.angle,a=rotation.product,b=rotation.next,t=rotation.amount;
      const cs=Math.cos(angle),sn=Math.sin(angle);
      bgUniforms.p0.value.set(bx*cs-.08*sn,bx*sn+.08*cs);
      bgUniforms.p1.value.set(dx*cs+.05*sn,dx*sn-.05*cs);
      bgUniforms.beat.value=rotation.beat;
      for(const model of [object,mirrored]){
        model.root.rotation.z=angle;
        model.pieces.forEach(piece=>updatePiece(piece,a,b,t));
      }
      r.clear();r.render(bgScene,bgCamera);r.render(reflection,camera);r.clearDepth();r.render(scene,camera);
      canvas.dataset.product=String(a);canvas.dataset.angle=String(angle);canvas.dataset.blend=String(t);
      canvas.dataset.dragging=String(rotation.manual);
    };
    function tick(now:number){
      if(dead)return;
      try{
        const running=!suspended&&inView&&options.enabled()&&pointer===null;
        if(running && last)rotation.advance(Math.min(.1,Math.max(0,(now-last)/1000)));
        last=running?now:0;
        if(!suspended&&inView&&(running||dirty)){render();dirty=false;}
        frame=requestAnimationFrame(tick);
      }catch(error){fail(error);}
    }
    host.append(canvas);
    resize();render();ready=true;options.ready();
    frame=requestAnimationFrame(tick);
    return dispose;
  }catch(error){
    if(!dead){dispose();options.fail(error);}
    return dispose;
  }
}
