import { useEffect, useRef } from 'react';
import Icon from '../ui/Icon';

export type Panel = 'menu' | 'catalog' | null;
interface Props {
  panel: Panel;
  setPanel: (value: Panel) => void;
  motionEnabled: boolean;
  onToggleMotion: () => void;
}

export default function Header({panel,setPanel,motionEnabled,onToggleMotion}:Props) {
  const open=panel!==null;
  const drawer=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const returnFocus=useRef<HTMLElement|null>(null);

  useEffect(() => {
    const dialog=drawer.current;
    if(!dialog||!open)return;
    returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:trigger.current;
    if(!dialog.open)dialog.showModal();
    return () => {
      if(dialog.open)dialog.close();
      returnFocus.current?.focus({preventScroll:true});
    };
  },[open]);

  return (
    <header className="header">
      <div className="header-inner">
        <button ref={trigger} className="icon-button menu-button" type="button" aria-label="Abrir menú" aria-haspopup="dialog" aria-expanded={open} aria-controls="mobile-nav" onClick={()=>setPanel('menu')}><Icon name="menu"/></button>
        <a className="wordmark" href="#inicio" aria-label="Puffs, inicio" onClick={()=>setPanel(null)}><span className="wordmark-art" aria-hidden="true"><img src="/media/puffs-logo-v15.png" alt="" width="965" height="539" fetchPriority="high"/></span><span className="sr-only">puffs</span></a>
        <nav className="desktop-nav" aria-label="Navegación principal">
          <button type="button" aria-haspopup="dialog" aria-controls="mobile-nav" onClick={()=>setPanel('catalog')}>Catálogo</button>
        </nav>
      </div>
      <dialog ref={drawer} id="mobile-nav" className="mobile-drawer" aria-label={panel==='catalog'?'Catálogo':'Menú'}
        onCancel={e=>{e.preventDefault();setPanel(null);}}
        onClose={()=>{if(open)setPanel(null);}}
        onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX>r.right||e.clientX<r.left||e.clientY>r.bottom||e.clientY<r.top)setPanel(null);}}}>
        <div className="drawer-heading">
          <a className="wordmark" href="#inicio" aria-label="Puffs, inicio" onClick={()=>setPanel(null)}><span className="wordmark-art" aria-hidden="true"><img src="/media/puffs-logo-plain-v15.png" alt="" width="1128" height="435"/></span><span className="sr-only">puffs</span></a>
          <button type="button" className="icon-button drawer-close" aria-label="Cerrar menú" onClick={()=>setPanel(null)}><Icon name="close"/></button>
        </div>
        {panel==='catalog' ? (
          <div className="drawer-catalog">
            <button className="drawer-back" type="button" onClick={()=>setPanel('menu')}>Volver al menú</button>
            <h2>Catálogo</h2>
            <p>No hay elementos disponibles.</p>
            <div className="catalog-desktop-utility">
              <button className="drawer-motion" type="button" onClick={onToggleMotion}>{motionEnabled?'Pausar animación':'Reproducir animación'}</button>
              <p>El dispositivo mostrado contiene nicotina, una sustancia adictiva.</p>
            </div>
          </div>
        ) : (
          <>
            <nav className="drawer-links" aria-label="Navegación">
              <a href="#inicio" aria-current="location" onClick={()=>setPanel(null)}>Inicio</a>
              <button type="button" onClick={()=>setPanel('catalog')}>Catálogo</button>
              <button type="button" onClick={onToggleMotion}>{motionEnabled?'Pausar animación':'Reproducir animación'}</button>
            </nav>
            <div className="drawer-utility">
              <p>El dispositivo mostrado contiene nicotina, una sustancia adictiva.</p>
            </div>
          </>
        )}
      </dialog>
    </header>
  );
}
