import { useEffect, useRef, useState, type PointerEvent as EventoPuntero } from 'react';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

/*
 * Estilos que enseña la academia. Los rasgos y el origen salen literalmente de cada descripción;
 * el origen queda vacío cuando la descripción no lo menciona (no se inventa).
 */
// Fotos de Unsplash (provisionales hasta tener fotos propias de cada clase)
const foto = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&h=1100&fit=crop&auto=format`;

const estilos = [
  {
    nombre: 'Hip Hop',
    foto: foto('1601128422269-0874c1bb0332'),
    rasgos: ['Groove', 'Bounce', 'Rock'],
    origen: 'Bronx · años 70',
    descripcion:
      'La danza social que nació en el Bronx en los años 70. Groove, bounce y rock al ritmo de la música: la base de todos los estilos urbanos.',
  },
  {
    nombre: 'Breaking',
    foto: foto('1508700929628-666bc8bd84ea'),
    rasgos: ['Toprock', 'Footwork', 'Freezes', 'Power moves'],
    origen: '',
    descripcion:
      'El estilo original del hip hop. Toprock, footwork, freezes y power moves en el piso que combinan fuerza, control y creatividad.',
  },
  {
    nombre: 'Popping',
    foto: foto('1761882628233-1e23102da76d'),
    rasgos: ['Waving', 'Robot'],
    origen: 'California · años 70',
    descripcion:
      'Contracciones rápidas de los músculos al ritmo de la música, con ilusiones como el waving y el robot. Nació en California en los años 70.',
  },
  {
    nombre: 'Locking',
    foto: foto('1611418608118-e6afdb56c35e'),
    rasgos: ['Points', 'Wrist rolls'],
    origen: 'Los Ángeles',
    descripcion:
      'Movimientos amplios y llenos de humor que se congelan en el tiempo, con points, wrist rolls y mucha actitud. Lo creó Don Campbell en Los Ángeles.',
  },
  {
    nombre: 'New Style',
    foto: foto('1621976360623-004223992275'),
    rasgos: ['Musicalidad', 'Fluidez', 'Transiciones'],
    origen: 'Años 90 y 2000',
    descripcion:
      'Hip hop coreográfico de los 90 y 2000: musicalidad, fluidez y transiciones limpias. Muy presente en competencias y montajes.',
  },
  {
    nombre: 'Krump',
    foto: foto('1454486837617-ce8e1ba5ebfe'),
    rasgos: ['Stomps', 'Chest pops', 'Arm swings'],
    origen: 'Los Ángeles',
    descripcion:
      'Un estilo expresivo y de alta energía surgido en Los Ángeles. Stomps, chest pops y arm swings para canalizar las emociones.',
  },
  {
    nombre: 'Freestyle',
    foto: foto('1511929958725-bd96f4db195f'),
    rasgos: ['Improvisación', 'Batallas'],
    origen: '',
    descripcion:
      'Improvisación pura: escuchar la música y responder en el momento con tu propio vocabulario. Es la clave de las batallas.',
  },
];

/**
 * Tarjeta partida (split image): media foto, media texto. El lado de la foto se alterna como un
 * damero para que la cuadrícula tenga ritmo. Es informativa (no es un botón): con mouse, el brillo
 * lila sigue al cursor sobre el texto y la foto pasa del duotono morado a color.
 */
function TarjetaEstilo({
  estilo,
  indice,
  fotoDerecha,
  ancha,
}: {
  estilo: (typeof estilos)[number];
  indice: number;
  fotoDerecha: boolean;
  ancha: boolean;
}) {
  const { t } = useIdioma();
  const ref = useRef<HTMLElement>(null);
  const morada = fotoDerecha;
  const numero = String(indice + 1).padStart(2, '0');

  const mover = (e: EventoPuntero<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--gx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };

  return (
    <article
      ref={ref}
      onPointerMove={mover}
      aria-labelledby={`estilo-${indice}`}
      className={['tarjeta-split', fotoDerecha ? 'tarjeta-split-invertida' : '', ancha ? 'tarjeta-split-ancha' : ''].join(' ')}
    >
      <div className="tarjeta-split-foto" aria-hidden="true">
        <img src={estilo.foto} alt="" loading="lazy" decoding="async" />
        <span className="tarjeta-split-indice display">{numero}</span>
      </div>

      <div className={['tarjeta-split-texto', morada ? 'tarjeta-estilo-morada' : 'tarjeta-estilo-clara'].join(' ')}>
        <div className="relative z-10 flex h-full flex-col">
          <span className={`font-condensed text-xs uppercase tracking-[0.2em] ${morada ? 'text-white/85' : 'text-[#5a4577] dark:text-text-muted'}`}>
            {estilo.origen ? t(estilo.origen) : `(${numero})`}
          </span>
          <h3 id={`estilo-${indice}`} className="tarjeta-estilo-nombre display mt-3 text-4xl leading-none xl:text-5xl">
            {estilo.nombre}
          </h3>
          <p className={`mt-3 font-body text-sm leading-relaxed xl:text-[0.95rem] ${morada ? 'text-white' : 'text-text-soft'}`}>
            {t(estilo.descripcion)}
          </p>
          <ul className="mt-auto flex flex-wrap gap-1.5 pt-5" aria-label={t('Lo que vas a entrenar')}>
            {estilo.rasgos.map((rasgo) => (
              <li
                key={rasgo}
                className={[
                  'rounded-full px-2.5 py-1 font-condensed text-[0.7rem] font-semibold uppercase tracking-wider',
                  morada ? 'bg-white/15 text-white' : 'bg-purple-700/[0.08] text-[#5a4577] dark:bg-white/10 dark:text-text-soft',
                ].join(' ')}
              >
                {t(rasgo)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

/** Nombres de los estilos (los usa la pantalla de horarios por sede). */
export const NOMBRES_ESTILOS = estilos.map((e) => e.nombre);

const HORIZONTAL = '(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)';

/**
 * Carrusel horizontal anclado: en escritorio la sección se queda fija y, al bajar con la rueda,
 * las tarjetas se deslizan de lado. El alto de la sección = lo que hay que recorrer de lado,
 * así el scroll vertical "se convierte" en horizontal sin bloquear nada.
 * En móvil, con reduced-motion o pantallas bajas: carrusel normal que se desliza con el dedo
 * (o con las flechas, enfocándolo con Tab).
 */
export default function Estilos() {
  const { t } = useIdioma();
  const recorrido = useRef<HTMLDivElement>(null);
  const pista = useRef<HTMLUListElement>(null);
  const [horizontal, setHorizontal] = useState(false);

  useEffect(() => {
    const consulta = window.matchMedia(HORIZONTAL);
    const actualizar = () => setHorizontal(consulta.matches);
    actualizar();
    consulta.addEventListener('change', actualizar);
    return () => consulta.removeEventListener('change', actualizar);
  }, []);

  useEffect(() => {
    const caja = recorrido.current;
    const fila = pista.current;
    if (!caja || !fila) return;
    if (!horizontal) {
      caja.style.height = '';
      fila.style.transform = '';
      caja.style.removeProperty('--avance');
      return;
    }
    let distancia = 0;
    let raf = 0;
    const medir = () => {
      // Lo que sobra de la fila respecto a la ventana es lo que hay que recorrer de lado
      distancia = Math.max(0, fila.scrollWidth - fila.clientWidth);
      caja.style.height = `${window.innerHeight + distancia}px`;
      mover();
    };
    const mover = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const arriba = -caja.getBoundingClientRect().top;
        const avance = distancia ? Math.min(1, Math.max(0, arriba / distancia)) : 0;
        fila.style.transform = `translate3d(${-avance * distancia}px, 0, 0)`;
        caja.style.setProperty('--avance', avance.toFixed(3));
      });
    };
    const observador = new ResizeObserver(medir);
    observador.observe(fila);
    window.addEventListener('scroll', mover, { passive: true });
    window.addEventListener('resize', medir);
    medir();
    return () => {
      cancelAnimationFrame(raf);
      observador.disconnect();
      window.removeEventListener('scroll', mover);
      window.removeEventListener('resize', medir);
    };
  }, [horizontal]);

  return (
    <section id="estilos" aria-labelledby="titulo-estilos" className="relative bg-page">
      <div ref={recorrido} className="relative">
        <div className={horizontal ? 'sticky top-0 flex h-dvh flex-col justify-center overflow-hidden pt-20' : 'py-20'}>
          <div className="max-w-[88rem] mx-auto w-full px-6 mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <Reveal>
                <span className="font-condensed text-sm uppercase tracking-[0.25em] text-accent font-semibold">
                  (02) {t('Lo que enseñamos')}
                </span>
              </Reveal>
              <Reveal variant="mask" as="h2" className="display text-[clamp(3rem,min(9vw,11dvh),7rem)] text-text mt-4">
                <span id="titulo-estilos">
                  <MaskLine>{t('Nuestros')}</MaskLine>
                  <MaskLine delay={150}><span className="text-blush">{t('estilos')}</span></MaskLine>
                </span>
              </Reveal>
            </div>
            <p className="max-w-sm font-body text-text-soft">
              {horizontal ? t('Sigue bajando: los siete estilos pasan de lado.') : t('Desliza para ver los siete estilos.')}
            </p>
          </div>

          <ul
            ref={pista}
            tabIndex={horizontal ? undefined : 0}
            aria-label={t('Estilos de baile')}
            className={[
              'flex gap-4 px-6 xl:gap-5',
              horizontal
                ? 'will-change-transform lg:px-[max(1.5rem,calc((100vw-88rem)/2+1.5rem))]'
                : 'snap-x snap-mandatory overflow-x-auto pb-4 scroll-px-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent',
            ].join(' ')}
          >
            {estilos.map((estilo, i) => (
              <li
                key={estilo.nombre}
                className={[
                  'shrink-0 snap-start',
                  horizontal ? 'h-[min(25rem,50dvh)] w-[min(44rem,58vw)]' : 'w-[85vw] sm:w-[34rem]',
                ].join(' ')}
              >
                <TarjetaEstilo estilo={estilo} indice={i} fotoDerecha={i % 2 === 1} ancha={false} />
              </li>
            ))}
          </ul>

          {/* Avance del recorrido horizontal */}
          {horizontal && (
            <div className="max-w-[88rem] mx-auto w-full px-6 mt-8" aria-hidden="true">
              <div className="h-px w-full bg-border">
                <div className="h-px origin-left bg-accent" style={{ transform: 'scaleX(var(--avance, 0))' }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
