import { useEffect, useMemo, useState } from "react"
import Button from "@/compartido/ui/Button"
import Reveal, { MaskLine } from "@/compartido/ui/Reveal"
import { useIdioma } from "@/nucleo/i18n/useIdioma"
import {
  aMinutos,
  sitioPublico,
  type SedePublica,
} from "../servicios/sitioPublico"

/*
 * Cierre de «Nuestros estilos»: cada sede como un reloj de 24 horas.
 * - Anillo exterior: el día completo, con marcas por hora.
 * - Arco lila: horario de atención real (sede.hora_apertura / hora_cierre).
 * - Anillo interior: horas en que hoy hay clases en la sede (disponibilidad pública,
 *   sin datos de personas ni grupos).
 * - Manecilla: hora actual de Colombia, con cuenta regresiva para abrir o cerrar.
 * Todo sale de la base de datos; si una consulta falla, el reloj sigue sin las clases.
 */

const irA = (selector: string) =>
  document.querySelector(selector)?.scrollIntoView({ behavior: "smooth" })
const DIA = 24 * 60

function ahoraEnColombia() {
  const partes = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date())
  const v = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "0"
  return {
    minutos: Number(v("hour")) * 60 + Number(v("minute")),
    fecha: `${v("year")}-${v("month")}-${v("day")}`,
  }
}

