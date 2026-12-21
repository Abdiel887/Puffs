import { useEffect, useState, type RefObject } from 'react';
import '../../styles/hero-utilities.css';
import '../../styles/hero-portrait.css';

const PORTRAIT = '(orientation: portrait)';
const MEDIA = {
  mobile: { video: '/media/hero-v6-mobile.mp4', poster: '/media/hero-v6-mobile.webp' },
  desktop: { video: '/media/hero-v6-desktop.mp4', poster: '/media/hero-v6-desktop.webp' },
} as const;

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  motionEnabled: boolean;
  onPlaybackUnavailable: () => void;
  onPlaybackStarted: () => void;
}

export default function VideoHero({ videoRef, motionEnabled, onPlaybackUnavailable, onPlaybackStarted }: Props) {
  const [portrait, setPortrait] = useState(() => window.matchMedia(PORTRAIT).matches);
  const media = portrait ? MEDIA.mobile : MEDIA.desktop;
  const [ready, setReady] = useState(false);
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
    const timer = window.setTimeout(() => setReady(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || failed) return;
    if (!motionEnabled) {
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
          setReady(true);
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
  }, [videoRef, media.video, motionEnabled, failed, onPlaybackUnavailable, onPlaybackStarted]);

  return (
    <section id="inicio" className={`hero hero--responsive ${portrait ? 'hero--mobile' : 'hero--desktop'}`} aria-label="Inicio">
      <h1 className="sr-only">Puffs</h1>
      <div className="hero-media">
        {failed ? <img src={media.poster} alt="Dispositivo y empaque" /> : (
          <video key={media.video} ref={videoRef} src={media.video} muted autoPlay={motionEnabled} loop playsInline preload="auto" poster={media.poster}
            onTimeUpdate={event => { if (event.currentTarget.currentTime >= 5) setReady(true); }}
            onError={() => { setFailedSource(media.video); onPlaybackUnavailable(); setReady(true); }}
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
