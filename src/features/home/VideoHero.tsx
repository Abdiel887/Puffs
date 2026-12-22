import { useEffect, useRef, useState, type RefObject } from 'react';
import '../../styles/hero-portrait.css';

const PORTRAIT = '(orientation: portrait)';
const LITE_VIDEO = '/media/hero-v12-mobile-lite.mp4';
const MEDIA = {
  mobile: { video: '/media/hero-v10-mobile.mp4', poster: '/media/hero-v10-mobile.webp' },
  desktop: { video: '/media/hero-v9-desktop.mp4', poster: '/media/hero-v9-desktop.webp' },
} as const;

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  motionEnabled: boolean;
  onPlaybackUnavailable: () => void;
  onPlaybackStarted: () => void;
  onOpenCatalog: () => void;
  obscured: boolean;
}

export default function VideoHero({ videoRef, motionEnabled, onPlaybackUnavailable, onPlaybackStarted, onOpenCatalog, obscured }: Props) {
  const studioHost = useRef<HTMLDivElement>(null);
  const enabledRef = useRef(motionEnabled);
  enabledRef.current = motionEnabled && !obscured;
  const [sceneStatus, setSceneStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  useEffect(() => {
    const host = studioHost.current;
    if (!host) return;
    const controller = new AbortController();
    let timeout: number | undefined;
    const fallback = (reason: unknown) => {
      if (controller.signal.aborted) return;
      console.warn('Puffs: visor 3D no disponible; usando video local.', reason);
      window.clearTimeout(timeout);
      controller.abort();
      setSceneStatus('fallback');
    };
    // A slow or incompatible device always has a usable local fallback.
    timeout = window.setTimeout(() => fallback('Tiempo de carga agotado'), 15000);
    import('./scene/studio').then(({ mountStudio }) => {
      if (controller.signal.aborted) return;
      return mountStudio(host, {
        enabled: () => enabledRef.current,
        signal: controller.signal,
        ready: () => {
          if (controller.signal.aborted) return;
          window.clearTimeout(timeout);
          setSceneStatus('ready');
          onPlaybackStarted();
        },
        fail: fallback,
      });
    }).catch(fallback);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [onPlaybackStarted]);

  const [portrait, setPortrait] = useState(() => window.matchMedia(PORTRAIT).matches);
  const [mobileLite, setMobileLite] = useState(() => (navigator as Navigator & {connection?: {saveData?:boolean}}).connection?.saveData === true);
  const resumeTime = useRef<number|null>(null);
  const media = portrait ? { ...MEDIA.mobile, video:mobileLite?LITE_VIDEO:MEDIA.mobile.video } : MEDIA.desktop;
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = failedSource === media.video;

  useEffect(() => {
    const query = window.matchMedia(PORTRAIT);
    const sync = () => setPortrait(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (sceneStatus !== 'fallback' || !element || failed) return;
    if (!motionEnabled || obscured) {
      element.pause();
      return;
    }

    // Autoplay policies require a silent, inline video on mobile.
    element.muted = true;
    element.defaultMuted = true;
    element.playsInline = true;

    let disposed = false;
    let inView = true;
    let generation = 0;
    let pending = false;
    let autoplayDenied = false;
    let pendingTimeout: number | undefined;
    let retries: number[] = [];
    let lastKick = 0;
    let lastTime = -1;
    let lastProgressAt = performance.now();
    let prevFrames = 0, prevDropped = 0, badSamples = 0;
    const sampleVideoQuality = () => {
      if(!portrait||mobileLite||element.paused||element.seeking)return false;
      const quality=element.getVideoPlaybackQuality?.();
      const webkit=element as HTMLVideoElement & {webkitDecodedFrameCount?:number;webkitDroppedFrameCount?:number};
      const total=quality?.totalVideoFrames??webkit.webkitDecodedFrameCount??0;
      const dropped=quality?.droppedVideoFrames??webkit.webkitDroppedFrameCount??0;
      const frames=total-prevFrames,lost=dropped-prevDropped;
      if(frames<40)return false;
      prevFrames=total;prevDropped=dropped;
      badSamples=lost/frames>.18?badSamples+1:0;
      if(badSamples<2)return false;
      resumeTime.current=element.currentTime;
      setMobileLite(true);
      return true;
    };

    const visible = () => !disposed && !document.hidden && inView;
    const cancel = () => {
      generation++;
      pending = false;
      window.clearTimeout(pendingTimeout);
      retries.forEach(timer => window.clearTimeout(timer));
      retries = [];
    };

    const play = () => {
      if (!visible() || pending || autoplayDenied) return;
      element.muted = true;
      const attempt = ++generation;
      pending = true;
      lastKick = performance.now();
      // A play() promise can stay pending when the browser suspends media.
      pendingTimeout = window.setTimeout(() => {
        if (attempt === generation) pending = false;
      }, 1400);
      const done = () => {
        if (attempt !== generation) return;
        window.clearTimeout(pendingTimeout);
        pending = false;
      };
      element.play().then(() => {
        done();
        if (visible() && !element.paused) onPlaybackStarted();
      }).catch((error: unknown) => {
        done();
        if (attempt !== generation || !visible()) return;
        // Aborted promises during navigation are expected and retried.
        if (error instanceof DOMException && error.name === 'NotAllowedError') autoplayDenied = true;
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          onPlaybackUnavailable();
        }
      });
    };

    // Re-arm playback each time the browser returns to this document,
    // including bfcache restoration and mobile app switching.
    const recover = () => {
      cancel();
      if (!visible()) return;
      autoplayDenied = false;
      lastTime = element.currentTime;
      lastProgressAt = performance.now();
      play();
      for (const delay of [250, 800, 1900]) {
        retries.push(window.setTimeout(() => {
          if (visible() && (element.paused || element.readyState < 2)) play();
        }, delay));
      }
    };

    const onPause = () => {
      if (!visible()) return;
      onPlaybackUnavailable();
      // Allow the previous play promise to settle before trying again.
      if (performance.now() - lastKick > 300) recover();
    };
    const onPlaying = () => {
      if (visible()) { autoplayDenied = false; onPlaybackStarted(); }
    };
    const onCanPlay = () => {
      if (visible() && element.paused) play();
    };
    const onHidden = () => {
      if (document.hidden) cancel();
      else recover();
    };
    const onPageHide = () => cancel();

    const observer = typeof IntersectionObserver === 'undefined' ? undefined :
      new IntersectionObserver(([entry]) => {
        if (!entry) return;
        const wasVisible = inView;
        inView = entry.isIntersecting;
        if (inView && !wasVisible) recover();
        else if (!inView) cancel();
      }, { threshold: 0.05 });
    observer?.observe(element);

    // Safari may report paused=false while its decoding pipeline is stalled
    // after an app switch. Only restart if time has actually stopped moving.
    const watch = window.setInterval(() => {
      if (!visible()) return;
      const now = performance.now();
      if (sampleVideoQuality()) return;
      if (element.paused) {
        if (!pending && now - lastKick > 2200) play();
        return;
      }
      if (Math.abs(element.currentTime - lastTime) > 0.01) {
        lastTime = element.currentTime;
        lastProgressAt = now;
        return;
      }
      if (!pending && !element.seeking && element.readyState >= 2 &&
          now - lastProgressAt > 3000 && now - lastKick > 3000) {
        lastProgressAt = now;
        element.pause();
        recover();
      }
    }, 1000);

    element.addEventListener('pause', onPause);
    element.addEventListener('playing', onPlaying);
    element.addEventListener('canplay', onCanPlay);
    element.addEventListener('loadeddata', onCanPlay);
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pageshow', recover);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('focus', recover);
    document.addEventListener('resume', recover);
    recover();

    return () => {
      disposed = true;
      cancel();
      window.clearInterval(watch);
      observer?.disconnect();
      element.removeEventListener('pause', onPause);
      element.removeEventListener('playing', onPlaying);
      element.removeEventListener('canplay', onCanPlay);
      element.removeEventListener('loadeddata', onCanPlay);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pageshow', recover);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('focus', recover);
      document.removeEventListener('resume', recover);
    };
  }, [sceneStatus, videoRef, media.video, portrait, mobileLite, motionEnabled, obscured, failed, onPlaybackUnavailable, onPlaybackStarted]);

  return (
    <section id="inicio" className={`hero hero--responsive ${portrait ? 'hero--mobile' : 'hero--desktop'}`} aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div className="hero-media" data-mode={sceneStatus}>
        <div className="hero-preview" aria-hidden={sceneStatus==='ready'}>
        {sceneStatus === 'fallback' && !failed ? (
          <video key={media.video} ref={videoRef} src={media.video} muted autoPlay={motionEnabled} loop playsInline preload="auto" poster={media.poster}
            onLoadedMetadata={event=>{
              const video=event.currentTarget;
              if(media.video===LITE_VIDEO&&resumeTime.current!==null&&Number.isFinite(video.duration)){
                video.currentTime=resumeTime.current%video.duration;resumeTime.current=null;
              }
            }}
            onError={() => {
              if(portrait&&!mobileLite){setMobileLite(true);return;}
              setFailedSource(media.video);onPlaybackUnavailable();
            }}
            aria-label="Video de los dispositivos y empaques" />
        ) : <img src={media.poster} alt="Dispositivo y empaque" draggable={false} />}
        </div>
        <div ref={studioHost} className="hero-studio" hidden={sceneStatus === 'fallback'} />
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="hero-action">
        <button className="hero-action-link" type="button" aria-haspopup="dialog" aria-controls="mobile-nav" onClick={onOpenCatalog}>
          <span>Ver catálogo</span>
        </button>
      </div>
    </section>
  );
}
