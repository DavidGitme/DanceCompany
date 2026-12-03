import { useEffect, useMemo, useState } from 'react';
import Button from '@/compartido/ui/Button';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';
import { aMinutos, sitioPublico, type SedePublica } from '../servicios/sitioPublico';

/*
 * «Clases de hoy»: pensado para leerse de un vistazo, también por personas mayores.
 * - Una tarjeta por sede, con su estado (abierta o cerrada) dicho en palabras.
 * - Cada clase en una fila: la hora grande en formato de 12 horas (5:00 p. m.), el aula y el
 *   estado con color + texto (nunca solo color): "Ahora", "Empieza en 20 min", "Más tarde", "Terminó".
 * - Texto de 16 px como mínimo, contraste AA y sin animaciones de letras.
 * Los datos salen de la disponibilidad pública (sin nombres de personas ni grupos).
 */

const irA = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });

function ahoraEnColombia() {
  const partes = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const v = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '0';
  return { minutos: Number(v('hour')) * 60 + Number(v('minute')), fecha: `${v('year')}-${v('month')}-${v('day')}` };
}

function useAhora() {
  const [ahora, setAhora] = useState(ahoraEnColombia);
  useEffect(() => {
    const id = window.setInterval(() => setAhora(ahoraEnColombia()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return ahora;
}

/** 17:00 -> "5:00 p. m." (es) o "5:00 PM" (en) */
const hora12 = (minutos: number, idioma: string) => {
  const h = Math.floor(minutos / 60) % 24;
  const m = String(minutos % 60).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const sufijo = idioma === 'en' ? (h < 12 ? 'AM' : 'PM') : h < 12 ? 'a. m.' : 'p. m.';
  return `${h12}:${m} ${sufijo}`;
};

type Clase = { aula: string; inicio: number; fin: number };
type Tipo = 'curso' | 'pronto' | 'luego' | 'fin';

// Estado con color y texto; en claro y oscuro con contraste AA
const ESTILO_ESTADO: Record<Tipo, string> = {
  curso: 'bg-emerald-700 text-white dark:bg-emerald-400 dark:text-emerald-950',
  pronto: 'bg-accent text-on-accent',
  luego: 'border border-border bg-surface text-text',
  fin: 'bg-surface-alt text-text-muted',
};

export default function HorariosPorSede() {
  const { t, idioma } = useIdioma();
  const [sedes, setSedes] = useState<SedePublica[] | null>(null);
  const [clases, setClases] = useState<Record<number, Clase[]> | null>(null);
  const { minutos, fecha } = useAhora();

  useEffect(() => {
    sitioPublico.sedes().then(setSedes).catch(() => setSedes([]));
  }, []);

  // Clases de hoy por sede (una franja por aula), ordenadas por hora
  useEffect(() => {
    if (!sedes) return;
    let vigente = true;
    Promise.all(
      sedes.map((s) =>
        sitioPublico
          .disponibilidad(s.idSede, fecha)
          .then((d) => d.aulas.flatMap((a) => a.ocupado.filter((o) => o.motivo === 'Clase').map((o) => ({ aula: a.nombre, inicio: aMinutos(o.horaInicio), fin: aMinutos(o.horaFin) }))))
          .catch(() => [] as Clase[]),
      ),
    ).then((listas) => vigente && setClases(Object.fromEntries(sedes.map((s, i) => [s.idSede, listas[i].sort((a, b) => a.inicio - b.inicio)]))));
    return () => { vigente = false; };
  }, [sedes, fecha]);

  const estadoDe = (c: Clase): { tipo: Tipo; texto: string } => {
    if (minutos >= c.fin) return { tipo: 'fin', texto: t('Terminó') };
    if (minutos >= c.inicio) return { tipo: 'curso', texto: t('Ahora') };
    const falta = c.inicio - minutos;
    return falta <= 60 ? { tipo: 'pronto', texto: t('Empieza en {m} min', { m: falta }) } : { tipo: 'luego', texto: t('Más tarde') };
  };

  const estadoSede = (s: SedePublica) => {
    if (!s.horaApertura || !s.horaCierre) return null;
    const abre = aMinutos(s.horaApertura);
    const cierra = aMinutos(s.horaCierre);
    const abierta = minutos >= abre && minutos < cierra;
    return {
      abierta,
      texto: abierta
        ? t('Abierta · cierra a las {h}', { h: hora12(cierra, idioma) })
        : t('Cerrada · abre a las {h}', { h: hora12(abre, idioma) }),
    };
  };

  // "Jueves, 3 de diciembre"
  const hoy = useMemo(() => {
    const [a, m, d] = fecha.split('-').map(Number);
    const texto = new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, d)));
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }, [fecha, idioma]);

  return (
    <div>
      <div className="mb-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <Reveal>
            <span className="etiqueta-seccion">(03) {t('Horarios')}</span>
          </Reveal>
          <Reveal variant="mask" as="h2" className="titulo-seccion mt-3 text-text">
            <span id="titulo-horarios-sede">
              <MaskLine>{t('Clases de')} <span className="text-blush">{t('hoy')}</span></MaskLine>
            </span>
          </Reveal>
        </div>
        {/* Fecha y hora dichas en palabras: no hay nada que interpretar */}
        <Reveal delay={120}>
          <p className="font-body text-lg text-text-soft md:text-right">
            <span className="block font-semibold text-text">{hoy}</span>
            {t('Hora de Colombia')}: <span className="font-semibold tabular-nums text-text">{hora12(minutos, idioma)}</span>
          </p>
        </Reveal>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {sedes === null
          ? [0, 1].map((i) => <div key={i} className="esqueleto h-80 rounded-[1.75rem]" aria-hidden="true" />)
          : sedes.map((s, i) => {
              const e = estadoSede(s);
              const lista = clases?.[s.idSede];
              return (
                <Reveal key={s.idSede} delay={i * 100}>
                  <article aria-labelledby={`horario-sede-${s.idSede}`} className="flex h-full flex-col rounded-[1.75rem] border border-border bg-surface p-5 sm:p-6 lg:p-8">
                    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
                      <h3 id={`horario-sede-${s.idSede}`} className="display text-4xl leading-none text-text">
                        <span className="sr-only">{t('Sede')} </span>{s.nombre}
                      </h3>
                      {e && (
                        <p className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-body text-base font-medium ${e.abierta ? 'bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200' : 'bg-surface-alt text-text-soft'}`}>
                          <span className={`h-2.5 w-2.5 rounded-full ${e.abierta ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-text-muted'}`} aria-hidden="true" />
                          {e.texto}
                        </p>
                      )}
                    </header>

                    {lista === undefined ? (
                      <div className="mt-5 flex flex-col gap-3" aria-busy="true">
                        {[0, 1, 2].map((k) => <div key={k} className="esqueleto h-14 rounded-xl" />)}
                      </div>
                    ) : lista.length === 0 ? (
                      <p className="mt-6 font-body text-lg text-text-soft">{t('Hoy no hay clases programadas en esta sede.')}</p>
                    ) : (
                      <ul className="mt-1 divide-y divide-border">
                        {lista.map((c) => {
                          const estado = estadoDe(c);
                          return (
                            <li key={`${c.aula}-${c.inicio}`} className={`grid items-center gap-x-4 gap-y-1.5 py-4 sm:grid-cols-[1fr_auto] ${estado.tipo === 'fin' ? 'opacity-70' : ''}`}>
                              <p className="font-body text-[1.375rem] font-semibold leading-tight tabular-nums text-text">
                                <span className="whitespace-nowrap">{hora12(c.inicio, idioma)}</span> <span className="font-normal text-text-muted" aria-hidden="true">–</span>
                                <span className="sr-only">{t('a')}</span> <span className="whitespace-nowrap">{hora12(c.fin, idioma)}</span>
                              </p>
                              <span className={`w-fit whitespace-nowrap rounded-full px-3.5 py-1.5 text-center font-body text-base font-semibold sm:row-span-2 sm:justify-self-end max-sm:order-last ${ESTILO_ESTADO[estado.tipo]}`}>
                                {estado.texto}
                              </span>
                              <p className="font-body text-base text-text-soft">{c.aula}</p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </article>
                </Reveal>
              );
            })}
        {sedes?.length === 0 && (
          <p className="font-body text-lg text-text-soft lg:col-span-2">{t('No pudimos cargar los horarios. Escríbenos por WhatsApp y te contamos.')}</p>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl font-body text-base text-text-soft">{t('Llega 10 minutos antes. Las clases nuevas aparecen aquí apenas la academia las programa.')}</p>
        <div className="flex flex-wrap gap-3">
          <Button size="md" onClick={() => irA('#sedes')}>{t('Ver sedes')}</Button>
          <Button size="md" variant="outline" onClick={() => irA('#preinscripcion')}>{t('Preinscríbete')}</Button>
        </div>
      </div>
    </div>
  );
}
