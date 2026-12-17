import { useEffect, useState } from 'react';
import Icon from '../ui/Icon';

interface Props { motionEnabled: boolean; onToggleMotion: () => void; }

export default function Header({ motionEnabled, onToggleMotion }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  return (
    <header className="header">
      <div className="header-inner">
        <button className="icon-button menu-button" type="button" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(value => !value)}><Icon name={open ? 'close' : 'menu'} /></button>
        <a className="wordmark" href="#inicio" aria-label="Puffs, inicio" onClick={() => setOpen(false)}>puffs<span>.</span></a>
        <nav className="desktop-nav" aria-label="Principal"><a href="#inicio">Inicio</a><a href="#informacion">Información</a><button className="motion-toggle" type="button" onClick={onToggleMotion}>{motionEnabled ? "Pausar video" : "Reproducir video"}</button></nav>
      </div>
      <nav id="mobile-nav" hidden={!open} className="mobile-nav" aria-label="Menú móvil">
        <a href="#inicio" onClick={() => setOpen(false)}>Inicio</a>
        <a href="#informacion" onClick={() => setOpen(false)}>Información</a>
        <button className="motion-toggle" type="button" onClick={onToggleMotion}>{motionEnabled ? "Pausar video" : "Reproducir video"}</button>
      </nav>
    </header>
  );
}
