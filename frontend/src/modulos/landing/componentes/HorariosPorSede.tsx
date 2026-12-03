import { useEffect, useMemo, useState } from 'react';
import Button from '@/compartido/ui/Button';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';
import { aMinutos, sitioPublico, type SedePublica } from '../servicios/sitioPublico';

/*
 * «Hoy en la pista»: una fila por sede con su estado (abierta/cerrada y cuenta regresiva) y una
 * línea del día de 05:00 a 23:00 con:
 * - Banda lila: horario de atención real (sede.hora_apertura / hora_cierre).
 * - Bloques: horas en que hoy hay clases en la sede (disponibilidad pública, sin datos de
 *   personas ni grupos).
 * - Línea vertical: hora actual de Colombia.
 * Todo sale de la base de datos; si una consulta falla, el reloj sigue sin las clases.
 */

const irA = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });
const DIA = 24 * 60;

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


// Une franjas que se cruzan (varias aulas con clase a la vez cuentan una vez)
function unir(franjas: [number, number][]) {
  const orden = [...franjas].sort((a, b) => a[0] - b[0]);
  const res: [number, number][] = [];
  for (const [a, b] of orden) {
    const ultima = res[res.length - 1];
    if (ultima && a <= ultima[1]) ultima[1] = Math.max(ultima[1], b);
    else res.push([a, b]);
  }
  return res;
}

const duracion = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};

// Ventana visible de la línea de tiempo: de 05:00 a 23:00
const DESDE = 5 * 60;
const HASTA = 23 * 60;
const pct = (minutos: number) => `${((Math.min(HASTA, Math.max(DESDE, minutos)) - DESDE) / (HASTA - DESDE)) * 100}%`;
const ancho = (a: number, b: number) => `${((Math.min(HASTA, b) - Math.max(DESDE, a)) / (HASTA - DESDE)) * 100}%`;
const MARCAS = [6, 9, 12, 15, 18, 21];

/** Una sede: nombre, estado, cuenta regresiva y la línea del día con horario, clases y "ahora". */
function FilaSede({ sede, indice, ahora, fecha }: { sede: SedePublica; indice: number; ahora: number; fecha: string }) {
  const { t } = useIdioma();
  const [clases, setClases] = useState<[number, number][]>([]);
  const tieneHorario = Boolean(sede.horaApertura && sede.horaCierre);
  const abre = tieneHorario ? aMinutos(sede.horaApertura!) : 0;
  const cierra = tieneHorario ? aMinutos(sede.horaCierre!) : 0;
  const abierta = tieneHorario && ahora >= abre && ahora < cierra;
  const faltan = !tieneHorario ? 0 : abierta ? cierra - ahora : ahora < abre ? abre - ahora : DIA - ahora + abre;

  useEffect(() => {
    sitioPublico
      .disponibilidad(sede.idSede, fecha)
      .then((d) =>
        setClases(unir(d.aulas.flatMap((a) => a.ocupado.filter((o) => o.motivo === 'Clase').map((o) => [aMinutos(o.horaInicio), aMinutos(o.horaFin)] as [number, number])))),
      )
      .catch(() => setClases([]));
  }, [sede.idSede, fecha]);

  const horasClase = clases.reduce((total, [a, b]) => total + (b - a), 0);
  const resumen = tieneHorario
    ? t('{sede}: atiende de {a} a {c}. {estado}. Hoy hay {h} de clases.', {
        sede: sede.nombre, a: sede.horaApertura!, c: sede.horaCierre!,
        estado: abierta ? t('Abierta, cierra en {d}', { d: duracion(faltan) }) : t('Cerrada, abre en {d}', { d: duracion(faltan) }),
        h: duracion(horasClase),
      })
    : t('{sede}: consulta el horario en la sede.', { sede: sede.nombre });
  const enVentana = ahora >= DESDE && ahora <= HASTA;

  return (
    <li className="group relative grid gap-6 rounded-[1.75rem] border border-border bg-surface p-6 transition-colors hover:border-accent/50 md:grid-cols-[minmax(13rem,0.8fr)_minmax(0,2fr)] md:items-center md:gap-10 md:px-8 md:py-[clamp(1.25rem,3dvh,2rem)]">
      <p className="sr-only">{resumen}</p>
      {/* Identidad y estado */}
      <div aria-hidden="true" className="flex flex-col">
        <span className="flex items-center gap-3 font-condensed text-xs font-semibold uppercase tracking-[0.3em] text-text-muted">
          <span className="tabular-nums">{String(indice + 1).padStart(2, '0')}</span>
          <span className="h-px w-6 bg-border" />
          {t('Sede')}
        </span>
        <span className="mt-1 font-display text-[clamp(2.5rem,6dvh,3.75rem)] uppercase leading-[0.95] text-text">{sede.nombre}</span>
        {sede.direccion && <span className="font-body text-sm text-text-muted">{sede.direccion}</span>}
        {tieneHorario && (
          <span className="mt-4 flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-condensed text-xs font-bold uppercase tracking-wider ${abierta ? 'bg-accent text-on-accent' : 'border border-border text-text-soft'}`}>
              <span className="relative flex h-2 w-2">
                {abierta && <span className="absolute inset-0 rounded-full bg-on-accent motion-safe:animate-ping" />}
                <span className={`relative h-2 w-2 rounded-full ${abierta ? 'bg-on-accent' : 'bg-text-muted'}`} />
              </span>
              {t(abierta ? 'Abierta' : 'Cerrada')}
            </span>
            <span className="font-body text-sm text-text-soft">
              {t(abierta ? 'Cierra en' : 'Abre en')} <strong className="font-semibold tabular-nums text-text">{duracion(faltan)}</strong>
            </span>
          </span>
        )}
      </div>

      {/* Línea del día */}
      <div aria-hidden="true" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-condensed text-xs uppercase tracking-[0.2em] text-text-muted">
          <span>
            {tieneHorario ? <><span className="font-display text-2xl tracking-normal tabular-nums text-text">{sede.horaApertura}</span> — <span className="font-display text-2xl tracking-normal tabular-nums text-text">{sede.horaCierre}</span></> : t('Sin horario publicado')}
          </span>
          <span>{horasClase > 0 ? t('{h} de clases hoy', { h: duracion(horasClase) }) : t('Sin clases programadas hoy')}</span>
        </div>
        <div className="relative h-16 overflow-hidden rounded-2xl bg-surface-alt">
          {/* Marcas de hora */}
          {MARCAS.map((h) => (
            <span key={h} className="absolute inset-y-0 w-px bg-border" style={{ left: pct(h * 60) }} />
          ))}
          {/* Horario de atención */}
          {tieneHorario && (
            <span className="horario-banda absolute inset-y-2 rounded-xl bg-accent/20 ring-1 ring-inset ring-accent/30" style={{ left: pct(abre), width: ancho(abre, cierra) }} />
          )}
          {/* Clases de hoy */}
          {clases.map(([a, b], i) => (
            <span key={i} className="absolute inset-y-5 rounded-md bg-accent" style={{ left: pct(a), width: ancho(a, b) }} />
          ))}
          {/* Ahora */}
          {enVentana && (
            <span className="absolute inset-y-0 w-0.5 bg-text" style={{ left: pct(ahora) }}>
              <span className="absolute -top-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-text" />
            </span>
          )}
        </div>
        <div className="relative mt-2 h-4 font-condensed text-[0.7rem] tabular-nums tracking-wider text-text-muted">
          {MARCAS.map((h) => (
            <span key={h} className="absolute -translate-x-1/2" style={{ left: pct(h * 60) }}>{String(h).padStart(2, '0')}:00</span>
          ))}
        </div>
      </div>
    </li>
  );
}

