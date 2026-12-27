import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { previewRect } from './scene/preview';
import '../../styles/hero-portrait.css';

const PORTRAIT='(orientation: portrait)';
const MEDIA={
  mobile:{video:'/media/hero-v15-mobile.mp4',poster:'/media/hero-v15-mobile.webp',width:1080,height:2340},
  desktop:{video:'/media/hero-v15-desktop.mp4',poster:'/media/hero-v15-desktop.webp',width:2560,height:1440},
} as const;
interface Props {
  videoRef:RefObject<HTMLVideoElement|null>;
  motionEnabled:boolean;
  onPlaybackUnavailable:()=>void;
  onPlaybackStarted:()=>void;
  onOpenCatalog:()=>void;
  obscured:boolean;
}

export default function VideoHero({videoRef,motionEnabled,onPlaybackUnavailable,onPlaybackStarted,onOpenCatalog,obscured}:Props) {
  const host=useRef<HTMLDivElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const enabled=useRef(motionEnabled&&!obscured);
  enabled.current=motionEnabled&&!obscured;
  const [status,setStatus]=useState<'loading'|'ready'|'fallback'>('loading');
  const [portrait,setPortrait]=useState(()=>matchMedia(PORTRAIT).matches);
  const [videoFailed,setVideoFailed]=useState(false);
  const media=portrait?MEDIA.mobile:MEDIA.desktop;

  useEffect(()=>{
    const query=matchMedia(PORTRAIT);
    const sync=()=>setPortrait(query.matches);
    query.addEventListener('change',sync);
    return ()=>query.removeEventListener('change',sync);
  },[]);

  // The first frame is laid out before paint, then receives the same viewport
  // measurements as the 3D scene. No stretched poster or double media layer.
  useLayoutEffect(()=>{
    const element=stage.current;if(!element)return;
    let raf=0;
    const fit=()=>{
      raf=0;
      const w=element.clientWidth;
      const h=Math.min(element.clientHeight,parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--puffs-height'))||element.clientHeight);
      if(w<=0||h<=0)return;
      const rect=previewRect(w,h,portrait);
      element.style.setProperty('--media-width',rect.width+'px');
      element.style.setProperty('--media-height',rect.height+'px');
      element.style.setProperty('--media-top',rect.top+'px');
    };
    const schedule=()=>{if(!raf)raf=requestAnimationFrame(fit);};
    const ro=new ResizeObserver(schedule);ro.observe(element);
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);fit();
    return ()=>{cancelAnimationFrame(raf);ro.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);};
  },[portrait]);

  // The V13 architecture is intentional: direct, continuous 3D from the start.
  // MP4 is a fallback only if WebGL cannot initialize or its context is lost.
  // Never load/decode the video alongside the scene or change mode on touches.
  useEffect(()=>{
    const element=host.current;if(!element)return;
    const controller=new AbortController();
    let disposed=false;
    const fail=(reason:unknown)=>{
      if(disposed||controller.signal.aborted)return;
      console.warn('Puffs: visor no disponible; utilizando reproducción de respaldo.',reason);
      controller.abort();setStatus('fallback');
    };
    import('./scene/studio').then(({mountStudio})=>{
      if(disposed||controller.signal.aborted)return;
      return mountStudio(element,{
        signal:controller.signal,
        enabled:()=>enabled.current,
        ready:()=>{if(!disposed&&!controller.signal.aborted){setStatus('ready');onPlaybackStarted();}},
        fail,
      });
    }).catch(fail);
    return ()=>{disposed=true;controller.abort();};
  },[onPlaybackStarted]);

  // Keep fallback playback separate, muted and inline. Re-arm on returning to
  // Safari/WhatsApp; neither network delays nor inactivity lower the resolution.
  useEffect(()=>{
    if(status!=='fallback')return;
    const video=videoRef.current;if(!video)return;
    setVideoFailed(false);
    let disposed=false,pending=false,denied=false,lastTime=0,lastAdvance=performance.now(),lastTry=0;
    const playbackAllowed=()=>!disposed&&enabled.current&&!document.hidden;
    const play=()=>{
      if(!playbackAllowed()||pending||denied||!video.paused)return;
      pending=true;lastTry=performance.now();video.muted=true;
      video.play().then(()=>{if(!disposed&&playbackAllowed())onPlaybackStarted();}).catch((reason:unknown)=>{
        if(!disposed&&playbackAllowed()&&reason instanceof DOMException&&reason.name==='NotAllowedError'){
          denied=true;onPlaybackUnavailable();
        }
      }).finally(()=>{pending=false;});
    };
    const recover=()=>{
      if(disposed)return;
      if(!playbackAllowed()){video.pause();return;}
      denied=false;lastTime=video.currentTime;lastAdvance=performance.now();play();
    };
    const playing=()=>{lastAdvance=performance.now();denied=false;onPlaybackStarted();};
    const error=()=>{setVideoFailed(true);onPlaybackUnavailable();};
    const tick=window.setInterval(()=>{
      if(!playbackAllowed())return;
      if(Math.abs(video.currentTime-lastTime)>.01){lastTime=video.currentTime;lastAdvance=performance.now();}
      else if(video.paused&&performance.now()-lastTry>1500)play();
      else if(!video.seeking&&video.readyState>=2&&performance.now()-lastAdvance>3500&&!pending&&!denied){video.pause();recover();}
    },1000);
    video.addEventListener('loadeddata',play);video.addEventListener('canplay',play);
    video.addEventListener('playing',playing);video.addEventListener('error',error);
    document.addEventListener('visibilitychange',recover);
    window.addEventListener('pageshow',recover);window.addEventListener('focus',recover);
    recover();
    return ()=>{
      disposed=true;clearInterval(tick);
      video.removeEventListener('loadeddata',play);video.removeEventListener('canplay',play);
      video.removeEventListener('playing',playing);video.removeEventListener('error',error);
      document.removeEventListener('visibilitychange',recover);
      window.removeEventListener('pageshow',recover);window.removeEventListener('focus',recover);video.pause();
    };
  },[status,media.video,motionEnabled,obscured,videoRef,onPlaybackStarted,onPlaybackUnavailable]);

  return (
    <section id="inicio" className={`hero hero--responsive ${portrait?'hero--mobile':'hero--desktop'}`} aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div ref={stage} className="hero-media" data-mode={status}>
        {status!=='ready'&&<div className="hero-preview">
          {status==='fallback'&&!videoFailed
            ? <video key={media.video} ref={videoRef} src={media.video} poster={media.poster} width={media.width} height={media.height} autoPlay={motionEnabled&&!obscured} muted playsInline loop preload="auto" aria-label="Video de respaldo de los dispositivos y empaques"/>
            : <img src={media.poster} width={media.width} height={media.height} alt="Dispositivo y empaque" draggable={false} fetchPriority="high"/>}
        </div>}
        <div ref={host} className="hero-studio" hidden={status==='fallback'}/>
      </div>
      <div className="hero-shade" aria-hidden="true"/>
      <div className="hero-action">
        <button className="hero-action-link" type="button" aria-haspopup="dialog" aria-controls="mobile-nav" onClick={onOpenCatalog}>
          <svg className="hero-action-shape" viewBox="0 0 214 45" preserveAspectRatio="none" aria-hidden="true">
            <path d="M14 1.5H164Q177 1.5 187 10L192 14Q198 15 208 15Q212.5 15 212.5 19V26Q212.5 30 208 30H198Q193 30 187 35Q177 43.5 164 43.5H14Q1.5 43.5 1.5 31V14Q1.5 1.5 14 1.5Z"/>
            <path className="hero-action-joint" d="M187 10L187 35"/>
          </svg>
          <span>Ver catálogo</span>
        </button>
      </div>
    </section>
  );
}
