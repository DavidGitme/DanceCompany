import { useEffect, useMemo, useRef, useState } from 'react';
import Button from '@/compartido/ui/Button';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';
import { aMinutos, sitioPublico, type SedePublica } from '../servicios/sitioPublico';

/*
 * «La pista hoy»: un tablero de paletas (split-flap) como los de las estaciones, con las clases
 * de hoy en las dos sedes: hora, sede, aula y estado (en curso, en cuántos minutos empieza o
 * terminada). Arriba, el reloj de Colombia en paletas y si cada sede está abierta.
 * Los datos salen de la disponibilidad pública (sin nombres de personas ni grupos).
 * Las paletas giran al aparecer y cuando cambia un dato; con prefers-reduced-motion se muestran
 * quietas. El tablero es decorativo para lectores de pantalla: la misma información va en una
 * tabla oculta visualmente.
 */

const irA = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });
const DIA = 24 * 60;
const FILAS = 5;
const SIMBOLOS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789:–·';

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

const hhmm = (minutos: number) => `${String(Math.floor(minutos / 60) % 24).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
const duracion = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};
const sinTildes = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

const quieto = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Texto en paletas: cada letra gira por símbolos al azar hasta caer en la correcta. */
function Paletas({ texto, largo, activo, retraso = 0, tono = '' }: { texto: string; largo: number; activo: boolean; retraso?: number; tono?: string }) {
  const objetivo = sinTildes(texto).slice(0, largo).padEnd(largo, ' ');
  const [mostrado, setMostrado] = useState(() => (quieto() ? objetivo : ' '.repeat(largo)));
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    if (!activo) return;
    if (quieto()) { setMostrado(objetivo); return; }
    let tick = 0;
    let id = 0;
    const inicio = window.setTimeout(() => {
      id = window.setInterval(() => {
        tick += 1;
        setPaso(tick);
        setMostrado((actual) =>
          [...objetivo].map((letra, i) => {
            if (actual[i] === letra) return letra;
            // Cada paleta se detiene un poco después que la de su izquierda
            return tick >= 3 + i * 1.2 ? letra : SIMBOLOS[Math.floor(Math.random() * SIMBOLOS.length)];
          }).join(''),
        );
        if (tick > 4 + largo * 1.2) window.clearInterval(id);
      }, 55);
    }, retraso);
    return () => { window.clearTimeout(inicio); window.clearInterval(id); };
  }, [objetivo, activo, retraso, largo]);

  return (
    <span className={`inline-flex gap-[2px] ${tono}`} aria-hidden="true">
      {[...mostrado].map((letra, i) => (
        <span key={`${i}-${letra === objetivo[i] ? 'ok' : paso}`} className={`paleta ${letra !== objetivo[i] ? 'paleta-gira' : ''}`}>
          {letra === ' ' ? ' ' : letra}
        </span>
      ))}
    </span>
  );
}

type Clase = { sede: string; aula: string; inicio: number; fin: number };
type Estado = { texto: string; tipo: 'curso' | 'pronto' | 'luego' | 'fin' };

export default function HorariosPorSede() {
  const { t } = useIdioma();
  const [sedes, setSedes] = useState<SedePublica[] | null>(null);
  const [clases, setClases] = useState<Clase[]>([]);
  const [visible, setVisible] = useState(false);
  const tablero = useRef<HTMLDivElement>(null);
  const { minutos, fecha } = useAhora();

  useEffect(() => {
    sitioPublico.sedes().then(setSedes).catch(() => setSedes([]));
  }, []);

  // Clases de hoy en todas las sedes (una franja por aula)
  useEffect(() => {
    if (!sedes?.length) return;
    let vigente = true;
    Promise.all(
      sedes.map((s) =>
        sitioPublico
          .disponibilidad(s.idSede, fecha)
          .then((d) => d.aulas.flatMap((a) => a.ocupado.filter((o) => o.motivo === 'Clase').map((o) => ({ sede: s.nombre, aula: a.nombre, inicio: aMinutos(o.horaInicio), fin: aMinutos(o.horaFin) }))))
          .catch(() => [] as Clase[]),
      ),
    ).then((listas) => vigente && setClases(listas.flat()));
    return () => { vigente = false; };
  }, [sedes, fecha]);

  // Las paletas giran cuando el tablero entra en pantalla
  useEffect(() => {
    const el = tablero.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } }, { threshold: 0.35 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const estadoDe = (c: Clase): Estado => {
    if (minutos >= c.fin) return { texto: t('Terminada'), tipo: 'fin' };
    if (minutos >= c.inicio) return { texto: t('En curso'), tipo: 'curso' };
    const falta = c.inicio - minutos;
    return falta <= 90 ? { texto: t('En {m} min', { m: falta }), tipo: 'pronto' } : { texto: t('Hoy'), tipo: 'luego' };
  };

  // En curso primero, luego las próximas por hora y al final las terminadas
  const filas = useMemo(() => {
    const orden = { curso: 0, pronto: 1, luego: 1, fin: 2 };
    return [...clases]
      .map((c) => ({ ...c, estado: estadoDe(c) }))
      .sort((a, b) => orden[a.estado.tipo] - orden[b.estado.tipo] || a.inicio - b.inicio)
      .slice(0, FILAS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clases, minutos, t]);

  const estadoSede = (s: SedePublica) => {
    if (!s.horaApertura || !s.horaCierre) return null;
    const abre = aMinutos(s.horaApertura);
    const cierra = aMinutos(s.horaCierre);
    const abierta = minutos >= abre && minutos < cierra;
    const faltan = abierta ? cierra - minutos : minutos < abre ? abre - minutos : DIA - minutos + abre;
    return { abierta, texto: abierta ? t('Cierra en {d}', { d: duracion(faltan) }) : t('Abre en {d}', { d: duracion(faltan) }) };
  };

  const tonoEstado = { curso: 'paletas-curso', pronto: 'paletas-pronto', luego: '', fin: 'paletas-fin' } as const;
  const vacias = Math.max(0, (sedes?.length ? Math.min(FILAS, Math.max(3, filas.length)) : 3) - filas.length);

  return (
    <Reveal as="div" delay={100}>
      <div className="mb-[clamp(1.25rem,3.5dvh,2.5rem)] grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <span className="font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-accent">(04) {t('Horarios')}</span>
          <h2 id="titulo-horarios-sede" className="display mt-3 text-[clamp(3rem,min(8vw,10dvh),6.5rem)] text-text">
            <MaskLine>{t('La pista')} <span className="text-blush">{t('hoy')}</span></MaskLine>
          </h2>
        </div>

        {/* Reloj en paletas y estado de cada sede */}
        <div className="flex flex-col gap-4 lg:items-end">
          <div className="flex items-center gap-4">
            <span className="text-right font-condensed text-xs uppercase leading-tight tracking-[0.2em] text-text-muted">
              {t('Hora')}<br />{t('Colombia')}
            </span>
            <span className="tablero rounded-xl p-2 text-[clamp(1.75rem,4.5dvh,2.5rem)]">
              <Paletas texto={hhmm(minutos)} largo={5} activo={visible} />
            </span>
          </div>
          <ul className="flex flex-wrap gap-2 lg:justify-end">
            {(sedes ?? []).map((s) => {
              const e = estadoSede(s);
              return (
                <li key={s.idSede} className="flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 font-body text-sm text-text-soft">
                  <span className={`h-2 w-2 rounded-full ${e?.abierta ? 'bg-emerald-500 motion-safe:animate-pulse' : 'bg-text-muted'}`} aria-hidden="true" />
                  <strong className="font-condensed text-sm font-semibold uppercase tracking-wider text-text">{s.nombre}</strong>
                  {e ? <span>{t(e.abierta ? 'Abierta' : 'Cerrada')} · {e.texto}</span> : <span>{t('Consulta el horario en la sede.')}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Tablero */}
      <div ref={tablero} className="tablero rounded-[1.75rem] p-[clamp(0.75rem,2dvh,1.5rem)] text-[clamp(0.6rem,min(2.5vw,2.3dvh),1.4rem)]">
        <div className="mb-2 flex items-center justify-between px-1 font-condensed text-[0.7rem] font-semibold uppercase tracking-[0.3em] text-white/50">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" aria-hidden="true" />
            {t('Salidas a la pista')}<span className="max-sm:hidden"> · F&amp;A Dance Company</span>
          </span>
          <span className="tabular-nums max-sm:hidden">{fecha}</span>
        </div>
        <div className="tablero-cuerpo">
        <div className="tablero-fila tablero-cabeza" aria-hidden="true">
          <span>{t('Hora')}</span><span>{t('Sede')}</span><span className="max-md:hidden">{t('Aula')}</span><span>{t('Estado')}</span>
        </div>
        {sedes === null ? (
          <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />)}</div>
        ) : (
          <>
            {filas.map((c, i) => (
              <div key={`${c.sede}-${c.aula}-${c.inicio}`} className={`tablero-fila ${c.estado.tipo === 'fin' ? 'opacity-45' : ''}`} aria-hidden="true">
                <span>
                  <span className="max-md:hidden"><Paletas texto={`${hhmm(c.inicio)}–${hhmm(c.fin)}`} largo={11} activo={visible} retraso={i * 140} /></span>
                  <span className="md:hidden"><Paletas texto={hhmm(c.inicio)} largo={5} activo={visible} retraso={i * 140} /></span>
                </span>
                <Paletas texto={c.sede} largo={10} activo={visible} retraso={i * 140 + 60} />
                <span className="max-md:hidden"><Paletas texto={c.aula} largo={8} activo={visible} retraso={i * 140 + 120} /></span>
                <Paletas texto={c.estado.texto} largo={10} activo={visible} retraso={i * 140 + 180} tono={tonoEstado[c.estado.tipo]} />
              </div>
            ))}
            {filas.length === 0 && (
              <div className="tablero-fila" aria-hidden="true">
                <Paletas texto={t('Sin clases')} largo={11} activo={visible} />
                <Paletas texto={t('Hoy')} largo={10} activo={visible} retraso={60} />
                <span className="max-md:hidden"><Paletas texto="" largo={8} activo={visible} /></span>
                <Paletas texto={t('Mañana')} largo={10} activo={visible} retraso={180} tono="paletas-pronto" />
              </div>
            )}
            {Array.from({ length: Math.max(0, vacias - (filas.length === 0 ? 1 : 0)) }, (_, i) => (
              <div key={`v-${i}`} className="tablero-fila" aria-hidden="true">
                <Paletas texto="" largo={11} activo={false} /><Paletas texto="" largo={10} activo={false} />
                <span className="max-md:hidden"><Paletas texto="" largo={8} activo={false} /></span><Paletas texto="" largo={10} activo={false} />
              </div>
            ))}
          </>
        )}
        </div>

        {/* Misma información para lectores de pantalla */}
        <table className="sr-only">
          <caption>{t('Clases de hoy en las sedes')}</caption>
          <thead><tr><th>{t('Hora')}</th><th>{t('Sede')}</th><th>{t('Aula')}</th><th>{t('Estado')}</th></tr></thead>
          <tbody>
            {filas.length === 0 ? (
              <tr><td colSpan={4}>{t('Hoy no hay clases programadas.')}</td></tr>
            ) : (
              filas.map((c) => (
                <tr key={`sr-${c.sede}-${c.aula}-${c.inicio}`}><td>{hhmm(c.inicio)} – {hhmm(c.fin)}</td><td>{c.sede}</td><td>{c.aula}</td><td>{c.estado.texto}</td></tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-[clamp(1rem,3dvh,2rem)] flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl font-body text-sm text-text-soft">{t('Llega 10 minutos antes. Las clases nuevas aparecen aquí apenas la academia las programa.')}</p>
        <div className="flex flex-wrap gap-3">
          <Button size="md" onClick={() => irA('#sedes')}>{t('Ver sedes')}</Button>
          <Button size="md" variant="outline" onClick={() => irA('#preinscripcion')}>{t('Preinscríbete')}</Button>
        </div>
      </div>
    </Reveal>
  );
}
