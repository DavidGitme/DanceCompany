import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import logoFna from '@/recursos/logo-fna.webp';
import ThemeToggle from '@/compartido/ui/ThemeToggle';
import Button from '@/compartido/ui/Button';
import { abrirWhatsApp } from '@/nucleo/contacto';
import SelectorIdioma from '@/compartido/ui/SelectorIdioma';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

interface NavbarProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onLoginClick: () => void;
  onRegisterClick?: () => void;
}

// Enlaces principales: los que más se buscan. "Inicio" lo hace el logo.
const principales = [
  { label: 'Nosotros', href: '#nosotros' },
  { label: 'Estilos', href: '#estilos' },
  { label: 'Instructores', href: '#instructores' },
  { label: 'Planes', href: '#planes' },
  { label: 'Sedes', href: '#sedes' },
];
// Secundarios: en el menú "Más" (escritorio) y en el menú completo (pantallas angostas)
const secundarios = [
  { label: 'Horarios', href: '#horarios' },
  { label: 'Preinscripción', href: '#preinscripcion' },
  { label: 'Alquila un aula', href: '#alquiler' },
];
const todos = [{ label: 'Inicio', href: '#inicio' }, ...principales, ...secundarios];

/*
 * Navbar de la landing.
 * - No estorba: se esconde al bajar y aparece al acercar el cursor al borde superior, al subir el
 *   scroll, al llegar con el teclado (foco) o cuando estás al inicio de la página. En pantallas
 *   táctiles (sin cursor) aparece al subir el scroll.
 * - Se adapta solo: mide si los enlaces caben en el ancho disponible (con la fuente real); si no
 *   caben, muestra el botón "Menú". No depende de un breakpoint fijo.
 */
