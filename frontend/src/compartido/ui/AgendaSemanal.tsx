import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { mensajeError } from "@/compartido/api/recursos"

/*
 * Agenda de una semana (lunes a domingo) como calendario por horas: cada actividad ocupa
 * el alto de su duración y las que coinciden se ponen lado a lado. La usan la Agenda de
 * programas de formación, la Agenda de instructores y el portal del instructor.
 * En pantallas pequeñas se ve un día a la vez, como lista.
 */

export type TipoEvento = "Clase" | "Casting" | "Taller"

export interface EventoAgenda {
  tipo: TipoEvento
  idReferencia: number
  titulo: string
  fecha: string
  hora_inicio: string
  hora_fin: string
  idSede?: number | null
  sede: string | null
  idAula: number | null
  idInstructor?: number | null
  instructor: string | null
  detalle: string | null
  estado: string | null
}

const TIPOS: TipoEvento[] = ["Clase", "Casting", "Taller"]
const PLURAL: Record<TipoEvento, string> = { Clase: "Clases", Casting: "Castings", Taller: "Talleres" }

// Un tono de la marca por tipo (acento, blush y mist), mezclado con la superficie para
// que el texto siga legible en claro y en oscuro
const BLOQUE: Record<TipoEvento, string> = {
  Clase: "border-accent bg-[color-mix(in_srgb,var(--color-accent)_14%,var(--color-surface))] hover:bg-[color-mix(in_srgb,var(--color-accent)_24%,var(--color-surface))]",
  Casting: "border-blush bg-[color-mix(in_srgb,var(--color-blush)_14%,var(--color-surface))] hover:bg-[color-mix(in_srgb,var(--color-blush)_24%,var(--color-surface))]",
  Taller: "border-mist bg-[color-mix(in_srgb,var(--color-mist)_16%,var(--color-surface))] hover:bg-[color-mix(in_srgb,var(--color-mist)_26%,var(--color-surface))]",
}
const PUNTO: Record<TipoEvento, string> = { Clase: "bg-accent", Casting: "bg-blush", Taller: "bg-mist" }

const HORA_PX = 60 // alto de una hora en el calendario
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]

// Fechas en UTC para que el día no cambie con la zona horaria del navegador
const aTexto = (fecha: Date) => fecha.toISOString().slice(0, 10)
const desdeTexto = (texto: string) => new Date(`${texto}T00:00:00Z`)
export function lunesDe(texto: string): string {
  const fecha = desdeTexto(texto)
  fecha.setUTCDate(fecha.getUTCDate() - ((fecha.getUTCDay() + 6) % 7))
  return aTexto(fecha)
}
export const sumarDias = (texto: string, dias: number) => {
  const fecha = desdeTexto(texto)
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return aTexto(fecha)
}
const ahoraColombia = () => new Date(Date.now() - 5 * 3600 * 1000)
export const hoyColombia = () => ahoraColombia().toISOString().slice(0, 10)
const formato = (opciones: Intl.DateTimeFormatOptions) => (texto: string) =>
  new Intl.DateTimeFormat(tr("es-CO"), { ...opciones, timeZone: "UTC" }).format(desdeTexto(texto))
const diaMes = formato({ day: "numeric", month: "short" })
const fechaLarga = formato({ weekday: "long", day: "numeric", month: "long" })

export const minutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number)
  return h * 60 + (m || 0)
}
const hhmm = (hora: string) => hora.slice(0, 5)
export const duracionHoras = (e: EventoAgenda) => (minutos(e.hora_fin) - minutos(e.hora_inicio)) / 60
const textoHoras = (horas: number) => `${Number.isInteger(horas) ? horas : horas.toFixed(1)} h`
const lugar = (e: EventoAgenda) =>
  [e.sede, e.idAula ? `${tr("Aula")} ${e.idAula}` : null].filter(Boolean).join(" · ")
const claveEvento = (e: EventoAgenda) => `${e.tipo}-${e.idReferencia}-${e.fecha}-${e.hora_inicio}`

