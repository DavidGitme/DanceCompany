import { useEffect, useRef, useState, type PointerEvent as EventoPuntero } from 'react';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

/*
 * Estilos que enseña la academia. Los rasgos y el origen salen literalmente de cada descripción;
 * el origen queda vacío cuando la descripción no lo menciona (no se inventa).
 */
// Fotos de Unsplash (provisionales hasta tener fotos propias de cada clase)
const foto = (id: string, w = 900, h = 1100) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&auto=format&q=75`;
const fotoGrande = (url: string) => url.replace('w=900&h=1100', 'w=1400&h=1500');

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
          <span className={`font-condensed text-xs uppercase tracking-[0.2em] ${morada ? 'text-white/85' : 'text-accent dark:text-text-muted'}`}>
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
                  morada ? 'bg-white/15 text-white' : 'bg-purple-700/[0.08] text-accent dark:bg-white/10 dark:text-text-soft',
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

const ESCENARIO = '(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)';
// Cuánto scroll vertical le toca a cada estilo (en alturas de pantalla)
const TRAMO = 0.6;

/**
 * «Nuestros estilos» como escenario (escritorio): la sección se ancla; a la izquierda, la lista de
 * los 7 estilos con el activo resaltado; a la derecha, una foto grande que cambia con un recorte que
 * se abre, más el origen, la descripción y lo que se entrena. Al bajar avanza el estilo; al hacer
 * clic en uno de la lista, la página va a su tramo.
 * En móvil, con reduced-motion o pantallas bajas: carrusel que se desliza con el dedo.
 */
export default function Estilos() {
  const { t } = useIdioma();
  const recorrido = useRef<HTMLDivElement>(null);
  const [escenario, setEscenario] = useState(false);
  const [activo, setActivo] = useState(0);

  useEffect(() => {
    const consulta = window.matchMedia(ESCENARIO);
    const actualizar = () => setEscenario(consulta.matches);
    actualizar();
    consulta.addEventListener('change', actualizar);
    return () => consulta.removeEventListener('change', actualizar);
  }, []);

  useEffect(() => {
    const caja = recorrido.current;
    if (!caja) return;
    if (!escenario) {
      caja.style.height = '';
      caja.style.removeProperty('--avance');
      return;
    }
    let raf = 0;
    const medir = () => {
      caja.style.height = `${window.innerHeight * (1 + estilos.length * TRAMO)}px`;
      mover();
    };
    const mover = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const total = caja.offsetHeight - window.innerHeight;
        const avance = total > 0 ? Math.min(1, Math.max(0, -caja.getBoundingClientRect().top / total)) : 0;
        caja.style.setProperty('--avance', avance.toFixed(3));
        setActivo(Math.min(estilos.length - 1, Math.floor(avance * estilos.length)));
      });
    };
    window.addEventListener('scroll', mover, { passive: true });
    window.addEventListener('resize', medir);
    medir();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', mover);
      window.removeEventListener('resize', medir);
    };
  }, [escenario]);

  // Clic en la lista: ir al tramo de ese estilo
  const irAEstilo = (i: number) => {
    const caja = recorrido.current;
    if (!caja) return;
    const total = caja.offsetHeight - window.innerHeight;
    const inicio = caja.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: inicio + ((i + 0.5) / estilos.length) * total, behavior: 'smooth' });
  };

  const encabezado = (
    <>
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
    </>
  );

  if (!escenario) {
    return (
      <section id="estilos" aria-labelledby="titulo-estilos" className="relative bg-page py-20">
        <div className="max-w-[88rem] mx-auto w-full px-6 mb-8">
          {encabezado}
          <p className="mt-4 max-w-sm font-body text-text-soft">{t('Desliza para ver los siete estilos.')}</p>
        </div>
        <ul
          tabIndex={0}
          aria-label={t('Estilos de baile')}
          className="flex gap-4 px-6 snap-x snap-mandatory overflow-x-auto pb-4 scroll-px-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          {estilos.map((estilo, i) => (
            <li key={estilo.nombre} className="w-[85vw] shrink-0 snap-start sm:w-[34rem]">
              <TarjetaEstilo estilo={estilo} indice={i} fotoDerecha={i % 2 === 1} ancha={false} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const actual = estilos[activo];
  return (
    <section id="estilos" aria-labelledby="titulo-estilos" className="relative bg-page">
      <div ref={recorrido} className="relative">
        <div className="sticky top-0 h-dvh overflow-hidden">
          <div className="mx-auto grid h-full max-w-[88rem] grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-12 px-6 pt-[5.5rem] pb-8 xl:gap-16">
            {/* Lista */}
            <div className="flex min-h-0 flex-col">
              {encabezado}
              <ol className="mt-[clamp(1rem,3dvh,2.5rem)] flex flex-col" aria-label={t('Estilos de baile')}>
                {estilos.map((e, i) => {
                  const esActivo = i === activo;
                  return (
                    <li key={e.nombre} className="border-b border-border first:border-t">
                      <button
                        type="button"
                        onClick={() => irAEstilo(i)}
                        aria-current={esActivo ? 'true' : undefined}
                        className="group flex w-full items-baseline gap-5 py-[clamp(0.35rem,1.1dvh,0.75rem)] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <span className={`font-condensed text-sm tabular-nums transition-colors duration-500 ${esActivo ? 'text-accent' : 'text-text-muted'}`}>
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={[
                            'display origin-left leading-none transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                            esActivo ? 'text-[clamp(1.9rem,4.6dvh,3rem)] text-text' : 'text-[clamp(1.25rem,2.8dvh,1.75rem)] text-text-muted group-hover:text-text-soft',
                          ].join(' ')}
                        >
                          {e.nombre}
                        </span>
                        {esActivo && <span className="ml-auto h-px w-10 self-center bg-accent" aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Escenario */}
            <div className="relative min-h-0 overflow-hidden rounded-[2rem] escenario-fondo">
              {estilos.map((e, i) => (
                <img
                  key={e.nombre}
                  src={fotoGrande(e.foto)}
                  alt=""
                  aria-hidden="true"
                  loading={i < 2 ? 'eager' : 'lazy'}
                  decoding="async"
                  className={['escenario-foto absolute inset-0 h-full w-full object-cover object-[50%_30%]', i === activo ? 'escenario-foto-activa' : ''].join(' ')}
                />
              ))}
              <div className="pointer-events-none absolute inset-0 z-[2] escenario-degradado" aria-hidden="true" />
              <span className="pointer-events-none absolute right-8 top-4 z-[2] display text-[clamp(6rem,22dvh,13rem)] leading-none text-transparent [-webkit-text-stroke:1.5px_rgba(255,255,255,0.55)]" aria-hidden="true">
                {String(activo + 1).padStart(2, '0')}
              </span>

              {/* Ficha del estilo activo (región viva para lectores de pantalla) */}
              <div key={actual.nombre} aria-live="polite" className="escenario-ficha absolute inset-x-0 bottom-0 p-8 xl:p-10">
                <span className="font-condensed text-xs uppercase tracking-[0.25em] text-white/70">
                  {actual.origen ? t(actual.origen) : t('Cultura urbana')}
                </span>
                <h3 className="display mt-2 text-[clamp(3rem,9dvh,5.5rem)] leading-[0.9] text-white">{actual.nombre}</h3>
                <p className="mt-3 max-w-lg font-body text-[0.95rem] leading-relaxed text-white/85">{t(actual.descripcion)}</p>
                <ul className="mt-5 flex flex-wrap gap-2" aria-label={t('Lo que vas a entrenar')}>
                  {actual.rasgos.map((r) => (
                    <li key={r} className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-condensed text-[0.72rem] font-semibold uppercase tracking-wider text-white backdrop-blur">
                      {t(r)}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Avance del recorrido */}
              <div className="absolute inset-x-8 top-6 z-[3] h-px bg-white/20 xl:inset-x-10" aria-hidden="true">
                <div className="h-px origin-left bg-white" style={{ transform: 'scaleX(var(--avance, 0))' }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
