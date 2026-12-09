import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useId, useRef, useState } from "react"
import { mensajeError, recursoApi } from "@/compartido/api/recursos"
import StatusBadge from "@/compartido/ui/StatusBadge"
import {
  Icono,
  claseBotonIcono,
  claseBotonPrincipal,
  claseBotonSecundario,
  claseEntrada,
  hoverNeutro,
  hoverPeligro,
} from "@/compartido/ui/PantallaRecurso"
import { ESTADO_CASTING, fechaCorta, type Casting, type ParticipanteCasting } from "@/app/admin/recursos"

interface Candidato {
  idPreinscripcion: number | null
  idEstudiante: number | null
  nombre: string
  documento: string
  origen: string
  edad: number | null
}

interface Props {
  casting: Casting
  // false: solo consulta (el rol no puede editar castings)
  editable: boolean
  onCerrar: () => void
  // Se citó o se quitó a alguien: la lista de castings recarga sus conteos
  onCambio: () => void
}

const claveCandidato = (c: Candidato) => (c.idEstudiante ? `e-${c.idEstudiante}` : `p-${c.idPreinscripcion}`)

/*
 * Personas citadas a un casting: el administrador cita pre-matrículas confirmadas o
 * estudiantes de la sede (sin pasar los cupos) y quita a quien aún no tiene resultado.
 * La calificación y el nivel los registra el instructor desde su portal.
 */
export default function CitadosCasting({ casting, editable, onCerrar, onCambio }: Props) {
  const tituloId = useId()
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const [participantes, setParticipantes] = useState<ParticipanteCasting[]>([])
  const [candidatos, setCandidatos] = useState<Candidato[]>([])
  const [elegido, setElegido] = useState("")
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const programado = casting.estado === ESTADO_CASTING.programado
  const lleno = participantes.length >= casting.cupos
  const puedeCitar = editable && programado && !lleno

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const [lista, opciones] = await Promise.all([
        recursoApi.opciones<ParticipanteCasting>(`/castings/${casting.idCasting}/participantes`),
        programado && editable ? recursoApi.opciones<Candidato>(`/castings/${casting.idCasting}/candidatos`) : Promise.resolve([]),
      ])
      setParticipantes(lista)
      setCandidatos(opciones)
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setCargando(false)
    }
  }, [casting.idCasting, programado, editable])

  useEffect(() => {
    cargar()
  }, [cargar])

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    cerrarRef.current?.focus()
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && !ocupado && onCerrar()
    document.addEventListener("keydown", alTeclear)
    return () => {
      document.removeEventListener("keydown", alTeclear)
      anterior?.focus?.()
    }
  }, [onCerrar, ocupado])

  const citar = async () => {
    const candidato = candidatos.find((c) => claveCandidato(c) === elegido)
    if (!candidato) {
      setError(tr("Elige a la persona que vas a citar."))
      return
    }
    setOcupado(true)
    setError(null)
    try {
      await recursoApi.crear(`/castings/${casting.idCasting}/participantes`, {
        idPreinscripcion: candidato.idPreinscripcion ?? undefined,
        idEstudiante: candidato.idEstudiante ?? undefined,
      })
      setElegido("")
      await cargar()
      onCambio()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setOcupado(false)
    }
  }

  const quitar = async (p: ParticipanteCasting) => {
    setOcupado(true)
    setError(null)
    try {
      await recursoApi.eliminar(`/castings/${casting.idCasting}/participantes`, p.idParticipante)
      await cargar()
      onCambio()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 animar-fondo"
      onMouseDown={(e) => e.target === e.currentTarget && !ocupado && onCerrar()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl animar-entrada"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div className="min-w-0">
            <p className="font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              {tr("Personas citadas")} · {participantes.length} / {casting.cupos}
            </p>
            <h2 id={tituloId} className="mt-1 font-display text-2xl uppercase leading-none text-text">
              {tr("Casting")} {tr(casting.tipo).toLowerCase()} · {fechaCorta(casting.fecha)}
            </h2>
            <p className="mt-2 font-body text-sm text-text-soft">
              {casting.sede} · {tr("Aula")} {casting.idAula} · {casting.instructor} · {casting.estilo}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={casting.estado} />
            <button ref={cerrarRef} type="button" onClick={onCerrar} disabled={ocupado} className={`${claseBotonIcono} ${hoverNeutro}`} aria-label={tr("Cerrar")}>
              <Icono nombre="cerrar" clase="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <p role="alert" className="mb-4 flex gap-2 rounded-xl border border-red-400/30 bg-red-400/10 p-3 font-body text-sm text-red-600 dark:text-red-300">
              <Icono nombre="alerta" clase="h-5 w-5 shrink-0" />
              {error}
            </p>
          )}

          {editable && programado && (
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Citar a")}</span>
                <select
                  value={elegido}
                  onChange={(e) => setElegido(e.target.value)}
                  disabled={!puedeCitar || ocupado || cargando}
                  className={`${claseEntrada} cursor-pointer`}
                >
                  <option value="">
                    {lleno ? tr("Los cupos están completos") : candidatos.length ? tr("Pre-matrículas confirmadas y estudiantes de la sede") : tr("No hay personas para citar")}
                  </option>
                  {candidatos.map((c) => (
                    <option key={claveCandidato(c)} value={claveCandidato(c)}>
                      {c.nombre} · {tr(c.origen)}{c.edad !== null ? ` · ${c.edad} ${tr("años")}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={citar} disabled={!puedeCitar || !elegido || ocupado} className={claseBotonPrincipal}>
                <Icono nombre="mas" /> {tr("Citar")}
              </button>
            </div>
          )}

          {cargando ? (
            <div className="flex flex-col gap-3" aria-label={tr("Cargando…")}>
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="esqueleto h-11 rounded-xl" />)}
            </div>
          ) : participantes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center font-body text-sm text-text-muted">
              {tr("Aún no hay personas citadas a este casting.")}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {participantes.map((p) => (
                <li key={p.idParticipante} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-body text-sm font-semibold text-text">{p.nombre}</p>
                    <p className="font-body text-xs text-text-muted">
                      {p.documento} · {tr(p.origen)}{p.edad !== null ? ` · ${p.edad} ${tr("años")}` : ""}
                    </p>
                    {p.estado === "Evaluado" && (
                      <p className="mt-1 font-body text-xs text-text-soft">
                        {tr("Calificación")}: <strong className="text-text">{p.calificacion}</strong> / 5 · {tr("Nivel")}: <strong className="text-text">{p.nivelAsignado}</strong>
                        {p.observacion ? ` · ${p.observacion}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.estado} />
                    {editable && programado && p.estado === "Citado" && (
                      <button
                        type="button"
                        onClick={() => quitar(p)}
                        disabled={ocupado}
                        className={`${claseBotonIcono} ${hoverPeligro}`}
                        aria-label={tr("Quitar a {nombre}", { nombre: p.nombre })}
                        title={tr("Quitar")}
                      >
                        <Icono nombre="eliminar" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="flex justify-end border-t border-border px-6 py-4">
          <button type="button" onClick={onCerrar} disabled={ocupado} className={claseBotonSecundario}>{tr("Cerrar")}</button>
        </footer>
      </section>
    </div>
  )
}
