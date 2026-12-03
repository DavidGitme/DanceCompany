import { useEffect, useState, type PointerEvent } from 'react';
import Button from '@/compartido/ui/Button';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';
import { pesosCop, sitioPublico, type PlanPublico } from '../servicios/sitioPublico';

/*
 * Planes de la tabla `plan` (bd/07_sitio_publico.sql). El valor es el total del plan:
 * semestral y anual equivalen a la mensualidad por el número de meses (sin descuento
 * definido por la academia). Solo se muestra lo que está en la base: precio, duración
 * y forma de pago; no se anuncian beneficios que la academia no haya definido.
 */

type Estado = { tipo: 'cargando' } | { tipo: 'listo'; planes: PlanPublico[] } | { tipo: 'error' };

const formaDePago = (meses: number) => (meses === 1 ? 'Pago mes a mes' : `Un solo pago por ${meses} meses`);

export default function Plans() {
  const { t } = useIdioma();
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });

  useEffect(() => {
    sitioPublico
      .planes()
      .then((planes) => setEstado({ tipo: 'listo', planes }))
      .catch(() => setEstado({ tipo: 'error' }));
  }, []);

  const irA = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });

  // Brillo que sigue al cursor sobre el boleto (solo transform/opacity vía variables CSS)
  const moverBrillo = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--px', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--py', `${e.clientY - r.top}px`);
  };

  return (
    <section id="planes" aria-labelledby="titulo-planes" className="relative overflow-hidden bg-surface-alt py-20">
      <div className="relative mx-auto grid max-w-[88rem] gap-10 px-6 xl:grid-cols-[minmax(0,0.75fr)_minmax(0,2.25fr)] xl:items-center xl:gap-14">
        <div>
          <Reveal>
            <span className="font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-accent">(05) {t('Planes')}</span>
          </Reveal>
          <Reveal variant="mask" as="h2" className="display mt-3 text-[clamp(2.75rem,min(7vw,11dvh),6rem)] text-text">
            <span id="titulo-planes">
              <MaskLine>{t('Elige tu')}</MaskLine>
              <MaskLine delay={150}><span className="text-blush">{t('plan')}</span></MaskLine>
            </span>
          </Reveal>
          <p className="mt-5 max-w-sm font-body text-sm leading-relaxed text-text-soft">
            {t('Todos los planes tienen el mismo valor mensual; cambia cuántos meses pagas de una vez. Los precios están en pesos colombianos.')}
          </p>
        </div>

        <div>
          {estado.tipo === 'cargando' && (
            <div className="grid gap-5 md:grid-cols-3" aria-label={t('Cargando planes')}>
              {[0, 1, 2].map((i) => <div key={i} className="esqueleto h-[26rem] rounded-[1.75rem]" />)}
            </div>
          )}

          {estado.tipo === 'error' && (
            <p role="status" className="rounded-2xl border border-border bg-page p-6 font-body text-text-soft">
              {t('No pudimos cargar los planes en este momento. Consulta los valores en tu sede.')}
            </p>
          )}

          {estado.tipo === 'listo' && estado.planes.length === 0 && (
            <p className="rounded-2xl border border-border bg-page p-6 font-body text-text-soft">{t('La academia todavía no ha publicado planes.')}</p>
          )}

          {estado.tipo === 'listo' && estado.planes.length > 0 && (
            <ul className={`grid items-stretch gap-5 ${estado.planes.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
              {estado.planes.map((plan, i) => {
                const porMes = Number(plan.valor) / plan.meses;
                // La tarjeta central usa el violeta de la marca; no es una recomendación
                const destacada = estado.planes.length >= 3 && i === 1;
                const suave = destacada ? 'text-white/75' : 'text-text-soft';
                const tenue = destacada ? 'text-white/60' : 'text-text-muted';
                return (
                  <Reveal key={plan.idPlan} delay={i * 120} as="li" className="h-full">
                    <article
                      aria-labelledby={`plan-${plan.idPlan}`}
                      onPointerMove={moverBrillo}
                      className={`plan-boleto group relative flex h-full flex-col rounded-[1.75rem] transition-[translate,box-shadow] duration-500 hover:-translate-y-1.5 ${
                        destacada
                          ? 'tarjeta-estilo-morada grain text-white shadow-[0_30px_60px_-30px_rgba(46,34,64,0.7)]'
                          : 'border border-border bg-page text-text hover:shadow-[0_30px_50px_-30px_rgba(46,34,64,0.45)]'
                      }`}
                    >
                      <span className="plan-brillo pointer-events-none absolute inset-0 rounded-[inherit]" aria-hidden="true" />

                      {/* Cabeza del boleto */}
                      <div className="relative p-6 pb-5 lg:p-7 lg:pb-5">
                        <div className="flex items-center justify-between gap-3">
                          <span className={`font-condensed text-xs font-semibold uppercase tracking-[0.25em] ${tenue}`}>
                            {t('Plan')} {String(i + 1).padStart(2, '0')}
                          </span>
                          <span className={`rounded-full border px-3 py-1 font-condensed text-xs font-semibold uppercase tracking-wider ${destacada ? 'border-white/30 text-white' : 'border-border text-text-soft'}`}>
                            {plan.meses === 1 ? t('1 mes') : t('{n} meses', { n: plan.meses })}
                          </span>
                        </div>
                        <h3 id={`plan-${plan.idPlan}`} className="display mt-4 text-[clamp(2.25rem,5dvh,3rem)]">{t(plan.nombre)}</h3>
                        {plan.descripcion && <p className={`mt-1 line-clamp-2 font-body text-sm ${suave}`}>{t(plan.descripcion)}</p>}

                        <p className="mt-5 display text-[clamp(2.5rem,6dvh,3.5rem)] leading-none tabular-nums">{pesosCop(plan.valor)}</p>
                        <p className={`mt-2 font-body text-sm tabular-nums ${suave}`}>
                          {plan.meses === 1 ? t('Valor total') : t('Equivale a {v} al mes', { v: pesosCop(porMes) })}
                        </p>
                      </div>

                      {/* Perforación del boleto */}
                      <div className="relative flex items-center" aria-hidden="true">
                        <span className="absolute -left-3 h-6 w-6 rounded-full bg-surface-alt" />
                        <span className={`mx-6 w-full border-t-2 border-dashed ${destacada ? 'border-white/25' : 'border-border'}`} />
                        <span className="absolute -right-3 h-6 w-6 rounded-full bg-surface-alt" />
                      </div>

                      {/* Talón */}
                      <div className="relative flex flex-1 flex-col p-6 pt-5 lg:p-7 lg:pt-5">
                        <div role="img" aria-label={t('Cubre {n} de 12 meses', { n: plan.meses })}>
                          <div className="grid grid-cols-12 gap-1">
                            {Array.from({ length: 12 }, (_, m) => (
                              <span
                                key={m}
                                style={{ transitionDelay: `${m * 40}ms` }}
                                className={`h-2 rounded-full transition-transform duration-500 group-hover:scale-y-150 ${
                                  m < plan.meses ? (destacada ? 'bg-white' : 'bg-accent') : destacada ? 'bg-white/20' : 'bg-border'
                                }`}
                              />
                            ))}
                          </div>
                          <p className={`mt-2 font-condensed text-[11px] uppercase tracking-[0.2em] ${tenue}`}>{t('Meses cubiertos en el año')}</p>
                        </div>

                        <ul className="mt-5 flex flex-1 flex-col gap-2.5">
                          {[
                            t(formaDePago(plan.meses)),
                            t('Clases regulares del nivel asignado'),
                            t('Inscripción y cupo confirmados en la sede'),
                          ].map((texto) => (
                            <li key={texto} className="flex items-start gap-2.5 font-body text-sm">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={`mt-px h-5 w-5 shrink-0 ${destacada ? 'text-white' : 'text-accent'}`} aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                              </svg>
                              <span className={destacada ? 'text-white' : 'text-text'}>{texto}</span>
                            </li>
                          ))}
                        </ul>

                        <Button
                          size="md"
                          variant={destacada ? 'secondary' : 'outline'}
                          fullWidth
                          className={`mt-6 ${destacada ? 'bg-white! text-purple-900! hover:bg-purple-50!' : ''}`}
                          onClick={() => irA('#preinscripcion')}
                        >
                          {t('Quiero este plan')}
                        </Button>
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
