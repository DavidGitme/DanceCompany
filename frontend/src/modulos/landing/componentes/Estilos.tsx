import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as EventoPuntero } from 'react';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { msDesdeScroll } from '@/compartido/ui/efectos';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

/*
 * Estilos que enseña la academia. Los rasgos y el origen salen literalmente de cada descripción;
 * el origen queda vacío cuando la descripción no lo menciona (no se inventa).
 */
// Fotos de Unsplash (provisionales hasta tener fotos propias de cada clase)
const foto = (id: string, w = 900, h = 1100) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&auto=format&q=75`;
// Tamaño de la carta del abanico (máx. ~30rem de ancho): 800 px basta también en pantallas retina medianas
const fotoGrande = (url: string) => url.replace('w=900&h=1100', 'w=800&h=1000');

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

/** Nombres de los estilos (los usa la pantalla de horarios por sede). */
export const NOMBRES_ESTILOS = estilos.map((e) => e.nombre);

// Tiempo que se queda cada estilo antes de pasar al siguiente (se pausa con el mouse encima)
const DURACION_MS = 6000;
const TOTAL = estilos.length;

/** Distancia circular entre dos índices: -3..3 para 7 estilos */
const distancia = (i: number, activo: number) => {
  let d = i - activo;
  if (d > TOTAL / 2) d -= TOTAL;
  if (d < -TOTAL / 2) d += TOTAL;
  return d;
};

/*
 * «Nuestros estilos» como escenario en abanico (coverflow):
 * - La tarjeta del centro es el estilo activo, a color y con su ficha. Las vecinas se inclinan
 *   hacia el fondo en 3D, más pequeñas y en gris; se puede hacer clic en ellas para traerlas.
 * - Detrás, el nombre del estilo en contorno gigante cruza el escenario.
 * - Abajo, una pista con los siete nombres: la barra del activo se llena y pasa al siguiente.
 * - Se pasa de carta deslizando dos dedos en el touchpad, arrastrando con el mouse o el dedo,
 *   dejando el puntero sobre una carta vecina (sin clic) o con las flechas del teclado.
 * Rendimiento: solo transform, opacity y filter al cambiar de estilo (nunca por scroll).
 * Se pausa con el mouse encima, con el foco dentro o fuera de la vista; sin avance automático
 * con prefers-reduced-motion.
 */
export default function Estilos() {
  const { t } = useIdioma();
  const seccion = useRef<HTMLElement>(null);
  const arrastre = useRef<{ x: number; id: number } | null>(null);
  const escenario = useRef<HTMLDivElement>(null);
  const intencion = useRef(0);
  const ultimoCambio = useRef(0);
  const [activo, setActivo] = useState(0);
  const [encima, setEncima] = useState(false);
  const [visible, setVisible] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const [desplazo, setDesplazo] = useState(0);

  useEffect(() => {
    const movimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
    const actualizar = () => setQuieto(movimiento.matches);
    actualizar();
    movimiento.addEventListener('change', actualizar);
    return () => movimiento.removeEventListener('change', actualizar);
  }, []);

  // Solo avanza mientras la sección está a la vista
  useEffect(() => {
    const el = seccion.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setVisible(e.intersectionRatio > 0.5), { threshold: [0, 0.5, 1] });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const ir = (i: number) => {
    ultimoCambio.current = performance.now();
    setActivo(((i % TOTAL) + TOTAL) % TOTAL);
  };
  const siguiente = () => ir(activo + 1);
  const anterior = () => ir(activo - 1);
  const pausado = encima || !visible || quieto;

  /*
   * Deslizar con el touchpad del portátil (dos dedos hacia un lado) o con Shift + rueda:
   * un gesto = una carta. El gesto termina tras 160 ms sin movimiento (así la inercia no salta
   * varias cartas). La rueda normal hacia arriba o abajo sigue moviendo la página.
   */
  useEffect(() => {
    const el = escenario.current;
    if (!el) return;
    let ultimo = 0;
    let usado = false;
    let acumulado = 0;
    const alRueda = (e: WheelEvent) => {
      const dx = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (!dx) return;
      e.preventDefault(); // evita que el navegador lo tome como "atrás/adelante"
      const ahora = performance.now();
      if (ahora - ultimo > 160) { usado = false; acumulado = 0; }
      ultimo = ahora;
      if (usado) return;
      acumulado += dx;
      if (Math.abs(acumulado) < 30) return;
      usado = true;
      setActivo((a) => (((a + (acumulado > 0 ? 1 : -1)) % TOTAL) + TOTAL) % TOTAL);
      ultimoCambio.current = ahora;
    };
    el.addEventListener('wheel', alRueda, { passive: false });
    return () => el.removeEventListener('wheel', alRueda);
  }, []);

  /*
   * Con el mouse no hace falta hacer clic: al mover el puntero sobre una carta vecina, pasa al
   * centro en ~0,1 s. No reacciona mientras la página se desplaza (el puntero queda quieto y las
   * cartas pasan por debajo) y tras cada cambio hay un respiro corto para que no "persiga" al puntero.
   */
  const alEntrarCarta = (e: EventoPuntero<HTMLLIElement>, i: number) => {
    // Solo con el mouse moviéndose de verdad: si la página se está desplazando, no cuenta
    if (e.pointerType !== 'mouse' || i === activo || arrastre.current || msDesdeScroll() < 400) return;
    if (intencion.current) return;
    const espera = Math.max(110, 450 - (performance.now() - ultimoCambio.current));
    intencion.current = window.setTimeout(() => { intencion.current = 0; ir(i); }, espera);
  };
  const alSalirCarta = () => { window.clearTimeout(intencion.current); intencion.current = 0; };
  useEffect(() => () => window.clearTimeout(intencion.current), []);

  const alTeclado = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); siguiente(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); anterior(); }
  };

  // Arrastrar con mouse o dedo: más de 60 px cambia de estilo
  const alBajar = (e: EventoPuntero<HTMLDivElement>) => {
    if (e.button !== 0) return;
    arrastre.current = { x: e.clientX, id: e.pointerId };
  };
  const alMover = (e: EventoPuntero<HTMLDivElement>) => {
    if (!arrastre.current || arrastre.current.id !== e.pointerId) return;
    const dx = e.clientX - arrastre.current.x;
    if (Math.abs(dx) > 6 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    setDesplazo(Math.max(-160, Math.min(160, dx)));
  };
  const alSoltar = (e: EventoPuntero<HTMLDivElement>) => {
    if (!arrastre.current) return;
    const dx = e.clientX - arrastre.current.x;
    arrastre.current = null;
    setDesplazo(0);
    if (dx < -60) siguiente();
    else if (dx > 60) anterior();
  };

  const actual = estilos[activo];

  return (
    <section
      ref={seccion}
      id="estilos"
      aria-labelledby="titulo-estilos"
      className="seccion relative overflow-hidden bg-page"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setEncima(true)}
      onPointerLeave={() => setEncima(false)}
      onFocus={() => setEncima(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima(false); }}
    >
      <div className="mx-auto w-full max-w-[88rem] px-6">
        {/* Encabezado: título a la izquierda, contador y flechas a la derecha */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Reveal>
              <span className="etiqueta-seccion">(02) {t('Lo que enseñamos')}</span>
            </Reveal>
            <Reveal variant="mask" as="h2" className="titulo-seccion text-text mt-3">
              <span id="titulo-estilos">
                <MaskLine>{t('Nuestros')} <span className="text-blush">{t('estilos')}</span></MaskLine>
              </span>
            </Reveal>
          </div>
          <div className="flex items-center gap-5">
            <p className="font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-text-muted tabular-nums" aria-hidden="true">
              <span className="font-display text-3xl tracking-normal text-text">{String(activo + 1).padStart(2, '0')}</span> / {String(TOTAL).padStart(2, '0')}
            </p>
            <div className="flex gap-2">
              {[
                { etiqueta: 'Estilo anterior', accion: anterior, d: 'M15.75 19.5 8.25 12l7.5-7.5' },
                { etiqueta: 'Estilo siguiente', accion: siguiente, d: 'm8.25 4.5 7.5 7.5-7.5 7.5' },
              ].map((b) => (
                <button
                  key={b.etiqueta}
                  type="button"
                  onClick={b.accion}
                  aria-label={t(b.etiqueta)}
                  aria-controls="escenario-estilos"
                  className="grid h-12 w-12 cursor-pointer place-items-center rounded-full border border-border text-text transition-[background-color,color,border-color,transform] duration-300 hover:border-accent hover:bg-accent hover:text-on-accent active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-5 w-5" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d={b.d} />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Escenario en abanico */}
      <div
        ref={escenario}
        id="escenario-estilos"
        role="region"
        aria-roledescription={t('carrusel')}
        aria-label={t('Estilos de baile')}
        tabIndex={0}
        onKeyDown={alTeclado}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        className="abanico relative mt-[clamp(1.25rem,3dvh,2.25rem)] touch-pan-y select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        style={{ '--arrastre': `${desplazo}px` } as CSSProperties}
        data-arrastrando={desplazo !== 0 || undefined}
      >
        {/* Nombre gigante en contorno detrás de las tarjetas */}
        <p key={actual.nombre} className="abanico-fondo display" aria-hidden="true">{actual.nombre}</p>

        <ul className="abanico-pista">
          {estilos.map((e, i) => {
            const d = distancia(i, activo);
            const esActivo = d === 0;
            return (
              <li
                key={e.nombre}
                className="abanico-tarjeta"
                data-activo={esActivo || undefined}
                data-oculta={Math.abs(d) > 2 || undefined}
                style={{ '--d': d, '--ad': Math.abs(d) } as CSSProperties}
                aria-hidden={!esActivo}
                onClick={() => !esActivo && ir(i)}
                onPointerMove={(ev) => alEntrarCarta(ev, i)}
                onPointerLeave={alSalirCarta}
              >
                {Math.abs(d) <= 2 && <img src={fotoGrande(e.foto)} alt="" loading={Math.abs(d) <= 1 ? 'eager' : 'lazy'} decoding="async" draggable={false} className="abanico-foto" />}
                <span className="abanico-velo" aria-hidden="true" />
                <span className="abanico-numero display" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <div className="abanico-ficha">
                  <span className="font-condensed text-xs uppercase tracking-[0.25em] text-white/75">
                    {e.origen ? t(e.origen) : t('Cultura urbana')}
                  </span>
                  <h3 className="display mt-1.5 text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[0.9] text-white">{e.nombre}</h3>
                  <p className="mt-2.5 line-clamp-3 max-w-md font-body text-sm leading-relaxed text-white/85 lg:text-[0.95rem]">{t(e.descripcion)}</p>
                  <ul className="mt-4 flex flex-wrap gap-2" aria-label={t('Lo que vas a entrenar')}>
                    {e.rasgos.map((r) => (
                      <li key={r} className="rounded-full border border-white/30 bg-white/10 px-3 py-1 font-condensed text-[0.72rem] font-semibold uppercase tracking-wider text-white">
                        {t(r)}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="sr-only" aria-live="polite">{t('Estilo {n} de {total}: {nombre}', { n: activo + 1, total: TOTAL, nombre: actual.nombre })}</p>
      </div>

      {/* Pista con los siete nombres: la barra del activo se llena y pasa al siguiente */}
      <div className="mx-auto mt-[clamp(1rem,2.5dvh,1.75rem)] w-full max-w-[88rem] px-6">
        <ol className="flex gap-1.5 overflow-x-auto sm:grid sm:grid-cols-7" aria-label={t('Elegir estilo')}>
          {estilos.map((e, i) => {
            const esActivo = i === activo;
            return (
              <li key={e.nombre} className="min-w-[8.5rem] flex-1 sm:min-w-0">
                <button
                  type="button"
                  onClick={() => ir(i)}
                  aria-current={esActivo ? 'true' : undefined}
                  aria-controls="escenario-estilos"
                  className="group w-full cursor-pointer pt-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="relative block h-[3px] overflow-hidden rounded-full bg-border">
                    <span
                      key={esActivo ? `p-${activo}` : undefined}
                      className={`absolute inset-0 origin-left rounded-full bg-accent ${esActivo ? (quieto ? 'scale-x-100' : 'escenario-progreso') : i < activo ? 'scale-x-100 opacity-35' : 'scale-x-0'}`}
                      style={esActivo && !quieto ? { animationDuration: `${DURACION_MS}ms`, animationPlayState: pausado ? 'paused' : 'running' } : undefined}
                      onAnimationEnd={esActivo ? siguiente : undefined}
                    />
                  </span>
                  <span className={`mt-2.5 block font-condensed text-sm font-semibold uppercase tracking-[0.14em] transition-colors ${esActivo ? 'text-text' : 'text-text-muted group-hover:text-text-soft'}`}>
                    <span className="mr-1.5 tabular-nums text-accent">{String(i + 1).padStart(2, '0')}</span>
                    {e.nombre}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