export default function Navbar({ isDark, onToggleTheme, onLoginClick }: NavbarProps) {
  const { t } = useIdioma();
  const [arriba, setArriba] = useState(true);
  const [visible, setVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [masOpen, setMasOpen] = useState(false);
  const [compacto, setCompacto] = useState(true);
  const navRef = useRef<HTMLElement>(null);
  const centroRef = useRef<HTMLDivElement>(null);
  const medidorRef = useRef<HTMLDivElement>(null);

  // Mostrar / esconder según scroll y cursor
  useEffect(() => {
    let ultimo = window.scrollY;
    let cursorArriba = false;
    const actualizar = () => {
      const y = window.scrollY;
      const enInicio = y < 80;
      setArriba(enInicio);
      if (enInicio || cursorArriba) setVisible(true);
      else if (y > ultimo + 6) setVisible(false);
      else if (y < ultimo - 6) setVisible(true);
      ultimo = y;
    };
    const alMover = (e: MouseEvent) => {
      const cerca = e.clientY < 88;
      if (cerca !== cursorArriba) {
        cursorArriba = cerca;
        if (cerca) setVisible(true);
        else if (window.scrollY >= 80 && !navRef.current?.matches(':focus-within')) setVisible(false);
      }
    };
    actualizar();
    window.addEventListener('scroll', actualizar, { passive: true });
    window.addEventListener('mousemove', alMover, { passive: true });
    return () => {
      window.removeEventListener('scroll', actualizar);
      window.removeEventListener('mousemove', alMover);
    };
  }, []);

  // ¿Caben los enlaces? Se mide con una copia invisible de la fila completa
  useLayoutEffect(() => {
    const centro = centroRef.current;
    const medidor = medidorRef.current;
    if (!centro || !medidor) return;
    const medir = () => setCompacto(medidor.scrollWidth > centro.clientWidth);
    const observador = new ResizeObserver(medir);
    observador.observe(centro);
    observador.observe(medidor);
    document.fonts?.ready.then(medir).catch(() => {});
    document.fonts?.addEventListener?.('loadingdone', medir);
    medir();
    return () => {
      observador.disconnect();
      document.fonts?.removeEventListener?.('loadingdone', medir);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  // Cerrar "Más" con Escape o clic afuera
  useEffect(() => {
    if (!masOpen) return;
    const cerrar = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !navRef.current?.contains(e.target as Node)) setMasOpen(false);
    };
    document.addEventListener('mousedown', cerrar);
    document.addEventListener('keydown', cerrar);
    return () => {
      document.removeEventListener('mousedown', cerrar);
      document.removeEventListener('keydown', cerrar);
    };
  }, [masOpen]);

  const scrollTo = (href: string) => {
    setMenuOpen(false);
    setMasOpen(false);
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
  };

  const mostrar = visible || menuOpen || masOpen;
  // Sobre el hero: texto oscuro en modo claro (hero blanco) y claro en modo oscuro (hero con foto)
  const tone = !arriba || menuOpen ? 'text-text-soft' : 'text-accent-strong dark:text-purple-50';
  const enlace = 'group relative whitespace-nowrap font-condensed font-semibold text-sm uppercase tracking-[0.14em] hover:text-accent transition-colors cursor-pointer';

  return (
    <>
      <nav
        ref={navRef}
        aria-label={t('Principal')}
        onFocus={() => setVisible(true)}
        className={[
          'fixed top-0 left-0 right-0 z-50 transition-[transform,background-color,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          mostrar ? 'translate-y-0' : '-translate-y-full',
          !arriba && !menuOpen ? 'bg-page/95 border-b border-border' : 'bg-transparent border-b border-transparent',
        ].join(' ')}
      >
        <div className="max-w-[88rem] mx-auto px-6 h-[4.5rem] grid grid-cols-[auto_1fr_auto] items-center gap-6">
          <button onClick={() => scrollTo('#inicio')} className="flex shrink-0 items-center cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent" aria-label={t('Ir al inicio')}>
            <img src={logoFna} alt="F&A Dance Company" width={40} height={40} className="h-10 w-auto object-contain brightness-0 opacity-85 dark:brightness-100 dark:opacity-100" />
          </button>

          {/* Fila de enlaces (se oculta sola si no cabe) */}
          <div ref={centroRef} className={`relative min-w-0 ${tone}`}>
            <div ref={medidorRef} aria-hidden="true" className="invisible absolute inset-y-0 left-0 flex items-center gap-7 whitespace-nowrap pointer-events-none">
              {principales.map((l) => <span key={l.href} className={enlace}>{t(l.label)}</span>)}
              <span className={enlace}>{t('Más')} ▾</span>
            </div>
            {!compacto && (
              <ul className="flex items-center justify-center gap-7">
                {principales.map((link) => (
                  <li key={link.href}>
                    <button onClick={() => scrollTo(link.href)} className={enlace}>
                      {/* Mini animación: el texto rueda hacia arriba y entra su copia; la línea crece debajo */}
                      <span className="rodar"><span>{t(link.label)}</span></span>
                      <span className="absolute -bottom-1 left-0 h-px w-0 bg-accent transition-all duration-300 group-hover:w-full" aria-hidden="true" />
                    </button>
                  </li>
                ))}
                <li className="relative">
                  <button
                    onClick={() => setMasOpen((v) => !v)}
                    aria-expanded={masOpen}
                    aria-haspopup="true"
                    className={`${enlace} inline-flex items-center gap-1.5`}
                  >
                    <span className="rodar"><span>{t('Más')}</span></span>
                    <svg className={`h-3.5 w-3.5 transition-transform duration-300 ${masOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                    </svg>
                  </button>
                  <div
                    className={[
                      'absolute left-1/2 top-full mt-4 w-60 -translate-x-1/2 rounded-2xl border border-border bg-surface/95 p-2 shadow-2xl shadow-purple-950/20 backdrop-blur-xl transition-all duration-300 motion-reduce:transition-none',
                      masOpen ? 'visible opacity-100 translate-y-0' : 'invisible opacity-0 -translate-y-2',
                    ].join(' ')}
                  >
                    {secundarios.map((l) => (
                      <button
                        key={l.href}
                        onClick={() => scrollTo(l.href)}
                        className="block w-full rounded-xl px-4 py-3 text-left font-condensed text-sm font-semibold uppercase tracking-[0.14em] text-text-soft transition-[color,background-color,padding] duration-300 hover:bg-surface-alt hover:pl-6 hover:text-accent motion-reduce:hover:pl-4"
                      >
                        {t(l.label)}
                      </button>
                    ))}
                  </div>
                </li>
              </ul>
            )}
          </div>

          <div className={`flex items-center justify-end gap-3 ${tone}`}>
            <SelectorIdioma />
            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
            {!compacto && (
              <>
                <span className="h-6 w-px bg-current opacity-20" aria-hidden="true" />
                <button onClick={onLoginClick} className={enlace}><span className="rodar"><span>{t('Iniciar sesión')}</span></span></button>
                <Button size="sm" onClick={() => abrirWhatsApp('navbar')}>{t('Escríbenos')}</Button>
              </>
            )}
            {compacto && (
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                className="min-h-11 px-2 font-condensed font-bold text-base uppercase tracking-[0.18em] cursor-pointer"
              >
                {menuOpen ? t('Cerrar') : t('Menú')}
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Menú completo (cuando los enlaces no caben) */}
      <div
        className={[
          'fixed inset-0 z-40 bg-page grid-lines transition-all duration-500 motion-reduce:transition-none',
          menuOpen && compacto ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
        ].join(' ')}
        aria-hidden={!(menuOpen && compacto)}
      >
        <div className="h-full flex flex-col justify-between overflow-y-auto px-6 pt-24 pb-10">
          <ul className="grid sm:grid-cols-2 sm:gap-x-10">
            {todos.map((link, i) => (
              <li key={link.href} className="border-b border-border">
                <button
                  onClick={() => scrollTo(link.href)}
                  tabIndex={menuOpen ? 0 : -1}
                  className="w-full flex items-baseline gap-4 py-3.5 text-left cursor-pointer"
                >
                  <span className="font-condensed text-sm text-text-muted">({String(i + 1).padStart(2, '0')})</span>
                  <span className="display text-[clamp(2rem,6vw,2.75rem)] text-text">{t(link.label)}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex gap-3">
            <button
              onClick={() => { setMenuOpen(false); onLoginClick(); }}
              tabIndex={menuOpen ? 0 : -1}
              className="flex-1 rounded-full border border-accent text-accent py-3 font-condensed font-semibold text-sm uppercase tracking-widest cursor-pointer"
            >
              {t('Iniciar sesión')}
            </button>
            <Button size="md" className="flex-1" onClick={() => { setMenuOpen(false); abrirWhatsApp('menu-movil'); }}>
              {t('Escríbenos por WhatsApp')}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
