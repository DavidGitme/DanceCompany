import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useState } from "react"
import { mensajeError } from "@/compartido/api/recursos"

/*
 * Agenda de una semana (lunes a domingo): clases de los grupos, castings y sesiones de
 * taller. La usan la Agenda de programas de formación, la Agenda de instructores y el
 * portal del instructor. En escritorio muestra siete columnas; en móvil, un día debajo de otro.
 */

export interface EventoAgenda {
  tipo: "Clase" | "Casting" | "Taller"
  idReferencia: number
  titulo: string
  fecha: string
  hora_inicio: string
  hora_fin: string
  sede: string | null
  idAula: number | null
  instructor: string | null
  detalle: string | null
  estado: string | null
}

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]

// Colores por tipo (tokens del tema; legibles en claro y oscuro)
const TONO: Record<EventoAgenda["tipo"], string> = {
  Clase: "border-accent/40 bg-accent/10",
  Casting: "border-amber-500/40 bg-amber-500/10",
  Taller: "border-emerald-500/40 bg-emerald-500/10",
}
const PUNTO: Record<EventoAgenda["tipo"], string> = {
  Clase: "bg-accent",
  Casting: "bg-amber-500",
  Taller: "bg-emerald-500",
}

// Fechas en UTC para que el día no cambie con la zona horaria del navegador
const aTexto = (fecha: Date) => fecha.toISOString().slice(0, 10)
const desdeTexto = (texto: string) => new Date(`${texto}T00:00:00Z`)
export function lunesDe(texto: string): string {
  const fecha = desdeTexto(texto)
  const dia = (fecha.getUTCDay() + 6) % 7 // 0 = lunes
  fecha.setUTCDate(fecha.getUTCDate() - dia)
  return aTexto(fecha)
}
const sumarDias = (texto: string, dias: number) => {
  const fecha = desdeTexto(texto)
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return aTexto(fecha)
}
const hoyColombia = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)
const etiquetaDia = (texto: string) =>
  new Intl.DateTimeFormat(tr("es-CO"), { day: "numeric", month: "short", timeZone: "UTC" }).format(desdeTexto(texto))

interface Props {
  // Carga los eventos de la semana que empieza en `desde` (lunes, YYYY-MM-DD)
  cargar: (desde: string) => Promise<EventoAgenda[]>
  // Cambia el valor para volver a cargar (p. ej. al elegir otra sede o instructor)
  recargar?: unknown
  textoVacio?: string
}

export default function AgendaSemanal({ cargar, recargar, textoVacio }: Props) {
  const [desde, setDesde] = useState(() => lunesDe(hoyColombia()))
  const [eventos, setEventos] = useState<EventoAgenda[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const hoy = hoyColombia()

  const traer = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      setEventos(await cargar(desde))
    } catch (e) {
      setError(mensajeError(e))
      setEventos([])
    } finally {
      setCargando(false)
    }
  }, [cargar, desde])

  useEffect(() => {
    traer()
  }, [traer, recargar])

  const dias = DIAS.map((nombre, i) => {
    const fecha = sumarDias(desde, i)
    return { nombre, fecha, eventos: eventos.filter((e) => e.fecha === fecha) }
  })
  const boton =
    "inline-flex h-9 items-center rounded-full border border-border px-4 font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft transition-colors hover:border-accent hover:text-text"

  return (
    <section aria-label={tr("Agenda de la semana")} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={boton} onClick={() => setDesde(sumarDias(desde, -7))}>{tr("Anterior")}</button>
          <button type="button" className={boton} onClick={() => setDesde(lunesDe(hoyColombia()))}>{tr("Esta semana")}</button>
          <button type="button" className={boton} onClick={() => setDesde(sumarDias(desde, 7))}>{tr("Siguiente")}</button>
        </div>
        <p className="font-condensed text-sm font-semibold uppercase tracking-wider text-text" aria-live="polite">
          {etiquetaDia(desde)} – {etiquetaDia(sumarDias(desde, 6))}
        </p>
        <ul className="flex flex-wrap gap-3 font-body text-xs text-text-soft" aria-label={tr("Convenciones")}>
          {(Object.keys(PUNTO) as EventoAgenda["tipo"][]).map((tipo) => (
            <li key={tipo} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${PUNTO[tipo]}`} aria-hidden="true" />
              {tr(tipo === "Clase" ? "Clases" : tipo === "Casting" ? "Castings" : "Talleres")}
            </li>
          ))}
        </ul>
      </div>

      {error ? (
        <p role="alert" className="rounded-2xl border border-red-400/30 bg-red-400/10 p-4 font-body text-sm text-red-600 dark:text-red-300">{error}</p>
      ) : (
        <div className={`grid gap-3 lg:grid-cols-7 ${cargando ? "opacity-60" : ""}`} aria-busy={cargando}>
          {dias.map((dia) => (
            <div
              key={dia.fecha}
              className={`flex min-h-32 flex-col gap-2 rounded-2xl border p-3 ${dia.fecha === hoy ? "border-accent bg-accent/5" : "border-border bg-surface"}`}
            >
              <p className="font-condensed text-xs font-bold uppercase tracking-wider text-text">
                {tr(dia.nombre)} <span className="font-semibold text-text-muted">{etiquetaDia(dia.fecha)}</span>
              </p>
              {cargando && dia.eventos.length === 0 ? (
                <div className="esqueleto h-14 rounded-xl" />
              ) : dia.eventos.length === 0 ? (
                <p className="font-body text-xs text-text-muted">{tr(textoVacio ?? "Sin actividades")}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {dia.eventos.map((e) => (
                    <li key={`${e.tipo}-${e.idReferencia}-${e.hora_inicio}`} className={`rounded-xl border p-2.5 ${TONO[e.tipo]}`}>
                      <p className="font-condensed text-xs font-bold uppercase tracking-wider text-text">
                        {e.hora_inicio.slice(0, 5)}–{e.hora_fin.slice(0, 5)}
                      </p>
                      <p className="mt-0.5 break-words font-body text-sm font-semibold leading-snug text-text">{e.titulo}</p>
                      <p className="mt-0.5 font-body text-xs leading-snug text-text-soft">
                        {[e.detalle, e.instructor, e.sede && `${e.sede}${e.idAula ? ` · ${tr("Aula")} ${e.idAula}` : ""}`].filter(Boolean).join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
