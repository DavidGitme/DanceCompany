import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

const values = [
  {
    title: '100% Hip Hop Urbano',
    description:
      'Breaking, Popping, Locking, New Style y más: solo estilos de la cultura urbana.',
  },
  {
    title: 'Para todas las edades',
    description:
      'Grupos por edad y nivel, desde niños hasta adultos.',
  },
  {
    title: 'Comunidad real',
    description:
      'Eventos, batallas y una familia que se forma en la pista.',
  },
  {
    title: 'Entrena tu mente',
    description:
      'Disciplina, creatividad y memoria muscular en cada clase.',
  },
];

// En modo claro el hero es blanco, así que esta sección va en morado con texto blanco
export default function ValueProposition() {
  const { t } = useIdioma();
  return (
    <section id="nosotros" className="seccion relative bg-purple-700 text-white dark:bg-page dark:text-text overflow-hidden">
      <div className="absolute inset-0 grid-lines opacity-40 pointer-events-none [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />

      <div className="relative max-w-[88rem] mx-auto px-6">
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-10 mb-12 lg:mb-[clamp(1.5rem,4dvh,2.5rem)] items-end">
          <div>
            <Reveal>
              <span className="font-condensed text-sm uppercase tracking-[0.25em] text-purple-100 dark:text-accent font-semibold">
                (01) {t('Por qué elegirnos')}
              </span>
            </Reveal>
            <Reveal variant="mask" as="h2" className="titulo-seccion text-white dark:text-text mt-4">
              <MaskLine>{t('Más que')}</MaskLine>
              <MaskLine delay={150}><span className="text-purple-100 dark:text-blush">{t('una academia')}</span></MaskLine>
            </Reveal>
          </div>
          <Reveal delay={200}>
            <p className="font-body text-white/85 dark:text-text-soft text-lg leading-relaxed">
              {t('F&A Dance Company nació de la pasión por el Hip Hop auténtico: una academia enfocada en la cultura urbana, con metodología real y sin atajos.')}
            </p>
          </Reveal>
        </div>

        <ul className="border-t border-white/25 dark:border-border">
          {values.map((v, i) => (
            <Reveal as="li" key={v.title} delay={i * 80} className="border-b border-white/25 dark:border-border">
              <div className="grid md:grid-cols-[80px_1.1fr_1fr] gap-3 md:gap-8 items-baseline py-6 lg:py-[clamp(0.6rem,1.6dvh,1rem)] px-2">
                <span className="font-condensed text-sm text-white/70 dark:text-text-muted">({String(i + 1).padStart(2, '0')})</span>
                <h3 className="display text-3xl md:text-4xl xl:text-[clamp(2.25rem,5dvh,3rem)] text-white dark:text-text">
                  {t(v.title)}
                </h3>
                <p className="font-body text-sm md:text-base text-white/85 dark:text-text-soft leading-relaxed">{t(v.description)}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