// Reparte en columnas las actividades que se cruzan en un mismo día
function ubicar(eventos: EventoAgenda[]) {
  const orden = [...eventos].sort((a, b) => minutos(a.hora_inicio) - minutos(b.hora_inicio) || minutos(b.hora_fin) - minutos(a.hora_fin))
  const resultado: { evento: EventoAgenda; columna: number; columnas: number }[] = []
  let grupo: { evento: EventoAgenda; columna: number }[] = []
  let finGrupo = -1
  const cerrar = () => {
    const columnas = Math.max(1, ...grupo.map((g) => g.columna + 1))
    grupo.forEach((g) => resultado.push({ ...g, columnas }))
    grupo = []
  }
  for (const evento of orden) {
    const inicio = minutos(evento.hora_inicio)
    if (grupo.length && inicio >= finGrupo) cerrar()
    const ocupadas = new Set(grupo.filter((g) => minutos(g.evento.hora_fin) > inicio).map((g) => g.columna))
    let columna = 0
    while (ocupadas.has(columna)) columna++
    grupo.push({ evento, columna })
    finGrupo = Math.max(finGrupo, minutos(evento.hora_fin))
  }
  cerrar()
  return resultado
}

interface Props {
  // Carga los eventos de la semana que empieza en `desde` (lunes, YYYY-MM-DD)
  cargar: (desde: string) => Promise<EventoAgenda[]>
  // Cambia el valor para volver a cargar (p. ej. al elegir otra sede)
  recargar?: unknown
  // Muestra solo una parte de lo cargado (p. ej. un instructor) sin volver a pedirlo
  filtro?: (e: EventoAgenda) => boolean
  // Avisa lo cargado en la semana (p. ej. para contar horas por instructor)
  alCargar?: (eventos: EventoAgenda[], desde: string) => void
  // Oculta el instructor en las tarjetas cuando toda la agenda es de uno solo
  ocultarInstructor?: boolean
  textoVacio?: string
  // Contenido extra a la derecha de la barra (p. ej. un resumen)
  extra?: ReactNode
}

