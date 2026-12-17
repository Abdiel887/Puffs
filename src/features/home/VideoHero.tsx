import { useEffect, useState, type RefObject } from 'react';

const POSTER = '/media/hero-poster.webp';
const VIDEO = '/media/hero-mobile-compatible.mp4';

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
    const timer = window.setTimeout(() => setReady(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || failed) return;
    if (!motionEnabled) {
      element.pause();
      return;
    }
    let active = true;
    let pending = false;
    element.muted = true;
    element.defaultMuted = true;
    const resume = () => {
      if (!active || pending || document.hidden || !element.paused) return;
      pending = true;
      element.play().catch(() => {
        if (active) onPlaybackUnavailable();
      }).finally(() => { pending = false; });
    };
    resume();
    element.addEventListener('canplay', resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      active = false;
      element.removeEventListener('canplay', resume);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', resume);
    };
  }, [videoRef, motionEnabled, failed, onPlaybackUnavailable]);

  return (
    <section id="inicio" className="hero" aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div className="hero-media">
        {failed ? <img src={POSTER} alt="Dispositivo y empaque" /> : (
          <video ref={videoRef} muted autoPlay={motionEnabled} loop playsInline preload="auto" poster={POSTER}
            onPlaying={onPlaybackStarted}
            onError={() => { setFailed(true); onPlaybackUnavailable(); }}
            aria-label="Video del dispositivo y empaque">
            <source src={VIDEO} type="video/mp4" />
          </video>
        )}
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="hero-action">
        {(ready || failed || !motionEnabled) && <a className="hero-action-link" href="#catalogo">Ver catálogo</a>}
      </div>
    </section>
  );
}
