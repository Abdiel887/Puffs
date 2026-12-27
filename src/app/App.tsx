import { useCallback, useEffect, useRef, useState } from 'react';
import Header, { type Panel } from '../components/layout/Header';
import VideoHero from '../features/home/VideoHero';

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [motionEnabled, setMotionEnabled] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMotionEnabled(!preference.matches);
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);

  // iOS Safari and in-app browsers may expose a visual viewport shorter
  // than the layout viewport while the browser chrome moves. Measure that
  // visible rectangle, not the screen's physical pixels or a fixed 100vh.
  useEffect(() => {
    let request = 0;
    const vv = window.visualViewport;
    const sync = () => {
      request = 0;
      if (vv && Math.abs(vv.scale - 1) > .02) return; // do not fight accessibility zoom
      const height = vv?.height ?? window.innerHeight;
      if (height > 0) document.documentElement.style.setProperty('--puffs-height', `${Math.round(height)}px`);
    };
    const schedule = () => { if (!request) request = requestAnimationFrame(sync); };
    sync();
    vv?.addEventListener('resize', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('pageshow', schedule);
    return () => {
      cancelAnimationFrame(request);
      vv?.removeEventListener('resize', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      window.removeEventListener('pageshow', schedule);
      document.documentElement.style.removeProperty('--puffs-height');
    };
  }, []);

  // Old bookmarks to the removed catalog section still open the catalog
  // panel. There is no second screen or empty document area to scroll into.
  useEffect(() => {
    const sync = () => {
      if (location.hash === '#catalogo') {
        history.replaceState(history.state, '', location.pathname + location.search + '#inicio');
        setPanel('catalog');
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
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
    if (!motionEnabled || blocked) {
      setMotionEnabled(true);
      element.muted = true;
      if(element.closest('[data-mode]')?.getAttribute('data-mode')!=='studio') element.play().catch(markBlocked);
      else setBlocked(false);
    } else {
      setMotionEnabled(false);
      element.pause();
    }
  };
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <Header panel={panel} setPanel={setPanel} motionEnabled={motionEnabled && !blocked} onToggleMotion={toggleMotion} />
      <main id="contenido">
        <VideoHero videoRef={videoRef} motionEnabled={motionEnabled} onPlaybackUnavailable={markBlocked} onPlaybackStarted={markPlaying}
          onOpenCatalog={() => setPanel('catalog')} obscured={panel !== null} />
      </main>
    </>
  );
}
