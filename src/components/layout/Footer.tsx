interface Props { motionEnabled: boolean; onToggleMotion: () => void; }

export default function Footer({ motionEnabled, onToggleMotion }: Props) {
  return (
    <footer className="footer" id="informacion">
      <div className="footer-inner">
        <a href="#inicio" className="wordmark" aria-label="Puffs, inicio"><span className="wordmark-art" aria-hidden="true" /><span className="sr-only">puffs</span></a>
        <a className="top-link" href="#inicio">Volver arriba ↑</a>
      </div>
      <p className="health-notice">El dispositivo mostrado contiene nicotina, una sustancia adictiva.</p>
      <div className="footer-base"><span>© {new Date().getFullYear()} Puffs</span><button className="footer-motion" type="button" onClick={onToggleMotion}>{motionEnabled ? "Pausar animación" : "Reproducir animación"}</button></div>
    </footer>
  );
}
