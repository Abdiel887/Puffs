export default function Footer() {
  return (
    <footer className="footer" id="informacion">
      <div className="footer-inner">
        <a href="#inicio" className="wordmark" aria-label="Puffs, inicio">puffs<span>.</span></a>
        <a className="top-link" href="#inicio">Volver arriba ↑</a>
      </div>
      <p className="health-notice">El dispositivo mostrado contiene nicotina, una sustancia adictiva.</p>
      <div className="footer-base"><span>© {new Date().getFullYear()} Puffs</span></div>
    </footer>
  );
}
