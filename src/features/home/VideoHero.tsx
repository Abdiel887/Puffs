import { useEffect, useRef, useState } from 'react';
const POSTER = '/media/hero-poster.webp';
const VIDEO = '/media/hero-loop.mp4';

interface Props {
  motionEnabled: boolean;
  onPlaybackUnavailable: () => void;
}

export default function VideoHero({ motionEnabled, onPlaybackUnavailable }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const elapsed = useRef(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const element = video.current;
    if (!element || failed) return;
    let active = true;
    if (motionEnabled) {
      element.muted = true;
      element.play().catch(() => { if (active) onPlaybackUnavailable(); });
    } else element.pause();
    return () => { active = false; };
  }, [motionEnabled, failed, onPlaybackUnavailable]);

  useEffect(() => {
    if (!playing || ready || !motionEnabled || failed) return;
    const started = performance.now();
    const timer = window.setTimeout(() => setReady(true), Math.max(0, 5000 - elapsed.current));
    return () => {
      window.clearTimeout(timer);
      elapsed.current += performance.now() - started;
    };
  }, [playing, ready, motionEnabled, failed]);

  const showAction = ready || failed || !motionEnabled;
  return (
    <section id="inicio" className="hero" aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div className="hero-media">
        {failed ? <img src={POSTER} alt="Dispositivo y empaque" /> : (
          <video ref={video} muted autoPlay={motionEnabled} loop playsInline preload="auto" poster={POSTER}
            onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
            onWaiting={() => setPlaying(false)} onStalled={() => setPlaying(false)}
            onError={() => { setFailed(true); setPlaying(false); onPlaybackUnavailable(); }}
            aria-label="Video del dispositivo y empaque">
            <source src={VIDEO} type="video/mp4" />
          </video>
        )}
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="hero-action">
        {showAction && <a className="hero-action-link" href="#informacion">Ver información</a>}
      </div>
    </section>
  );
}
