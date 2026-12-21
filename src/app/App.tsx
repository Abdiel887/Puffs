import { useCallback, useEffect, useRef, useState } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import VideoHero from '../features/home/VideoHero';

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [motionEnabled, setMotionEnabled] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMotionEnabled(!preference.matches);
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  const markBlocked = useCallback(() => setBlocked(true), []);
  const markPlaying = useCallback(() => setBlocked(false), []);
  const toggleMotion = () => {
    const element = videoRef.current;
    if (!element) {
      setMotionEnabled(value => !value);
      setBlocked(false);
      return;
    }
    if (!motionEnabled || blocked || element.paused) {
      setMotionEnabled(true);
      element.muted = true;
      // Invoke play in the actual user gesture, as required by some mobile browsers.
      element.play().catch(markBlocked);
    } else {
      setMotionEnabled(false);
      element.pause();
    }
  };
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <Header />
      <main id="contenido">
        <VideoHero videoRef={videoRef} motionEnabled={motionEnabled} onPlaybackUnavailable={markBlocked} onPlaybackStarted={markPlaying} />
        <section id="catalogo" className="catalog-section" aria-labelledby="catalog-title">
          <h2 id="catalog-title">Catálogo</h2>
          <p>No hay elementos disponibles.</p>
        </section>
      </main>
      <Footer motionEnabled={motionEnabled && !blocked} onToggleMotion={toggleMotion} />
    </>
  );
}
