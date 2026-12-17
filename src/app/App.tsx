import { useCallback, useEffect, useState } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import VideoHero from '../features/home/VideoHero';

export default function App() {
  const [motionEnabled, setMotionEnabled] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMotionEnabled(!preference.matches);
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  const stopMotion = useCallback(() => setMotionEnabled(false), []);
  const toggleMotion = useCallback(() => setMotionEnabled(value => !value), []);
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <Header motionEnabled={motionEnabled} onToggleMotion={toggleMotion} />
      <main id="contenido"><VideoHero motionEnabled={motionEnabled} onPlaybackUnavailable={stopMotion} /></main>
      <Footer />
    </>
  );
}
