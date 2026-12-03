import { useEffect, useMemo, useRef, useState } from 'react';
import Button from '@/compartido/ui/Button';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';
import { aMinutos, sitioPublico, type ClasePublica, type SedePublica } from '../servicios/sitioPublico';

/*
 * «La pista hoy»: tablero de paletas (split-flap) como los de las estaciones, con las clases de
 * hoy. Responde lo que alguien se pregunta al mirarlo, en este orden:
 *   ¿Qué clase es? (estilo, en paletas) · ¿Es para mí? (nivel y edades) · ¿A qué hora? (12 h,
 *   con la hora de salida) · ¿Dónde? (sede y aula) · ¿Puedo ir? (cupos libres y estado).
 * - Solo se ven las clases que siguen: la que está en curso arriba e iluminada, luego las
 *   próximas por hora. Las terminadas se resumen en una línea.
 * - Filtro por sede y un resumen del día arriba del tablero.
 * - Paletas solo donde suman (hora, clase y estado); el resto en texto normal, más fácil de leer.
 * - El estado va en palabras y con luz de color, nunca solo con color.
 * Las paletas giran al aparecer y cuando cambia un dato; con prefers-reduced-motion se muestran
 * quietas. El tablero es decorativo para lectores de pantalla: la misma información va en una
 * tabla oculta visualmente.
 */

const irA = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });
const DIA = 24 * 60;
// Filas visibles según el alto de la pantalla, para que el tablero quepa entero
const filasParaAlto = () => (typeof window === 'undefined' ? 4 : window.innerHeight >= 1000 ? 5 : window.innerHeight >= 780 ? 4 : 3);
const SIMBOLOS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:';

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

/** 17:05 -> { hora: "5:05", sufijo: "PM" } */
const hora12 = (minutos: number) => {
  const h = Math.floor(minutos / 60) % 24;
  return { hora: `${h % 12 === 0 ? 12 : h % 12}:${String(minutos % 60).padStart(2, '0')}`, sufijo: h < 12 ? 'AM' : 'PM' };
};
const horaTexto = (minutos: number) => { const { hora, sufijo } = hora12(minutos); return `${hora} ${sufijo}`; };
const duracion = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};
const mayusculas = (texto: string) => texto.toLocaleUpperCase('es-CO');

