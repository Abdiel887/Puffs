import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/ui/Icon';
const POSTER = '/media/hero-poster.webp';
const VIDEO = '/media/hero.mp4';

export default function VideoHero() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      if (preference.matches) element.pause();
      else element.play().catch(() => setPlaying(false));
    };
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  async function toggle() {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      try { await element.play(); } catch { setPlaying(false); }
    } else element.pause();
  }
  return (
    <section id="inicio" className="hero" aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div className="hero-media">
        {failed ? <img src={POSTER} alt="Dispositivo y empaque" /> :
          <video ref={video} muted loop playsInline preload="metadata" poster={POSTER}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
            onError={() => { setFailed(true); setPlaying(false); }} aria-label="Video del dispositivo y empaque">
            <source src={VIDEO} type="video/mp4" />
          </video>}
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="hero-controls">
        {!failed && <button type="button" className="icon-button" onClick={toggle} aria-label={playing ? 'Pausar video' : 'Reproducir video'}><Icon name={playing ? 'pause' : 'play'} /></button>}
        <a className="icon-button" href="#informacion" aria-label="Ver información"><Icon name="down" /></a>
      </div>
    </section>
  );
}
