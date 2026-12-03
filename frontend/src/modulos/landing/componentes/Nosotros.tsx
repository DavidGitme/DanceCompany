import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

// Íconos Heroicons outline (trazo 1.5)
const ICONOS = {
  fuego: 'M15.362 5.214A8.252 8.252 0 0 1 12 21 8.25 8.25 0 0 1 6.038 7.047 8.287 8.287 0 0 0 9 9.601a8.983 8.983 0 0 1 3.361-6.867 8.21 8.21 0 0 0 3 2.48Z M12 18a3.75 3.75 0 0 0 .495-7.468 5.99 5.99 0 0 0-1.925 3.547 5.975 5.975 0 0 1-2.133-1.001A3.75 3.75 0 0 0 12 18Z',
  grupo: 'M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z',
  corazon: 'M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z',
  idea: 'M12 18v-5.25m0 0a6.01 6.01 0 0 0 1.5-.189m-1.5.189a6.01 6.01 0 0 1-1.5-.189m3.75 7.478a12.06 12.06 0 0 1-4.5 0m3.75 2.383a14.406 14.406 0 0 1-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 1 0-7.517 0c.85.493 1.509 1.333 1.509 2.316V18',
};

const values = [
  { icono: ICONOS.fuego, title: '100% Hip Hop urbano', description: 'Breaking, Popping, Locking, New Style y más: solo estilos de la cultura urbana.' },
  { icono: ICONOS.grupo, title: 'Para todas las edades', description: 'Grupos por edad y nivel, desde niños hasta adultos.' },
  { icono: ICONOS.corazon, title: 'Comunidad real', description: 'Eventos, batallas y una familia que se forma en la pista.' },
  { icono: ICONOS.idea, title: 'Entrena tu mente', description: 'Disciplina, creatividad y memoria muscular en cada clase.' },
];

// Datos que ya muestra el sitio (estilos, sedes y año de fundación del pie de página)
const cifras = [
  { valor: '7', etiqueta: 'Estilos urbanos' },
  { valor: '2', etiqueta: 'Sedes' },
  { valor: '2016', etiqueta: 'Bailando desde' },
];

/*
 * «Por qué elegirnos» en una banda violeta profunda con olas de pincel abajo:
 * - Izquierda: el título con fuerza y tres cifras del sitio.
 * - Derecha: cuatro tarjetas claras (alto contraste sobre el violeta) con ícono, número y texto;
 *   la segunda columna baja un poco para que la cuadrícula tenga ritmo.
 * - Abajo, tres olas superpuestas y un trazo de pincel; la del frente es del color de la página,
 *   así la banda termina en ola. Son SVG quietos: no cuestan nada al hacer scroll.
 * Igual en claro y en oscuro (es una banda de marca).
 */
export default function ValueProposition() {
  const { t } = useIdioma();
  return (
    <section id="nosotros" aria-labelledby="titulo-nosotros" className="seccion nosotros-banda relative overflow-hidden text-white">
      {/* Olas de pincel */}
      <svg className="nosotros-olas" viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden="true">
        <path className="ola-atras" d="M0 78C170 26 352 132 560 92S902 14 1104 66 1356 136 1440 82V200H0Z" />
        <path className="ola-medio" d="M0 112C214 66 420 162 650 120S1010 54 1226 106 1398 140 1440 122V200H0Z" />
        <path className="ola-trazo" d="M0 110C214 64 420 160 650 118S1010 52 1226 104 1398 138 1440 120" />
        <path className="ola-trazo ola-trazo-fino" d="M40 126C250 86 440 172 676 134S1030 76 1240 122" />
        <path className="ola-frente" d="M0 146C246 112 470 186 712 152S1112 108 1312 146 1424 156 1440 150V200H0Z" />
      </svg>

      <div className="relative z-[1] mx-auto grid max-w-[88rem] gap-10 px-6 pb-[clamp(3rem,9vw,7rem)] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16">
        {/* Título y cifras */}
        <div>
          <Reveal>
            <span className="etiqueta-seccion !text-purple-100">(01) {t('Por qué elegirnos')}</span>
          </Reveal>
          <Reveal variant="mask" as="h2" className="mt-3 font-display text-[clamp(3rem,min(6.5vw,11dvh),6.25rem)] uppercase leading-[0.88] text-white">
            <span id="titulo-nosotros">
              <MaskLine>{t('Más que')}</MaskLine>
              <MaskLine delay={120}><span className="nosotros-contorno">{t('una academia')}</span></MaskLine>
            </span>
          </Reveal>
          <Reveal delay={200}>
            <dl className="mt-[clamp(1.5rem,4dvh,2.5rem)] grid max-w-md grid-cols-3 gap-x-6 border-t border-white/20 pt-5">
              {cifras.map((c) => (
                <div key={c.etiqueta} className="flex flex-col-reverse justify-end">
                  <dt className="mt-1 font-condensed text-xs font-semibold uppercase tracking-[0.18em] text-purple-100/85">{t(c.etiqueta)}</dt>
                  <dd className="font-display text-[clamp(2rem,4dvh,2.75rem)] leading-none text-white">{c.valor}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        {/* Tarjetas */}
        <ul className="grid gap-4 sm:grid-cols-2 lg:gap-5">
          {values.map((v, i) => (
            <Reveal as="li" key={v.title} delay={i * 80} className={i % 2 === 1 ? 'sm:translate-y-8' : ''}>
              <article className="nosotros-tarjeta group h-full">
                <div className="flex items-start justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-purple-700 text-white shadow-[0_10px_24px_-12px_rgba(46,34,64,0.9)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105 motion-reduce:transition-none">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-6 w-6" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d={v.icono} />
                    </svg>
                  </span>
                  <span className="nosotros-numero font-display" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-5 font-condensed text-xl font-bold uppercase tracking-wide text-purple-900">{t(v.title)}</h3>
                <p className="mt-1.5 font-body text-[0.95rem] leading-relaxed nosotros-texto">{t(v.description)}</p>
              </article>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
