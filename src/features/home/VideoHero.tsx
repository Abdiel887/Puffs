import { useEffect, useState, type RefObject } from 'react';
import '../../styles/hero-utilities.css';
import '../../styles/hero-portrait.css';

const POSTER = '/media/hero-3d-poster.webp';
const VIDEO = '/media/hero-3d-vertical.mp4';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  motionEnabled: boolean;
  onPlaybackUnavailable: () => void;
  onPlaybackStarted: () => void;
}

export default function VideoHero({ videoRef, motionEnabled, onPlaybackUnavailable, onPlaybackStarted }: Props) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // Fallback: navigation remains available if autoplay is restricted or loading is slow.
    const timer = window.setTimeout(() => setReady(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || failed) return;
    if (!motionEnabled) { element.pause(); return; }
    let active = true;
    let pending = false;
    element.muted = true;
    element.defaultMuted = true;
    element.playsInline = true;
    const resume = () => {
      if (!active || pending || document.hidden || !element.paused) return;
      pending = true;
      element.play().catch(() => { if (active) onPlaybackUnavailable(); })
        .finally(() => { pending = false; });
    };
    const onPause = () => { if (!document.hidden && active) onPlaybackUnavailable(); };
    resume();
    element.addEventListener('canplay', resume);
    element.addEventListener('pause', onPause);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      active = false;
      element.removeEventListener('canplay', resume);
      element.removeEventListener('pause', onPause);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', resume);
    };
  }, [videoRef, motionEnabled, failed, onPlaybackUnavailable]);

  return (
    <section id="inicio" className="hero hero--portrait" aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div className="hero-media">
        {failed ? <img src={POSTER} alt="Dispositivo y empaque" /> : (
          <video ref={videoRef} src={VIDEO} muted autoPlay={motionEnabled} loop playsInline preload="auto" poster={POSTER}
            onPlaying={onPlaybackStarted}
            onTimeUpdate={event => { if (event.currentTarget.currentTime >= 5) setReady(true); }}
            onError={() => { setFailed(true); onPlaybackUnavailable(); }}
            aria-label="Video de los dispositivos y empaques" />
        )}
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="hero-action">
        {(ready || failed || !motionEnabled) && (
          <a className="hero-action-link inline-flex items-center justify-center gap-3 rounded-full bg-white text-neutral-950 font-semibold px-7 py-3 min-h-12" href="#catalogo">
            <span>Ver catálogo</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </a>
        )}
      </div>
    </section>
  );
}
