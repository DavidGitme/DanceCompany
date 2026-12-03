import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

const benefits = [
  { title: 'Reduce el estrés', description: 'Moverte con música libera tensión y te despeja.' },
  { title: 'Mejora la concentración', description: 'Memorizar rutinas entrena la mente y la coordinación.' },
  { title: 'Fortalece la confianza', description: 'Cada paso que logras suma autoestima.' },
  { title: 'Conecta con otros', description: 'En la pista encuentras tu tribu.' },
];

export default function DanceWellness() {
  const { t } = useIdioma();
  return (
    <section id="bienestar" className="relative py-20 lg:pt-[5.5rem] lg:pb-8 bg-page overflow-hidden">
      <div className="relative max-w-[88rem] mx-auto px-6">
        {/* 5/7: la imagen acompaña al texto sin dejar un hueco entre columnas */}
        <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 xl:gap-20 items-center">
          {/* Imagen */}
          <Reveal className="relative order-2 lg:order-1">
            <div className="relative mx-auto w-full max-w-sm sm:max-w-md lg:ml-auto lg:mr-0 lg:max-w-[30rem]">
              <img
                src="https://images.unsplash.com/photo-1770739723922-a4fd700bdb3b?w=700&h=900&fit=crop&auto=format"
                alt={t('Bailarina expresando emoción bajo luz de neón')}
                loading="lazy"
                className="block w-full aspect-[4/5] max-h-[76svh] lg:max-h-[calc(100dvh-10rem)] object-cover object-[50%_30%] grayscale-[35%] transition-all duration-700 hover:grayscale-0"
              />
              <div className="absolute inset-0 bg-purple-900/35 mix-blend-multiply pointer-events-none" />
              <span className="pointer-events-none absolute -left-3 -top-3 h-10 w-10 border-l border-t border-accent" />
              <span className="pointer-events-none absolute -right-3 -bottom-3 h-10 w-10 border-r border-b border-accent" />
            </div>
          </Reveal>

          {/* Contenido */}
          <div className="order-1 lg:order-2">
            <Reveal>
              <span className="font-condensed text-sm uppercase tracking-[0.25em] text-accent font-semibold">
                (04) {t('Danza y bienestar')}
              </span>
            </Reveal>
            {/* Jerarquía: frase corta pequeña, la idea central muy grande y el remate mediano */}
            <Reveal variant="mask" as="h2" className="mt-5 mb-8 lg:mb-6 text-text">
              <MaskLine>
                <span className="block font-condensed text-[clamp(1.4rem,2.6vw,2.25rem)] font-semibold uppercase tracking-[0.3em] text-text-soft">
                  {t('El cuerpo')}
                </span>
              </MaskLine>
              <MaskLine delay={120}>
                <span className="display block text-[clamp(3.6rem,min(8vw,9dvh),8rem)] leading-[0.88] text-blush">{t('que baila')}</span>
              </MaskLine>
              <MaskLine delay={240}>
                <span className="mt-3 flex items-center gap-4">
                  <span className="h-px w-12 bg-accent md:w-20" aria-hidden="true" />
                  <span className="display text-[clamp(2rem,4.2vw,3.75rem)] leading-none">{t('no miente')}</span>
                </span>
              </MaskLine>
            </Reveal>
            <Reveal delay={150}>
              <p className="font-body text-text-soft text-lg leading-relaxed mb-8 lg:mb-6 max-w-xl">
                {t('Bailar mejora el ánimo, la coordinación y los vínculos con otros. Más allá de la técnica, la danza urbana te transforma desde adentro.')}
              </p>
            </Reveal>

            <ul className="border-t border-border">
              {benefits.map((b, i) => (
                <Reveal as="li" key={b.title} delay={i * 80} className="group border-b border-border">
                  <div className="grid sm:grid-cols-[60px_1fr] gap-2 sm:gap-6 py-4 lg:py-2 transition-colors hover:bg-surface-alt px-2">
                    <span className="font-condensed text-sm text-text-muted pt-1">({String(i + 1).padStart(2, '0')})</span>
                    <div>
                      <h4 className="font-condensed font-bold uppercase text-xl tracking-wider text-text group-hover:text-accent transition-colors">
                        {t(b.title)}
                      </h4>
                      <p className="font-body text-sm text-text-soft leading-relaxed mt-1">{t(b.description)}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>

          </div>
        </div>
      </div>
    </section>
  );
}