export default function AgendaSemanal({ cargar, recargar, filtro, alCargar, ocultarInstructor, textoVacio, extra }: Props) {
  const hoy = hoyColombia()
  const [desde, setDesde] = useState(() => lunesDe(hoy))
  const [todos, setTodos] = useState<EventoAgenda[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tiposVisibles, setTiposVisibles] = useState<Set<TipoEvento>>(() => new Set(TIPOS))
  const [diaMovil, setDiaMovil] = useState(() => Math.min(6, Math.max(0, (desdeTexto(hoy).getUTCDay() + 6) % 7)))
  const [elegido, setElegido] = useState<EventoAgenda | null>(null)
  const [ahora, setAhora] = useState(() => ahoraColombia())

  const traer = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const datos = (await cargar(desde)).map((e) => ({ ...e, fecha: String(e.fecha).slice(0, 10) }))
      setTodos(datos)
      alCargar?.(datos, desde)
    } catch (e) {
      setError(mensajeError(e))
      setTodos([])
    } finally {
      setCargando(false)
    }
    // alCargar se omite a propósito: es un aviso, no debe volver a cargar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargar, desde])

  useEffect(() => {
    traer()
  }, [traer, recargar])

  // La línea de "ahora" se mueve cada minuto
  useEffect(() => {
    const reloj = window.setInterval(() => setAhora(ahoraColombia()), 60_000)
    return () => window.clearInterval(reloj)
  }, [])

  useEffect(() => {
    if (!elegido) return
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && setElegido(null)
    window.addEventListener("keydown", cerrar)
    return () => window.removeEventListener("keydown", cerrar)
  }, [elegido])

  const deLaVista = useMemo(() => (filtro ? todos.filter(filtro) : todos), [todos, filtro])
  const eventos = useMemo(() => deLaVista.filter((e) => tiposVisibles.has(e.tipo)), [deLaVista, tiposVisibles])
  const dias = DIAS.map((nombre, i) => {
    const fecha = sumarDias(desde, i)
    return { nombre, fecha, eventos: eventos.filter((e) => e.fecha === fecha) }
  })

  // Rango de horas: una hora antes de la primera actividad y una después de la última
  // (mínimo 8 horas visibles); sin actividades, de 8:00 a 20:00
  const primera = eventos.length ? Math.min(...eventos.map((e) => Math.floor(minutos(e.hora_inicio) / 60))) : 9
  const ultima = eventos.length ? Math.max(...eventos.map((e) => Math.ceil(minutos(e.hora_fin) / 60))) : 19
  const desdeHora = Math.max(0, Math.min(primera - 1, ultima + 1 - 8))
  const hastaHora = Math.min(24, Math.max(ultima + 1, desdeHora + 8))
  const horas = Array.from({ length: hastaHora - desdeHora }, (_, i) => desdeHora + i)
  const alto = (hastaHora - desdeHora) * HORA_PX

  const cuenta = (tipo: TipoEvento) => deLaVista.filter((e) => e.tipo === tipo).length
  const horasSemana = eventos.reduce((total, e) => total + duracionHoras(e), 0)
  const minutoAhora = ahora.getUTCHours() * 60 + ahora.getUTCMinutes()
  const semanaActual = desde === lunesDe(hoy)

  const alternarTipo = (tipo: TipoEvento) =>
    setTiposVisibles((actual) => {
      const nuevo = new Set(actual)
      if (nuevo.has(tipo) && nuevo.size > 1) nuevo.delete(tipo)
      else nuevo.add(tipo)
      return nuevo
    })

  const moverSemana = (dias: number) => setDesde((actual) => sumarDias(actual, dias))
  const botonIcono =
    "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full lg:h-9 lg:w-9 border border-border text-text-soft transition-colors hover:border-accent hover:text-text disabled:opacity-40"
  const hasta = sumarDias(desde, 6)
  const anio = desdeTexto(hasta).getUTCFullYear()
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7)
  const rango = mismoMes ? `${desdeTexto(desde).getUTCDate()} – ${diaMes(hasta)}` : `${diaMes(desde)} – ${diaMes(hasta)}`

  return (
    <section aria-label={tr("Agenda de la semana")} className="flex flex-col gap-4">
      {/* Barra: semana, filtros por tipo y resumen */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <button type="button" className={botonIcono} onClick={() => moverSemana(-7)} aria-label={tr("Semana anterior")}>
            <Flecha izquierda />
          </button>
          <button type="button" className={botonIcono} onClick={() => moverSemana(7)} aria-label={tr("Semana siguiente")}>
            <Flecha />
          </button>
          <button
            type="button"
            onClick={() => setDesde(lunesDe(hoy))}
            disabled={semanaActual}
            className="ml-1 inline-flex h-11 items-center rounded-full border lg:h-9 border-border px-4 font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft transition-colors hover:border-accent hover:text-text disabled:cursor-default disabled:opacity-40 disabled:hover:border-border"
          >
            {tr("Hoy")}
          </button>
          <h2 className="ml-2 whitespace-nowrap font-condensed text-lg font-bold uppercase tracking-wide text-text" aria-live="polite">
            {rango} <span className="font-semibold text-text-muted">{anio}</span>
          </h2>
        </div>

        <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:p-0">
          <ul className="flex shrink-0 gap-2" aria-label={tr("Mostrar por tipo")}>
            {TIPOS.map((tipo) => {
              const activo = tiposVisibles.has(tipo)
              return (
                <li key={tipo}>
                  <button
                    type="button"
                    aria-pressed={activo}
                    onClick={() => alternarTipo(tipo)}
                    className={`inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 lg:h-9 font-body text-sm transition-colors ${
                      activo ? "border-border bg-surface-alt text-text" : "border-dashed border-border text-text-muted line-through decoration-1"
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${PUNTO[tipo]} ${activo ? "" : "opacity-40"}`} aria-hidden="true" />
                    {tr(PLURAL[tipo])}
                    <span className="font-condensed text-xs font-bold text-text-muted">{cuenta(tipo)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-accent lg:h-9 px-3.5 font-condensed text-xs font-bold uppercase tracking-wider text-on-accent">
            {textoHoras(horasSemana)} {tr("en la semana")}
          </p>
          {extra}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-2xl border border-red-400/30 bg-red-400/10 p-4 font-body text-sm text-red-600 dark:text-red-300">{error}</p>
      ) : (
        <>
          {/* Escritorio: calendario por horas */}
          <div className={`relative hidden overflow-hidden rounded-2xl border border-border bg-surface lg:block ${cargando ? "opacity-60" : ""}`} aria-busy={cargando}>
            <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b border-border">
              <span aria-hidden="true" />
              {dias.map((dia) => {
                const esHoy = dia.fecha === hoy
                return (
                  <div key={dia.fecha} className={`flex items-center gap-2 border-l border-border px-3 py-2.5 ${esHoy ? "bg-accent/5" : ""}`}>
                    <span className={`flex h-9 w-9 items-center justify-center rounded-full font-condensed text-lg font-bold ${esHoy ? "bg-accent text-on-accent" : "text-text"}`}>
                      {desdeTexto(dia.fecha).getUTCDate()}
                    </span>
                    <span className="flex flex-col leading-tight">
                      <span className={`font-condensed text-xs font-bold uppercase tracking-wider ${esHoy ? "text-accent" : "text-text"}`}>{tr(dia.nombre)}</span>
                      <span className="font-body text-[11px] text-text-muted">
                        {dia.eventos.length ? `${dia.eventos.length} ${tr(dia.eventos.length === 1 ? "actividad" : "actividades")}` : tr("Libre")}
                      </span>
                    </span>
                  </div>
                )
              })}
            </div>

            <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]" style={{ height: alto }}>
              {/* Horas */}
              <div className="relative">
                {horas.map((h, i) => (
                  <span key={h} className="absolute right-2 -translate-y-1/2 font-condensed text-[11px] font-semibold text-text-muted" style={{ top: i * HORA_PX }}>
                    {i === 0 ? "" : `${String(h).padStart(2, "0")}:00`}
                  </span>
                ))}
              </div>

              {dias.map((dia) => {
                const esHoy = dia.fecha === hoy
                const ahoraVisible = esHoy && minutoAhora >= desdeHora * 60 && minutoAhora <= hastaHora * 60
                return (
                  <div key={dia.fecha} className={`relative border-l border-border ${esHoy ? "bg-accent/5" : ""}`}>
                    {horas.map((h, i) => (
                      <span key={h} aria-hidden="true" className="absolute inset-x-0 border-t border-border/60" style={{ top: i * HORA_PX }} />
                    ))}
                    {ubicar(dia.eventos).map(({ evento: e, columna, columnas }) => {
                      const top = ((minutos(e.hora_inicio) - desdeHora * 60) / 60) * HORA_PX
                      const altura = Math.max(26, ((minutos(e.hora_fin) - minutos(e.hora_inicio)) / 60) * HORA_PX - 3)
                      const corto = altura < 54
                      return (
                        <button
                          key={claveEvento(e)}
                          type="button"
                          onClick={() => setElegido(e)}
                          title={`${hhmm(e.hora_inicio)}–${hhmm(e.hora_fin)} · ${e.titulo}`}
                          className={`absolute overflow-hidden rounded-lg border-l-[3px] px-2 py-1 text-left shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${BLOQUE[e.tipo]}`}
                          style={{
                            top: top + 1,
                            height: altura,
                            left: `calc(${(columna / columnas) * 100}% + 3px)`,
                            width: `calc(${100 / columnas}% - 6px)`,
                          }}
                        >
                          <p className="truncate font-condensed text-[11px] font-bold tracking-wide text-text-soft">
                            {hhmm(e.hora_inicio)}–{hhmm(e.hora_fin)}
                            {corto && <span className="font-body font-semibold text-text"> {e.titulo}</span>}
                          </p>
                          {!corto && (
                            <>
                              <p className="line-clamp-2 font-body text-[13px] font-semibold leading-tight text-text hyphens-auto [overflow-wrap:anywhere]">{e.titulo}</p>
                              <p className="mt-0.5 truncate font-body text-[11px] text-text-soft">
                                {[lugar(e), ocultarInstructor ? null : e.instructor].filter(Boolean).join(" · ")}
                              </p>
                            </>
                          )}
                        </button>
                      )
                    })}
                    {ahoraVisible && (
                      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: ((minutoAhora - desdeHora * 60) / 60) * HORA_PX }}>
                        <span className="-ml-1 h-2.5 w-2.5 rounded-full bg-text" />
                        <span className="h-0.5 flex-1 bg-text" />
                      </span>
                    )}
                  </div>
                )
              })}
            </div>

            {!cargando && eventos.length === 0 && (
              <div className="pointer-events-none absolute inset-0 top-16 flex items-start justify-center pt-24">
                <p className="rounded-full border border-border bg-surface px-5 py-2.5 font-body text-sm text-text-soft shadow-sm">
                  {tr(textoVacio ?? "No hay actividades esta semana.")}
                </p>
              </div>
            )}
          </div>

          {/* Móvil: un día a la vez */}
          <div className="flex flex-col gap-3 lg:hidden">
            <div className="grid grid-cols-7 gap-1 rounded-2xl border border-border bg-surface p-1.5" role="tablist" aria-label={tr("Día")}>
              {dias.map((dia, i) => {
                const activo = i === diaMovil
                return (
                  <button
                    key={dia.fecha}
                    type="button"
                    role="tab"
                    aria-selected={activo}
                    onClick={() => setDiaMovil(i)}
                    className={`flex flex-col items-center gap-0.5 rounded-xl py-2 transition-colors ${activo ? "bg-accent text-on-accent" : dia.fecha === hoy ? "text-accent" : "text-text-soft"}`}
                  >
                    <span className="font-condensed text-[11px] font-bold uppercase">{tr(dia.nombre).slice(0, 3)}</span>
                    <span className="font-condensed text-base font-bold">{desdeTexto(dia.fecha).getUTCDate()}</span>
                    <span className={`h-1.5 w-1.5 rounded-full ${dia.eventos.length ? (activo ? "bg-on-accent" : "bg-accent") : "bg-transparent"}`} aria-hidden="true" />
                  </button>
                )
              })}
            </div>
            <p className="px-1 font-condensed text-sm font-bold uppercase tracking-wider text-text first-letter:uppercase">{fechaLarga(dias[diaMovil].fecha)}</p>
            {cargando ? (
              <div className="esqueleto h-20 rounded-2xl" />
            ) : dias[diaMovil].eventos.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-6 text-center font-body text-sm text-text-muted">{tr("Sin actividades este día.")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {[...dias[diaMovil].eventos]
                  .sort((a, b) => minutos(a.hora_inicio) - minutos(b.hora_inicio))
                  .map((e) => (
                    <li key={claveEvento(e)}>
                      <button type="button" onClick={() => setElegido(e)} className={`flex w-full gap-3 rounded-xl border-l-4 p-3 text-left ${BLOQUE[e.tipo]}`}>
                        <span className="flex w-12 shrink-0 flex-col font-condensed text-sm font-bold text-text">
                          {hhmm(e.hora_inicio)}
                          <span className="text-xs font-semibold text-text-muted">{hhmm(e.hora_fin)}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="block font-body text-sm font-semibold text-text">{e.titulo}</span>
                          <span className="block font-body text-xs text-text-soft">
                            {[lugar(e), ocultarInstructor ? null : e.instructor].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </>
      )}

      {elegido && <DetalleEvento evento={elegido} onCerrar={() => setElegido(null)} />}
    </section>
  )
}

function Flecha({ izquierda = false }: { izquierda?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={`h-4 w-4 ${izquierda ? "rotate-180" : ""}`} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  )
}

// Panel lateral con todo el detalle de una actividad
function DetalleEvento({ evento: e, onCerrar }: { evento: EventoAgenda; onCerrar: () => void }) {
  const filas: [string, string | null][] = [
    ["Fecha", fechaLarga(e.fecha)],
    ["Horario", `${hhmm(e.hora_inicio)} – ${hhmm(e.hora_fin)} (${textoHoras(duracionHoras(e))})`],
    ["Lugar", lugar(e) || null],
    ["Instructor", e.instructor],
    [e.tipo === "Clase" ? "Estilo y nivel" : "Estilo", e.detalle],
    ["Estado", e.estado],
  ]
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="detalle-evento-titulo">
      <button type="button" className="animar-fondo absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCerrar} aria-label={tr("Cerrar")} />
      <aside className="animar-panel relative flex h-full w-full max-w-sm flex-col gap-5 overflow-y-auto border-l border-border bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface-alt px-3 py-1 font-condensed text-xs font-bold uppercase tracking-wider text-text-soft">
            <span className={`h-2.5 w-2.5 rounded-full ${PUNTO[e.tipo]}`} aria-hidden="true" />
            {tr(e.tipo)}
          </span>
          <button type="button" onClick={onCerrar} className="inline-flex h-11 w-11 items-center justify-center rounded-full text-text-soft hover:bg-surface-alt hover:text-text" aria-label={tr("Cerrar")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <h3 id="detalle-evento-titulo" className="font-body text-xl font-bold leading-snug text-text">{e.titulo}</h3>
        <dl className="flex flex-col gap-3">
          {filas
            .filter(([, valor]) => valor)
            .map(([etiqueta, valor]) => (
              <div key={etiqueta} className="flex flex-col gap-0.5 border-b border-border pb-3 last:border-0">
                <dt className="font-condensed text-[11px] font-bold uppercase tracking-wider text-text-muted">{tr(etiqueta)}</dt>
                <dd className="font-body text-sm text-text first-letter:uppercase">{valor}</dd>
              </div>
            ))}
        </dl>
      </aside>
    </div>
  )
}