function useAhora() {
  const [ahora, setAhora] = useState(ahoraEnColombia)
  useEffect(() => {
    const id = window.setInterval(() => setAhora(ahoraEnColombia()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return ahora
}

// Geometría del reloj: 00:00 arriba, en sentido horario
const C = 120
const punto = (minutos: number, radio: number) => {
  const angulo = (minutos / DIA) * 2 * Math.PI - Math.PI / 2
  return [C + radio * Math.cos(angulo), C + radio * Math.sin(angulo)] as const
}
function arco(desde: number, hasta: number, radio: number) {
  const [x1, y1] = punto(desde, radio)
  const [x2, y2] = punto(hasta, radio)
  const grande = (hasta - desde + DIA) % DIA > DIA / 2 ? 1 : 0
  return `M ${x1} ${y1} A ${radio} ${radio} 0 ${grande} 1 ${x2} ${y2}`
}

// Une franjas que se cruzan (varias aulas con clase a la vez cuentan una vez)
function unir(franjas: [number, number][]) {
  const orden = [...franjas].sort((a, b) => a[0] - b[0])
  const res: [number, number][] = []
  for (const [a, b] of orden) {
    const ultima = res[res.length - 1]
    if (ultima && a <= ultima[1]) ultima[1] = Math.max(ultima[1], b)
    else res.push([a, b])
  }
  return res
}

const duracion = (minutos: number) => {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`
}

function RelojSede({
  sede,
  indice,
  ahora,
  fecha,
}: {
  sede: SedePublica
  indice: number
  ahora: number
  fecha: string
}) {
  const { t } = useIdioma()
  const [clases, setClases] = useState<[number, number][]>([])
  const [montado, setMontado] = useState(false)
  const tieneHorario = Boolean(sede.horaApertura && sede.horaCierre)
  const abre = tieneHorario ? aMinutos(sede.horaApertura!) : 0
  const cierra = tieneHorario ? aMinutos(sede.horaCierre!) : 0
  const abierta = tieneHorario && ahora >= abre && ahora < cierra
  const faltan = !tieneHorario
    ? 0
    : abierta
      ? cierra - ahora
      : ahora < abre
        ? abre - ahora
        : DIA - ahora + abre

  useEffect(() => {
    sitioPublico
      .disponibilidad(sede.idSede, fecha)
      .then((d) =>
        setClases(
          unir(
            d.aulas.flatMap((a) =>
              a.ocupado
                .filter((o) => o.motivo === "Clase")
                .map(
                  (o) =>
                    [
                      aMinutos(o.horaInicio),
                      aMinutos(o.horaFin),
                    ] as [number, number],
                ),
            ),
          ),
        ),
      )
      .catch(() => setClases([]))
  }, [sede.idSede, fecha])

  // La manecilla entra girando desde las 00:00 la primera vez
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMontado(true))
    return () => window.cancelAnimationFrame(id)
  }, [])

  const horasClase = clases.reduce((total, [a, b]) => total + (b - a), 0)
  const [xm, ym] = punto(ahora, 92)
  const resumen = tieneHorario
    ? t("{sede}: atiende de {a} a {c}. {estado}. Hoy hay {h} de clases.", {
        sede: sede.nombre,
        a: sede.horaApertura!,
        c: sede.horaCierre!,
        estado: abierta
          ? t("Abierta, cierra en {d}", { d: duracion(faltan) })
          : t("Cerrada, abre en {d}", { d: duracion(faltan) }),
        h: duracion(horasClase),
      })
    : t("{sede}: consulta el horario en la sede.", { sede: sede.nombre })

  return (
    <li className="reloj-sede group relative isolate overflow-hidden rounded-[1.75rem] bg-purple-900 text-white shadow-[0_40px_80px_-50px_rgba(46,34,64,0.9)]">
      {/* Nombre de la sede gigante, en contorno, como cartel */}
      <span
        className="pointer-events-none absolute -bottom-6 -left-2 -z-10 select-none font-display text-[7.5rem] uppercase leading-none text-transparent opacity-25 [-webkit-text-stroke:1px_rgba(180,162,214,0.9)] sm:text-[9rem]"
        aria-hidden="true"
      >
        {sede.nombre}
      </span>
      <span
        className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-purple-400/20 blur-3xl transition-opacity duration-700 group-hover:opacity-100 motion-reduce:transition-none"
        aria-hidden="true"
      />

      <button
        type="button"
        onClick={() => irA("#sedes")}
        aria-label={`${resumen} ${t("Ver sede")}`}
        className="grid w-full gap-6 p-6 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white sm:grid-cols-[1fr_auto] sm:items-center md:p-8"
      >
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-3 font-condensed text-xs font-semibold uppercase tracking-[0.3em] text-white/60">
            <span className="tabular-nums">
              {String(indice + 1).padStart(2, "0")}
            </span>
            <span className="h-px w-8 bg-white/30" aria-hidden="true" />
            {t("Sede")}
          </span>
          <span className="mt-2 font-display text-5xl uppercase leading-[0.9] md:text-6xl">
            {sede.nombre}
          </span>
          {sede.direccion && (
            <span className="mt-2 font-body text-sm text-white/65">
              {sede.direccion}
            </span>
          )}

          {tieneHorario && (
            <span className="mt-6 flex items-baseline gap-3">
              <span className="font-display text-3xl tabular-nums leading-none md:text-4xl">
                {sede.horaApertura}
              </span>
              <span
                className="h-px flex-1 max-w-12 bg-purple-400"
                aria-hidden="true"
              />
              <span className="font-display text-3xl tabular-nums leading-none md:text-4xl">
                {sede.horaCierre}
              </span>
            </span>
          )}
          <span className="mt-2 font-condensed text-xs uppercase tracking-[0.2em] text-white/55">
            {t("Todos los días · hora de Colombia")}
          </span>

          <span className="mt-6 flex flex-wrap items-center gap-2">
            {tieneHorario && (
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-condensed text-xs font-bold uppercase tracking-wider ${
                  abierta
                    ? "bg-white text-purple-900"
                    : "border border-white/30 text-white/80"
                }`}
              >
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  {abierta && (
                    <span className="absolute inset-0 rounded-full bg-purple-700 motion-safe:animate-ping" />
                  )}
                  <span
                    className={`relative h-2 w-2 rounded-full ${
                      abierta ? "bg-purple-700" : "bg-white/50"
                    }`}
                  />
                </span>
                {t(abierta ? "Abierta" : "Cerrada")}
              </span>
            )}
            {horasClase > 0 && (
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1.5 font-condensed text-xs font-semibold uppercase tracking-wider text-white/80">
                <span
                  className="h-1.5 w-3 rounded-full bg-white/80"
                  aria-hidden="true"
                />
                {t("{h} de clases hoy", { h: duracion(horasClase) })}
              </span>
            )}
          </span>
          <span className="mt-6 inline-flex items-center gap-2 font-condensed text-sm font-bold uppercase tracking-[0.2em] text-purple-400 transition-colors group-hover:text-white">
            {t("Ver sede")}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
              />
            </svg>
          </span>
        </span>

        {/* Reloj de 24 horas */}
        <span
          className="relative mx-auto block w-[15rem] max-w-full sm:w-[16.5rem]"
          aria-hidden="true"
        >
          <svg viewBox="0 0 240 240" className="h-auto w-full overflow-visible">
            <defs>
              <filter
                id={`brillo-${sede.idSede}`}
                x="-50%"
                y="-50%"
                width="200%"
                height="200%"
              >
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            {/* Marcas de cada hora; las de 6 en 6 más largas, con su número */}
            {Array.from({ length: 24 }, (_, h) => {
              const mayor = h % 6 === 0
              const [x1, y1] = punto(h * 60, mayor ? 104 : 108)
              const [x2, y2] = punto(h * 60, 114)
              const [xt, yt] = punto(h * 60, 92)
              return (
                <g key={h}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="currentColor"
                    strokeOpacity={mayor ? 0.7 : 0.25}
                    strokeWidth={mayor ? 1.5 : 1}
                    strokeLinecap="round"
                  />
                  {mayor && (
                    <text
                      x={xt}
                      y={yt}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="font-condensed"
                      fontSize="10"
                      letterSpacing="1"
                      fill="currentColor"
                      fillOpacity="0.55"
                    >
                      {String(h).padStart(2, "0")}
                    </text>
                  )}
                </g>
              )
            })}
            {/* Día completo */}
            <circle
              cx={C}
              cy={C}
              r={74}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.12"
              strokeWidth="14"
            />
            {/* Horario de atención */}
            {tieneHorario && (
              <>
                <path
                  d={arco(abre, cierra, 74)}
                  fill="none"
                  stroke="var(--color-purple-400)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  filter={`url(#brillo-${sede.idSede})`}
                  opacity="0.55"
                />
                <path
                  d={arco(abre, cierra, 74)}
                  pathLength={1}
                  fill="none"
                  stroke="var(--color-purple-400)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  className="reloj-arco"
                />
              </>
            )}
            {/* Horas con clases hoy */}
            <circle
              cx={C}
              cy={C}
              r={56}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeWidth="5"
            />
            {clases.map(([a, b], i) => (
              <path
                key={i}
                d={arco(a, b, 56)}
                fill="none"
                stroke="#fff"
                strokeOpacity="0.85"
                strokeWidth="5"
                strokeLinecap="round"
              />
            ))}
            {/* Manecilla de la hora actual */}
            <g
              className="origin-center transition-transform duration-[1400ms] ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none"
              style={{
                transform: `rotate(${montado ? 0 : -(ahora / DIA) * 360}deg)`,
                transformOrigin: "120px 120px",
              }}
            >
              <line
                x1={C}
                y1={C}
                x2={xm}
                y2={ym}
                stroke="#fff"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx={xm} cy={ym} r="5" fill="#fff" />
              <circle
                cx={xm}
                cy={ym}
                r="11"
                fill="#fff"
                opacity="0.18"
                className="motion-safe:animate-pulse"
              />
            </g>
            <circle cx={C} cy={C} r="3.5" fill="#fff" />
          </svg>
          {/* Cuenta regresiva en el centro */}
          {tieneHorario && (
            <span className="absolute inset-0 grid place-items-center">
              <span className="mt-16 flex flex-col items-center rounded-full bg-purple-900/80 px-3 py-1 backdrop-blur-sm">
                <span className="font-condensed text-[10px] font-semibold uppercase tracking-[0.25em] text-white/60">
                  {t(abierta ? "Cierra en" : "Abre en")}
                </span>
                <span className="font-display text-lg leading-tight tabular-nums">
                  {duracion(faltan)}
                </span>
              </span>
            </span>
          )}
        </span>
      </button>
    </li>
  )
}