export default function HorariosPorSede({ estilos }: { estilos: string[] }) {
  const { t } = useIdioma();
  const [sedes, setSedes] = useState<SedePublica[] | null>(null);
  const { minutos, fecha } = useAhora();
  const reloj = useMemo(() => `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`, [minutos]);

  useEffect(() => {
    sitioPublico.sedes().then(setSedes).catch(() => setSedes([]));
  }, []);

  return (
    <Reveal as="div" delay={100}>
      <section aria-labelledby="titulo-horarios-sede">
        <div className="mb-[clamp(1.5rem,4dvh,2.75rem)] grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <span className="inline-flex items-center gap-3 font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-accent">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-accent/50 motion-safe:animate-ping" />
                <span className="relative h-2.5 w-2.5 rounded-full bg-accent" />
              </span>
              {t('Horarios en vivo')} · <span className="tabular-nums text-text">{reloj}</span>
            </span>
            <h3 id="titulo-horarios-sede" className="display mt-4 text-[clamp(3rem,min(9vw,11dvh),7rem)] text-text">
              <MaskLine>{t('Hoy en')}</MaskLine>
              <MaskLine delay={120}><span className="text-blush">{t('la pista')}</span></MaskLine>
            </h3>
          </div>
          <div className="flex flex-col gap-5 lg:items-end">
            <dl className="flex flex-wrap gap-x-6 gap-y-2 font-body text-sm text-text-soft">
              <div className="flex items-center gap-2"><dt><span className="block h-3 w-6 rounded bg-accent/25 ring-1 ring-inset ring-accent/40" aria-hidden="true" /></dt><dd>{t('Horario de atención')}</dd></div>
              <div className="flex items-center gap-2"><dt><span className="block h-2 w-6 rounded bg-accent" aria-hidden="true" /></dt><dd>{t('Clases de hoy')}</dd></div>
              <div className="flex items-center gap-2"><dt><span className="block h-4 w-0.5 bg-text" aria-hidden="true" /></dt><dd>{t('Ahora (hora de Colombia)')}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-3">
              <Button size="md" onClick={() => irA('#sedes')}>{t('Ver sedes')}</Button>
              <Button size="md" variant="outline" onClick={() => irA('#preinscripcion')}>{t('Preinscríbete')}</Button>
            </div>
          </div>
        </div>

        <ul className="grid gap-4" aria-label={t('Horario de atención por sede')}>
          {sedes === null
            ? [0, 1].map((i) => <li key={i}><div className="esqueleto h-40 rounded-[1.75rem]" /></li>)
            : sedes.length === 0
              ? <li className="rounded-2xl border border-border p-6 font-body text-text-soft">{t('Consulta el horario directamente en tu sede.')}</li>
              : sedes.map((sede, i) => <FilaSede key={sede.idSede} sede={sede} indice={i} ahora={minutos} fecha={fecha} />)}
        </ul>

        <ul className="mt-6 flex flex-wrap gap-2 [@media(min-height:680px)_and_(min-width:1024px)]:hidden" aria-label={t('Estilos')}>
          {estilos.map((nombre) => (
            <li key={nombre} className="rounded-full border border-border px-3 py-1 font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">
              {t(nombre)}
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  );
}
