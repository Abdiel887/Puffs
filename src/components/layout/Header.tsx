import { useEffect, useRef, useState } from 'react';
import Icon from '../ui/Icon';

type Section = 'inicio' | 'catalogo';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Section>(() => location.hash === '#catalogo' ? 'catalogo' : 'inicio');
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sync = () => {
      const catalog = document.getElementById('catalogo');
      setActive(catalog && catalog.getBoundingClientRect().top < window.innerHeight * .55 ? 'catalogo' : 'inicio');
    };
    window.addEventListener('scroll', sync, {passive: true});
    window.addEventListener('hashchange', sync);
    sync();
    return () => { window.removeEventListener('scroll', sync); window.removeEventListener('hashchange', sync); };
  }, []);
  useEffect(() => {
    const panel = drawer.current;
    if (!open || !panel) return;
    if (!panel.open) panel.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const query = window.matchMedia('(max-width:720px)');
    const resize = () => { if(!query.matches) setOpen(false); };
    query.addEventListener('change',resize);
    return () => {
      query.removeEventListener('change',resize);
      document.body.style.overflow = old;
      if(panel.open)panel.close();
    };
  }, [open]);

  const choose = (section: Section) => {
    setActive(section);
    setOpen(false);
  };
  const links = () => (
    <>
      <a href="#inicio" aria-current={active==='inicio'?'location':undefined} onClick={() => choose('inicio')}>Inicio</a>
      <a href="#catalogo" aria-current={active==='catalogo'?'location':undefined} onClick={() => choose('catalogo')}>Catálogo</a>
    </>
  );
  return (
    <header className="header">
      <div className="header-inner">
        <button ref={trigger} className="icon-button menu-button" type="button" aria-label="Abrir menú" aria-haspopup="dialog" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(true)}><Icon name="menu" /></button>
        <a className="wordmark" href="#inicio" aria-label="Puffs, inicio" onClick={() => choose('inicio')}><span className="wordmark-art" aria-hidden="true" /><span className="sr-only">puffs</span></a>
        <nav className="desktop-nav" aria-label="Principal">{links()}</nav>
      </div>
      <dialog ref={drawer} id="mobile-nav" className="mobile-drawer" aria-label="Menú móvil"
        onCancel={e => {e.preventDefault();setOpen(false);}}
        onClose={() => {setOpen(false);trigger.current?.focus({preventScroll:true});}}
        onClick={e => {if(e.target===e.currentTarget){const rect=e.currentTarget.getBoundingClientRect();if(e.clientX>rect.right||e.clientX<rect.left||e.clientY>rect.bottom||e.clientY<rect.top)setOpen(false);}}}>
        <div className="drawer-heading">
          <a className="wordmark" href="#inicio" aria-label="Puffs, inicio" onClick={()=>choose('inicio')}><span className="wordmark-art" aria-hidden="true" /><span className="sr-only">puffs</span></a>
          <button type="button" className="icon-button drawer-close" aria-label="Cerrar menú" onClick={()=>setOpen(false)}><Icon name="close" /></button>
        </div>
        <nav className="drawer-links" aria-label="Navegación móvil">{links()}</nav>
      </dialog>
    </header>
  );
}