export default function HorariosPorSede({ estilos }: { estilos: string[] }) {
  const { t } = useIdioma()
  const [sedes, setSedes] = useState<SedePublica[] | null>(null)
  const { minutos, fecha } = useAhora()
  const reloj = useMemo(
    () =>
      `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`,
    [minutos],
  )

  useEffect(() => {
    sitioPublico
      .sedes()
      .then(setSedes)
      .catch(() => setSedes([]))
  }, [])

  return (
    <Reveal as="div" delay={100} className="mt-16">
      <section
        aria-labelledby="titulo-horarios-sede"
        className="grid gap-10 rounded-[2rem] border border-border bg-surface p-6 md:p-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:p-12"
      >
        <div className="flex flex-col">
          <span className="inline-flex items-center gap-3 font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-accent">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inset-0 rounded-full bg-accent/50 motion-safe:animate-ping" />
              <span className="relative h-2.5 w-2.5 rounded-full bg-accent" />
            </span>
            {t("Horarios en vivo")} ·{" "}
            <span className="tabular-nums text-text">{reloj}</span>
          </span>
          <h3
            id="titulo-horarios-sede"
            className="display mt-4 text-[clamp(2.75rem,5.5vw,4.75rem)] text-text"
          >
            <MaskLine>{t("Cada sede,")}</MaskLine>
            <MaskLine delay={120}>
              <span className="text-blush">{t("su reloj")}</span>
            </MaskLine>
          </h3>
          <p className="mt-5 max-w-md font-body text-text-soft">
            {t(
              "El arco lila es el horario de atención; la línea blanca, las horas en que hoy suena música en la pista. La manecilla es la hora de Colombia.",
            )}
          </p>

          <dl className="mt-8 grid max-w-sm grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 font-body text-sm text-text-soft">
            <dt>
              <span
                className="block h-2.5 w-8 rounded-full bg-purple-400"
                aria-hidden="true"
              />
              <span className="sr-only">{t("Arco lila")}</span>
            </dt>
            <dd>{t("Horario de atención")}</dd>
            <dt>
              <span
                className="flex h-3.5 w-8 items-center justify-center rounded-full bg-purple-900 dark:bg-transparent"
                aria-hidden="true"
              >
                <span className="block h-1 w-5 rounded-full bg-white dark:w-8 dark:h-1.5" />
              </span>
              <span className="sr-only">{t("Línea")}</span>
            </dt>
            <dd>{t("Clases de hoy")}</dd>
          </dl>

          <ul className="mt-8 flex flex-wrap gap-2" aria-label={t("Estilos")}>
            {estilos.map((nombre) => (
              <li
                key={nombre}
                className="rounded-full border border-border px-3 py-1 font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft"
              >
                {t(nombre)}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-wrap gap-3 lg:mt-auto lg:pt-10">
            <Button size="md" onClick={() => irA("#sedes")}>
              {t("Ver sedes")}
            </Button>
            <Button
              size="md"
              variant="outline"
              onClick={() => irA("#preinscripcion")}
            >
              {t("Preinscríbete")}
            </Button>
          </div>
        </div>

        <ul
          className="grid gap-5"
          aria-label={t("Horario de atención por sede")}
        >
          {sedes === null ? (
            [0, 1].map((i) => (
              <li key={i}>
                <div className="esqueleto h-80 rounded-[1.75rem]" />
              </li>
            ))
          ) : sedes.length === 0 ? (
            <li className="rounded-2xl border border-border p-6 font-body text-text-soft">
              {t("Consulta el horario directamente en tu sede.")}
            </li>
          ) : (
            sedes.map((sede, i) => (
              <RelojSede
                key={sede.idSede}
                sede={sede}
                indice={i}
                ahora={minutos}
                fecha={fecha}
              />
            ))
          )}
        </ul>
      </section>
    </Reveal>
  )
}
