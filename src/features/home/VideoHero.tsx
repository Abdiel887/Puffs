import { useEffect, useRef, useState, type RefObject } from 'react';
import type { StudioHandle } from './scene/studio';
import '../../styles/hero-portrait.css';

const PORTRAIT = '(orientation: portrait)';
const MEDIA = {
  mobile: { video: '/media/hero-v14-mobile.mp4', poster: '/media/hero-v14-mobile.webp', width:1080, height:2340 },
  desktop: { video: '/media/hero-v14-desktop.mp4', poster: '/media/hero-v14-desktop.webp', width:2560, height:1440 },
} as const;

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  motionEnabled: boolean;
  onPlaybackUnavailable: () => void;
  onPlaybackStarted: () => void;
  onOpenCatalog: () => void;
  obscured: boolean;
}

export default function VideoHero({videoRef,motionEnabled,onPlaybackUnavailable,onPlaybackStarted,onOpenCatalog,obscured}:Props) {
  const studioHost=useRef<HTMLDivElement>(null);
  const mediaHost=useRef<HTMLDivElement>(null);
  const enabled=useRef(motionEnabled&&!obscured);
  enabled.current=motionEnabled&&!obscured;
  const [portrait,setPortrait]=useState(()=>matchMedia(PORTRAIT).matches);
  const media=portrait?MEDIA.mobile:MEDIA.desktop;
  const [mode,setMode]=useState<'video'|'studio'>('video');
  const [studioReady,setStudioReady]=useState(false);
  const [failed,setFailed]=useState(false);
  const syncPlayback=useRef<()=>void>(()=>{});
  const resumeTime=useRef(0);

  useEffect(()=>{
    const query=matchMedia(PORTRAIT);
    const sync=()=>setPortrait(query.matches);
    query.addEventListener('change',sync);
    return ()=>query.removeEventListener('change',sync);
  },[]);

  useEffect(()=>{
    const video=videoRef.current,host=studioHost.current,stage=mediaHost.current;
    if(!video||!host||!stage)return;
    let disposed=false,loading=false,studio:StudioHandle|undefined;
    let current:'video'|'studio'='video';
    let returning=false,attempt=0,returnTimer=0,warmTimer=0,frameId=0,resizeRaf=0;
    let mediaTime=resumeTime.current, lastProgress=performance.now(), lastTime=mediaTime;
    let nextReturn=0, lastPlay=0, autoplayDenied=false, videoFailed=false;
    const controller=new AbortController();
    setMode('video');setStudioReady(false);setFailed(false);
    video.muted=true;video.defaultMuted=true;video.playsInline=true;
    const visible=()=>!disposed&&!document.hidden;
    const show=(next:'video'|'studio')=>{current=next;setMode(next);};
    const time=()=>Number.isFinite(video.currentTime)?video.currentTime:mediaTime;
    const canPlay=()=>visible()&&enabled.current&&!autoplayDenied;
    const play=()=>{
      if(!canPlay()||videoFailed||current!=='video'||!video.paused)return;
      lastPlay=performance.now();
      video.play().catch((reason:unknown)=>{
        if(disposed||current!=='video'||!enabled.current)return;
        if(reason instanceof DOMException&&reason.name==='NotAllowedError'){
          autoplayDenied=true;onPlaybackUnavailable();
          if(studio)activate(false);
        }
      });
    };
    const cancelReturn=()=>{
      ++attempt;returning=false;clearTimeout(returnTimer);
      if(current==='studio')video.pause();
    };
    const activate=(manual:boolean)=>{
      if(!studio)return null;
      cancelReturn();
      // The current decoded frame, not the elapsed wall-clock time, anchors the handoff.
      const start=current==='video'?(video.readyState>=2?mediaTime:time()):null;
      video.pause();show('studio');
      if(start!==null&&!manual)studio.renderAt(start);
      nextReturn=performance.now()+1800;
      onPlaybackStarted();
      return start;
    };
    const warm=()=>{
      if(loading||disposed)return;
      loading=true;
      import('./scene/studio').then(({mountStudio})=>{
        if(disposed)return;
        return mountStudio(host,{
          signal:controller.signal,
          enabled:()=>visible()&&enabled.current&&current==='studio'&&!returning,
          onController:h=>{studio=h;},
          onActivate:()=>activate(true),
          onManualRelease:()=>{nextReturn=performance.now()+1600;},
          ready:()=>{
            if(disposed)return;
            setStudioReady(true);
            if(videoFailed||autoplayDenied||(enabled.current&&performance.now()-lastProgress>2500))activate(false);
          },
          fail:()=>{if(disposed)return;studio=undefined;cancelReturn();setStudioReady(false);show('video');play();},
        });
      }).catch(()=>{if(!disposed)setStudioReady(false);});
    };
    // Start with the hardware-decoded local MP4. Warm the interactive scene
    // only after the first frame, or early if buffering stalls. No 15s cutoff.
    const scheduleWarm=()=>{
      if(loading)return;
      clearTimeout(warmTimer);
      warmTimer=window.setTimeout(warm,700);
    };
    warmTimer=window.setTimeout(warm,3200);
    const fit=()=>{
      resizeRaf=0;
      const width=stage.clientWidth;
      const height=Math.min(stage.clientHeight,parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--puffs-height'))||stage.clientHeight);
      if(!width||!height)return;
      const aspect=width/height;
      const cameraScale=portrait?Math.max(1,aspect/(1080/2340)):Math.min(Math.max(.55,(height-(height<=540?100:86))/height),aspect/(16/9));
      const referenceScale=portrait?1:(1440-86)/1440;
      const scale=height*cameraScale/(media.height*referenceScale);
      const w=media.width*scale,h=media.height*scale;
      stage.style.setProperty('--media-width',w+'px');
      stage.style.setProperty('--media-height',h+'px');
      stage.style.setProperty('--media-top',((height-h)*(portrait?.5:.4675))+'px');
    };
    const scheduleFit=()=>{if(!resizeRaf)resizeRaf=requestAnimationFrame(fit);};
    const observer=new ResizeObserver(scheduleFit);observer.observe(stage);
    window.addEventListener('resize',scheduleFit);window.visualViewport?.addEventListener('resize',scheduleFit);fit();
    const decoded=(_now:number,metadata:VideoFrameCallbackMetadata)=>{
      if(disposed)return;
      mediaTime=metadata.mediaTime;lastProgress=performance.now();
      if(current==='video')resumeTime.current=mediaTime;
      frameId=video.requestVideoFrameCallback(decoded);
    };
    if(typeof video.requestVideoFrameCallback==='function')frameId=video.requestVideoFrameCallback(decoded);
    const fallbackClock=()=>{
      if(typeof video.requestVideoFrameCallback!=='function')mediaTime=time();
      if(Math.abs(time()-lastTime)>.01){lastProgress=performance.now();lastTime=time();}
    };
    const onPlaying=()=>{
      if(disposed)return;
      lastProgress=performance.now();autoplayDenied=false;
      if(current==='video'){onPlaybackStarted();scheduleWarm();}
    };
    const metadata=()=>{
      if(resumeTime.current>0&&Number.isFinite(video.duration))video.currentTime=resumeTime.current%video.duration;
      play();
    };
    const onError=()=>{videoFailed=true;setFailed(true);warm();if(studio)activate(false);else onPlaybackUnavailable();};
    const waiting=()=>{if(current==='video'&&performance.now()-lastProgress>900)warm();};
    const recover=()=>{
      if(!visible())return;
      autoplayDenied=false;lastProgress=performance.now();
      if(current==='video')play();
      else nextReturn=performance.now()+1200;
      scheduleFit();
    };
    const sync=()=>{
      if(!enabled.current||!visible()){
        cancelReturn();video.pause();return;
      }
      if(current==='video')play();
    };
    syncPlayback.current=sync;
    const tryReturn=()=>{
      if(!studio||videoFailed||current!=='studio'||returning||!enabled.current||!visible()||!studio.canonical()||studio.manual()||performance.now()<nextReturn)return;
      const t=studio.time();
      // Only hand back to an already buffered matching segment; slower
      // connections continue locally in 3D, not in low-resolution video.
      let buffered=false;
      for(let i=0;i<video.buffered.length;i++)if(video.buffered.start(i)<=t&&video.buffered.end(i)>=Math.min(18,t+.65)){buffered=true;break;}
      if(!buffered){nextReturn=performance.now()+1500;return;}
      returning=true;const token=++attempt;
      video.currentTime=t;
      const abandon=()=>{if(token===attempt){cancelReturn();nextReturn=performance.now()+2500;}};
      returnTimer=window.setTimeout(abandon,850);
      const handoff=()=>{
        if(disposed||token!==attempt||!returning||!visible()||!enabled.current)return;
        clearTimeout(returnTimer);returning=false;
        mediaTime=video.currentTime;show('video');lastProgress=performance.now();onPlaybackStarted();
      };
      video.play().then(()=>{
        if(token!==attempt)return;
        if(typeof video.requestVideoFrameCallback==='function'){
          video.requestVideoFrameCallback(()=>handoff());
        }else handoff();
      }).catch(abandon);
    };
    const watch=window.setInterval(()=>{
      if(!visible()||!enabled.current)return;
      fallbackClock();
      if(current==='studio'){tryReturn();return;}
      const now=performance.now();
      if(now-lastProgress>2100&&studio){activate(false);return;}
      if(video.paused&&now-lastPlay>1800)play();
      if(!video.paused&&!video.seeking&&now-lastProgress>4200&&now-lastPlay>3500){
        lastPlay=now;video.pause();play();
      }
    },350);
    const visibility=()=>{if(document.hidden){cancelReturn();video.pause();}else recover();};
    stage.addEventListener('pointerdown',warm,{passive:true});
    video.addEventListener('loadedmetadata',metadata);
    video.addEventListener('loadeddata',scheduleWarm);
    video.addEventListener('playing',onPlaying);
    video.addEventListener('waiting',waiting);
    video.addEventListener('stalled',waiting);
    video.addEventListener('error',onError);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pageshow',recover);window.addEventListener('focus',recover);
    if(video.readyState>=2)scheduleWarm();
    sync();
    return ()=>{
      resumeTime.current=current==='studio'&&studio?studio.time():time();
      disposed=true;cancelReturn();clearTimeout(warmTimer);clearInterval(watch);
      if(frameId)video.cancelVideoFrameCallback?.(frameId);
      observer.disconnect();cancelAnimationFrame(resizeRaf);
      window.removeEventListener('resize',scheduleFit);window.visualViewport?.removeEventListener('resize',scheduleFit);
      stage.removeEventListener('pointerdown',warm);
      video.removeEventListener('loadedmetadata',metadata);video.removeEventListener('loadeddata',scheduleWarm);video.removeEventListener('playing',onPlaying);
      video.removeEventListener('waiting',waiting);video.removeEventListener('stalled',waiting);video.removeEventListener('error',onError);
      document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pageshow',recover);window.removeEventListener('focus',recover);
      controller.abort();syncPlayback.current=()=>{};
    };
  },[media,portrait,videoRef,onPlaybackStarted,onPlaybackUnavailable]);
  useEffect(()=>{syncPlayback.current();},[motionEnabled,obscured]);

  return (
    <section id="inicio" className={`hero hero--responsive ${portrait?'hero--mobile':'hero--desktop'}`} aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div ref={mediaHost} className="hero-media" data-mode={mode} data-studio-ready={studioReady}>
        <div className="hero-preview" aria-hidden={mode==='studio'}>
          <img className="hero-poster" src={media.poster} alt="" draggable={false} fetchPriority="high"/>
          <video key={media.video} ref={videoRef} src={media.video} muted autoPlay={motionEnabled&&!obscured} loop playsInline preload="auto" poster={media.poster}
            className={failed?'video-failed':''} aria-label="Video de los dispositivos y empaques"/>
        </div>
        <div ref={studioHost} className="hero-studio"/>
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
