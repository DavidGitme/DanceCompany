import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useMemo, useState } from "react"
import { clienteHttp } from "@/nucleo/http/clienteHttp"
import { recursoApi } from "@/compartido/api/recursos"
import AgendaSemanal, { duracionHoras, type EventoAgenda } from "@/compartido/ui/AgendaSemanal"
import { claseEntrada } from "@/compartido/ui/PantallaRecurso"

interface Props {
  sedeFija: number | null
}

interface InstructorOpcion {
  idInstructor: number
  nombre: string
}

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join("")
const textoHoras = (horas: number) => `${Number.isInteger(horas) ? horas : horas.toFixed(1)} h`

/*
 * Agenda de instructores: a la izquierda todos los instructores con las horas que tienen
 * en la semana (sirve para ver quién tiene espacio); a la derecha, el calendario del
 * instructor elegido. La semana se carga una sola vez y se filtra por instructor.
 */
export default function AgendaInstructoresScreen({ sedeFija }: Props) {
  const [instructores, setInstructores] = useState<InstructorOpcion[]>([])
  const [cargandoLista, setCargandoLista] = useState(true)
  const [instructor, setInstructor] = useState<number | null>(null)
  const [buscar, setBuscar] = useState("")
  const [carga, setCarga] = useState<Record<number, { horas: number; actividades: number }>>({})

  useEffect(() => {
    setCargandoLista(true)
    recursoApi
      .listar<InstructorOpcion>("/instructores", { estado: 1, tamano: 100, ...(sedeFija ? { sede: sedeFija } : {}) })
      .then((r) => {
        setInstructores(r.datos)
        setInstructor((actual) => actual ?? r.datos[0]?.idInstructor ?? null)
      })
      .catch(() => setInstructores([]))
      .finally(() => setCargandoLista(false))
  }, [sedeFija])

  // Toda la semana (de la sede del administrador, si tiene una); el filtro elige al instructor
  const cargar = useCallback(
    (desde: string) => clienteHttp.get<EventoAgenda[]>(`/agenda?desde=${desde}&dias=7${sedeFija ? `&sede=${sedeFija}` : ""}`),
    [sedeFija],
  )
  const filtro = useCallback((e: EventoAgenda) => e.idInstructor === instructor, [instructor])
  const alCargar = useCallback((eventos: EventoAgenda[]) => {
    const resumen: Record<number, { horas: number; actividades: number }> = {}
    for (const e of eventos) {
      if (!e.idInstructor) continue
      const actual = (resumen[e.idInstructor] ??= { horas: 0, actividades: 0 })
      actual.horas += duracionHoras(e)
      actual.actividades += 1
    }
    setCarga(resumen)
  }, [])

  const visibles = useMemo(() => {
    const texto = buscar.trim().toLowerCase()
    return texto ? instructores.filter((i) => i.nombre.toLowerCase().includes(texto)) : instructores
  }, [instructores, buscar])
  const elegido = instructores.find((i) => i.idInstructor === instructor)

  return (
    <div className="flex flex-col gap-6">
      <header className="max-w-3xl">
        <p className="font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-accent">{tr("Gestión humana")}</p>
        <h1 className="display mt-2 text-4xl text-text sm:text-5xl">{tr("Agenda de instructores")}</h1>
        <p className="mt-2 font-body text-sm text-text-soft">
          {tr("Elige un instructor para ver su semana. Las horas de cada uno ayudan a saber quién tiene espacio antes de asignarle un grupo, un casting o un taller.")}
        </p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[16rem_minmax(0,1fr)] xl:items-start">
        {/* Pantallas medianas y celular: selector */}
        <label className="flex flex-col gap-1.5 xl:hidden">
          <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Instructor")}</span>
          <select
            value={instructor ?? ""}
            onChange={(e) => setInstructor(Number(e.target.value) || null)}
            className={`${claseEntrada} cursor-pointer`}
          >
            {instructores.length === 0 && <option value="">{tr("No hay instructores activos")}</option>}
            {instructores.map((i) => (
              <option key={i.idInstructor} value={i.idInstructor}>
                {i.nombre} · {textoHoras(carga[i.idInstructor]?.horas ?? 0)}
              </option>
            ))}
          </select>
        </label>

        {/* Pantallas anchas: lista con buscador y horas de la semana */}
        <aside className="hidden flex-col gap-3 rounded-2xl border border-border bg-surface p-3 xl:sticky xl:top-4 xl:flex">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-condensed text-xs font-bold uppercase tracking-wider text-text">{tr("Instructores")}</h2>
            <span className="font-condensed text-xs font-semibold text-text-muted">{instructores.length}</span>
          </div>
          <label className="relative">
            <span className="sr-only">{tr("Buscar instructor")}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input
              type="search"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder={tr("Buscar…")}
              className={`${claseEntrada} pl-9`}
            />
          </label>

          {cargandoLista ? (
            <div className="flex flex-col gap-2" aria-label={tr("Cargando")}>
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="esqueleto h-12 rounded-xl" />)}
            </div>
          ) : visibles.length === 0 ? (
            <p className="px-1 py-4 text-center font-body text-sm text-text-muted">
              {instructores.length ? tr("Ningún instructor coincide.") : tr("No hay instructores activos.")}
            </p>
          ) : (
            <ul className="flex flex-col gap-1" aria-label={tr("Instructores")}>
              {visibles.map((i) => {
                const activo = i.idInstructor === instructor
                const datos = carga[i.idInstructor]
                return (
                  <li key={i.idInstructor}>
                    <button
                      type="button"
                      aria-pressed={activo}
                      onClick={() => setInstructor(i.idInstructor)}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        activo ? "bg-accent text-on-accent" : "text-text hover:bg-surface-alt"
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-condensed text-sm font-bold ${
                          activo ? "bg-on-accent/20 text-on-accent" : "bg-surface-alt text-text-soft"
                        }`}
                        aria-hidden="true"
                      >
                        {iniciales(i.nombre)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-body text-sm font-semibold">{i.nombre}</span>
                        <span className={`block font-body text-xs ${activo ? "text-on-accent/80" : "text-text-muted"}`}>
                          {datos ? `${datos.actividades} ${tr(datos.actividades === 1 ? "actividad" : "actividades")}` : tr("Sin actividades")}
                        </span>
                      </span>
                      <span className={`font-condensed text-sm font-bold ${activo ? "text-on-accent" : "text-text-soft"}`}>
                        {textoHoras(datos?.horas ?? 0)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-3">
          {elegido && (
            <p className="font-condensed text-sm font-bold uppercase tracking-wider text-text">
              {tr("Semana de")} <span className="text-accent">{elegido.nombre}</span>
            </p>
          )}
          <AgendaSemanal
            cargar={cargar}
            filtro={filtro}
            alCargar={alCargar}
            ocultarInstructor
            textoVacio={elegido ? "Este instructor no tiene actividades esta semana." : "Elige un instructor."}
          />
        </div>
      </div>
    </div>
  )
}