const quieto = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Texto en paletas: cada letra gira por símbolos al azar hasta caer en la correcta. Una paleta por letra, sin relleno. */
function Paletas({ texto, activo, retraso = 0 }: { texto: string; activo: boolean; retraso?: number }) {
  const objetivo = mayusculas(texto);
  const largo = objetivo.length;
  const [mostrado, setMostrado] = useState(() => (quieto() ? objetivo : ' '.repeat(largo)));
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    if (!activo) return;
    if (quieto()) { setMostrado(objetivo); return; }
    let tick = 0;
    let id = 0;
    setMostrado((actual) => actual.padEnd(largo, ' ').slice(0, largo));
    const inicio = window.setTimeout(() => {
      id = window.setInterval(() => {
        tick += 1;
        setPaso(tick);
        setMostrado((actual) =>
          [...objetivo].map((letra, i) => {
            if (actual[i] === letra || letra === ' ') return letra;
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
    <span className="inline-flex gap-[2px] whitespace-nowrap" aria-hidden="true">
      {[...mostrado.padEnd(largo, ' ').slice(0, largo)].map((letra, i) =>
        objetivo[i] === ' ' ? (
          <span key={i} className="paleta-espacio" />
        ) : (
          <span key={`${i}-${letra === objetivo[i] ? 'ok' : paso}`} className={`paleta ${letra !== objetivo[i] ? 'paleta-gira' : ''}`}>
            {letra === ' ' ? ' ' : letra}
          </span>
        ),
      )}
    </span>
  );
}

type Clase = { idSede: number; sede: string; aula: string; estilo: string; nivel: string; edadMin: number | null; edadMax: number | null; inicio: number; fin: number; cupos: number | null };
type Tipo = 'curso' | 'pronto' | 'luego' | 'fin';

const LEYENDA: { tipo: Tipo; texto: string }[] = [
  { tipo: 'curso', texto: 'En curso' },
  { tipo: 'pronto', texto: 'Empieza en menos de una hora' },
  { tipo: 'luego', texto: 'Más tarde hoy' },
];

const aClase = (c: ClasePublica): Clase => ({
  idSede: c.idSede, sede: c.sede, aula: c.aula, estilo: c.estilo, nivel: c.nivel, edadMin: c.edadMin, edadMax: c.edadMax,
  inicio: aMinutos(c.horaInicio), fin: aMinutos(c.horaFin), cupos: c.cuposLibres,
});

export default function HorariosPorSede() {
  const { t } = useIdioma();
  const [sedes, setSedes] = useState<SedePublica[] | null>(null);
  const [clases, setClases] = useState<Clase[] | null>(null);
  const [filtro, setFiltro] = useState<number | null>(null);
  const [visible, setVisible] = useState(false);
  const tablero = useRef<HTMLDivElement>(null);
  const { minutos, fecha } = useAhora();
  const [FILAS, setFilas] = useState(filasParaAlto);
  useEffect(() => {
    const alCambiar = () => setFilas(filasParaAlto());
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, []);

  useEffect(() => {
    sitioPublico.sedes().then(setSedes).catch(() => setSedes([]));
  }, []);

  // Clases de hoy con estilo, nivel y cupos. Si la API aún no tiene /clases, se usan las franjas ocupadas.
  useEffect(() => {
    if (!sedes) return;
    let vigente = true;
    sitioPublico
      .clases(fecha)
      .then((lista) => lista.map(aClase))
      .catch(() =>
        Promise.all(
          sedes.map((s) =>
            sitioPublico
              .disponibilidad(s.idSede, fecha)
              .then((d) => d.aulas.flatMap((a) => a.ocupado.filter((o) => o.motivo === 'Clase').map((o) => ({
                idSede: s.idSede, sede: s.nombre, aula: a.nombre, estilo: 'Clase', nivel: '', edadMin: null, edadMax: null,
                inicio: aMinutos(o.horaInicio), fin: aMinutos(o.horaFin), cupos: null,
              }))))
              .catch(() => [] as Clase[]),
          ),
        ).then((l) => l.flat()),
      )
      .then((lista) => vigente && setClases(lista));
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

  const estadoDe = (c: Clase): { texto: string; tipo: Tipo } => {
    if (minutos >= c.fin) return { texto: t('Terminó'), tipo: 'fin' };
    if (minutos >= c.inicio) return { texto: t('Ahora'), tipo: 'curso' };
    const falta = c.inicio - minutos;
    return falta <= 60 ? { texto: t('En {m} min', { m: falta }), tipo: 'pronto' } : { texto: t('Más tarde'), tipo: 'luego' };
  };

  // Clases del día ya con estado; las de la sede elegida
  const delDia = useMemo(
    () => (clases ?? []).filter((c) => filtro === null || c.idSede === filtro).map((c) => ({ ...c, estado: estadoDe(c) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clases, filtro, minutos, t],
  );
  const pendientes = delDia.filter((c) => c.estado.tipo !== 'fin').sort((a, b) => (a.estado.tipo === 'curso' ? -1 : 0) - (b.estado.tipo === 'curso' ? -1 : 0) || a.inicio - b.inicio);
  const filas = pendientes.slice(0, FILAS);
  const terminadas = delDia.length - pendientes.length;
  const enCurso = pendientes.filter((c) => c.estado.tipo === 'curso').length;
  const proxima = pendientes.find((c) => c.estado.tipo !== 'curso');

  const estadoSede = (s: SedePublica) => {
    if (!s.horaApertura || !s.horaCierre) return null;
    const abre = aMinutos(s.horaApertura);
    const cierra = aMinutos(s.horaCierre);
    const abierta = minutos >= abre && minutos < cierra;
    const faltan = abierta ? cierra - minutos : minutos < abre ? abre - minutos : DIA - minutos + abre;
    return {
      abierta,
      texto: abierta
        ? t('Cierra a las {h}', { h: horaTexto(cierra) })
        : t('Abre a las {h} · en {d}', { h: horaTexto(abre), d: duracion(faltan) }),
    };
  };

  // "Nivel Básico · 8 a 12 años" / "Desde 18 años"
  const paraQuien = (c: Clase) => {
    const edades = c.edadMin && c.edadMax ? t('{a} a {b} años', { a: c.edadMin, b: c.edadMax }) : c.edadMin ? t('Desde {a} años', { a: c.edadMin }) : '';
    return [c.nivel && t('Nivel {n}', { n: c.nivel }), edades].filter(Boolean).join(' · ');
  };
  const cuposTexto = (c: Clase) => (c.cupos === null ? '' : c.cupos === 0 ? t('Cupo lleno') : c.cupos === 1 ? t('Queda 1 cupo') : t('{n} cupos libres', { n: c.cupos }));

  const reloj = hora12(minutos);
  const opciones = [{ id: null as number | null, nombre: t('Todas') }, ...(sedes ?? []).map((s) => ({ id: s.idSede as number | null, nombre: s.nombre }))];

  return (
    <Reveal as="div" delay={100}>
      <div className="mb-[clamp(1rem,2.5dvh,1.75rem)] grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <span className="etiqueta-seccion">(03) {t('Horarios')}</span>
          <h2 id="titulo-horarios-sede" className="titulo-seccion mt-3 text-text">
            <MaskLine>{t('La pista')} <span className="text-blush">{t('hoy')}</span></MaskLine>
          </h2>
        </div>

        {/* Reloj en paletas y estado de cada sede, dicho en palabras */}
        <div className="flex flex-col gap-3 lg:items-end">
          <div className="flex items-center gap-4">
            <span className="text-right font-condensed text-xs font-semibold uppercase leading-tight tracking-[0.2em] text-text-muted">
              {t('Hora')}<br />{t('Colombia')}
            </span>
            <span className="tablero flex items-center gap-2 rounded-xl px-2.5 py-2 text-[clamp(1.6rem,4dvh,2.25rem)]">
              <Paletas texto={reloj.hora} activo={visible} />
              <span className="font-condensed text-[0.55em] font-bold tracking-wider text-white/80">{reloj.sufijo}</span>
            </span>
          </div>
          <ul className="flex flex-wrap gap-2 lg:justify-end">
            {(sedes ?? []).map((s) => {
              const e = estadoSede(s);
              return (
                <li key={s.idSede} className="flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 font-body text-[0.95rem] text-text-soft">
                  <span className={`h-2.5 w-2.5 rounded-full ${e?.abierta ? 'bg-emerald-500 motion-safe:animate-pulse' : 'bg-text-muted'}`} aria-hidden="true" />
                  <strong className="font-condensed text-[0.95rem] font-bold uppercase tracking-wider text-text">{s.nombre}</strong>
                  {e ? <span><span className="font-semibold text-text">{t(e.abierta ? 'Abierta' : 'Cerrada')}</span> · {e.texto}</span> : <span>{t('Consulta el horario en la sede.')}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Tablero */}
      <div ref={tablero} className="tablero rounded-[1.75rem] p-[clamp(0.9rem,2.2dvh,1.6rem)] text-[clamp(1rem,min(2.2vw,2.4dvh),1.45rem)]">
        {/* Barra superior: filtro por sede y resumen del día */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1">
          <div role="group" aria-label={t('Filtrar por sede')} className="flex w-full gap-1 rounded-full bg-white/[0.06] p-1 sm:w-auto">
            {opciones.map((o) => (
              <button
                key={o.nombre}
                type="button"
                onClick={() => setFiltro(o.id)}
                aria-pressed={filtro === o.id}
                className={`flex-1 cursor-pointer rounded-full px-2 py-1.5 font-condensed text-xs sm:flex-none sm:px-4 sm:text-sm font-semibold uppercase tracking-[0.14em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${filtro === o.id ? 'bg-white text-purple-900' : 'text-white/75 hover:text-white'}`}
              >
                {o.nombre}
              </button>
            ))}
          </div>
          <p className="font-body text-sm text-white/80" aria-live="polite">
            {clases === null ? t('Cargando clases…') : delDia.length === 0 ? t('Hoy no hay clases programadas.') : (
              <>
                <strong className="font-semibold text-white">{delDia.length === 1 ? t('1 clase hoy') : t('{n} clases hoy', { n: delDia.length })}</strong>
                {enCurso > 0 && <> · {t('{n} en curso', { n: enCurso })}</>}
                {proxima && <> · {t('Próxima: {estilo} a las {h}', { estilo: proxima.estilo, h: horaTexto(proxima.inicio) })}</>}
              </>
            )}
          </p>
        </div>

        <div className="tablero-cuerpo">
          <div className="tablero-fila tablero-cabeza" aria-hidden="true">
            <span>{t('Hora')}</span><span>{t('Clase')}</span><span className="tf-cab-sede">{t('Sede')}</span><span className="tf-cab-cupos">{t('Cupos')}</span><span>{t('Estado')}</span>
          </div>
          {clases === null ? (
            <div className="col-span-full flex flex-col gap-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />)}</div>
          ) : filas.length === 0 ? (
            <div className="tablero-fila" aria-hidden="true">
              <span className="col-span-full py-2"><Paletas texto={delDia.length ? t('Clases terminadas') : t('Hoy no hay clases')} activo={visible} /></span>
            </div>
          ) : (
            filas.map((c, i) => {
              const inicio = hora12(c.inicio);
              const fin = hora12(c.fin);
              return (
                <div key={`${c.idSede}-${c.aula}-${c.inicio}`} className="tablero-fila" data-estado={c.estado.tipo} aria-hidden="true">
                  <span className="tf-hora">
                    <span className="flex items-baseline gap-1.5">
                      <Paletas texto={inicio.hora} activo={visible} retraso={i * 140} />
                      <span className="font-condensed text-[0.6em] font-bold tracking-wider text-white/75">{inicio.sufijo}</span>
                    </span>
                    <span className="tf-detalle">{t('hasta las {h}', { h: `${fin.hora} ${fin.sufijo}` })}</span>
                  </span>
                  <span className="tf-clase">
                    <Paletas texto={c.estilo} activo={visible} retraso={i * 140 + 60} />
                    {paraQuien(c) && <span className="tf-detalle">{paraQuien(c)}</span>}
                  </span>
                  <span className="tf-sede">
                    <span className="block font-condensed text-[0.85em] font-bold uppercase tracking-[0.12em] text-white">{c.sede}</span>
                    <span className="tf-detalle">{c.aula}</span>
                  </span>
                  <span className="tf-cupos">
                    {c.cupos !== null && <span className={`tf-cupo ${c.cupos === 0 ? 'tf-cupo-lleno' : ''}`}>{cuposTexto(c)}</span>}
                  </span>
                  <span className="tablero-estado tf-estado">
                    <span className="tablero-luz" />
                    <Paletas texto={c.estado.texto} activo={visible} retraso={i * 140 + 180} />
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Pie: leyenda de colores y cuántas faltan o ya terminaron */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/10 px-1 pt-3 font-body text-sm text-white/75">
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5" aria-hidden="true">
            {LEYENDA.map((l) => (
              <li key={l.tipo} className="flex items-center gap-2" data-estado={l.tipo}>
                <span className="tablero-luz" />
                {t(l.texto)}
              </li>
            ))}
          </ul>
          <span>
            {pendientes.length > FILAS && (pendientes.length - FILAS === 1 ? t('+1 clase más hoy') : t('+{n} clases más hoy', { n: pendientes.length - FILAS }))}
            {pendientes.length > FILAS && terminadas > 0 && ' · '}
            {terminadas > 0 && (terminadas === 1 ? t('1 ya terminó') : t('{n} ya terminaron', { n: terminadas }))}
          </span>
        </div>

        {/* Misma información para lectores de pantalla */}
        <table className="sr-only">
          <caption>{t('Clases de hoy en las sedes')}</caption>
          <thead><tr><th>{t('Hora')}</th><th>{t('Clase')}</th><th>{t('Para quién')}</th><th>{t('Sede')}</th><th>{t('Cupos')}</th><th>{t('Estado')}</th></tr></thead>
          <tbody>
            {pendientes.length === 0 ? (
              <tr><td colSpan={6}>{t('Hoy no hay más clases programadas.')}</td></tr>
            ) : (
              pendientes.map((c) => (
                <tr key={`sr-${c.idSede}-${c.aula}-${c.inicio}`}>
                  <td>{horaTexto(c.inicio)} – {horaTexto(c.fin)}</td><td>{c.estilo}</td><td>{paraQuien(c)}</td>
                  <td>{c.sede}, {c.aula}</td><td>{cuposTexto(c)}</td><td>{c.estado.texto}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-[clamp(0.75rem,2.5dvh,1.5rem)] flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl font-body text-base text-text-soft">{t('Llega 10 minutos antes. Las clases nuevas aparecen aquí apenas la academia las programa.')}</p>
        <div className="flex flex-wrap gap-3">
          <Button size="md" onClick={() => irA('#sedes')}>{t('Ver sedes')}</Button>
          <Button size="md" variant="outline" onClick={() => irA('#preinscripcion')}>{t('Preinscríbete')}</Button>
        </div>
      </div>
    </Reveal>
  );
}
