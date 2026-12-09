import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useMemo, useState } from "react"
import { mensajeError } from "@/compartido/api/recursos"
import Paginacion, { REGISTROS_POR_PAGINA } from "@/compartido/ui/Paginacion"
import StatusBadge from "@/compartido/ui/StatusBadge"
import AgendaSemanal from "@/compartido/ui/AgendaSemanal"
import {
  castingsInstructorServicio,
  type CastingInstructor,
  type EvaluacionCasting,
  type ParticipanteCastingInstructor,
} from "@/modulos/instructores/servicios/portalInstructorServicio"

/*
 * Castings del instructor: ve las sesiones que le asignaron y, desde el día del casting,
 * registra a cada persona como Evaluada (calificación de 0 a 5 y nivel) o No asistió.
 * El nivel queda como sugerencia para la inscripción o la matrícula; no cambia grupos.
 */

const superficie = "rounded-2xl border border-border bg-surface shadow-lg shadow-black/5"
const entrada =
  "w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 font-body text-sm text-text outline-none transition-colors placeholder:text-text-muted focus:border-accent disabled:opacity-60"
const hoyColombia = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)
const fechaLarga = (texto: string) =>
  new Intl.DateTimeFormat(tr("es-CO"), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${texto}T00:00:00Z`))

function Cabecera({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  return (
    <div>
      <p className="font-condensed text-xs font-semibold uppercase tracking-widest text-accent">{tr("Mi espacio")}</p>
      <h1 className="mt-1 font-display text-3xl uppercase text-text sm:text-4xl">{tr(titulo)}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted">{tr(descripcion)}</p>
    </div>
  )
}

// Reglas iguales a las del backend: Evaluado exige calificación (0 a 5, un decimal) y nivel
function erroresEvaluacion(resultado: string, calificacion: string, nivel: string): Record<string, string> {
  if (resultado !== "Evaluado") return {}
  const errores: Record<string, string> = {}
  const valor = Number(calificacion.replace(",", "."))
  if (!calificacion.trim()) errores.calificacion = "Escribe la calificación."
  else if (Number.isNaN(valor) || valor < 0 || valor > 5) errores.calificacion = "La calificación va de 0 a 5."
  else if (!/^\d(?:[.,]\d)?$/.test(calificacion.trim())) errores.calificacion = "Usa máximo un decimal (por ejemplo 4.5)."
  if (!nivel) errores.nivel = "Elige el nivel."
  return errores
}

function Evaluacion({
  casting,
  participante,
  niveles,
  onGuardado,
}: {
  casting: CastingInstructor
  participante: ParticipanteCastingInstructor
  niveles: { idNivel: number; nombre: string }[]
  onGuardado: () => void
}) {
  const [resultado, setResultado] = useState<"Evaluado" | "No asistio">(participante.estado === "No asistio" ? "No asistio" : "Evaluado")
  const [calificacion, setCalificacion] = useState(participante.calificacion ?? "")
  const [nivel, setNivel] = useState(participante.idNivelAsignado ? String(participante.idNivelAsignado) : "")
  const [observacion, setObservacion] = useState(participante.observacion ?? "")
  const [tocados, setTocados] = useState<Set<string>>(new Set())
  const [intento, setIntento] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const errores = erroresEvaluacion(resultado, calificacion, nivel)
  const visible = (campo: string) => (intento || tocados.has(campo) ? errores[campo] : undefined)
  const tocar = (campo: string) => setTocados((prev) => new Set(prev).add(campo))
  const id = `eval-${participante.idParticipante}`

  const guardar = async () => {
    setIntento(true)
    setError(null)
    if (Object.keys(errores).length) return
    const datos: EvaluacionCasting =
      resultado === "Evaluado"
        ? { resultado, calificacion: Number(calificacion.replace(",", ".")), idNivelAsignado: Number(nivel), observacion: observacion.trim() || undefined }
        : { resultado, observacion: observacion.trim() || undefined }
    setGuardando(true)
    try {
      await castingsInstructorServicio.evaluar(casting.idCasting, participante.idParticipante, datos)
      onGuardado()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="mt-3 grid gap-3 rounded-xl border border-border bg-surface-alt/50 p-3 sm:grid-cols-2">
      <fieldset className="flex flex-wrap gap-2 sm:col-span-2">
        <legend className="sr-only">{tr("Resultado")}</legend>
        {(["Evaluado", "No asistio"] as const).map((opcion) => (
          <label
            key={opcion}
            className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 font-body text-sm transition-colors focus-within:outline-2 focus-within:outline-accent ${resultado === opcion ? "border-accent bg-accent/10 text-text" : "border-border text-text-soft hover:border-accent/50"}`}
          >
            <input type="radio" name={`${id}-resultado`} className="h-4 w-4 accent-[var(--color-accent)]" checked={resultado === opcion} onChange={() => setResultado(opcion)} disabled={guardando} />
            {tr(opcion === "Evaluado" ? "Asistió: evaluar" : "No asistió")}
          </label>
        ))}
      </fieldset>
      {resultado === "Evaluado" && (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Calificación (0 a 5)")} <span className="text-red-500" aria-hidden="true">*</span></span>
            <input
              id={`${id}-calificacion`}
              inputMode="decimal"
              placeholder="4.5"
              value={calificacion}
              disabled={guardando}
              aria-invalid={visible("calificacion") ? true : undefined}
              aria-describedby={visible("calificacion") ? `${id}-calificacion-error` : undefined}
              onChange={(e) => { setCalificacion(e.target.value); tocar("calificacion") }}
              className={entrada}
            />
            {visible("calificacion") && <span id={`${id}-calificacion-error`} className="font-body text-xs font-medium text-red-600 dark:text-red-300">{tr(visible("calificacion")!)}</span>}
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Nivel asignado")} <span className="text-red-500" aria-hidden="true">*</span></span>
            <select
              value={nivel}
              disabled={guardando}
              aria-invalid={visible("nivel") ? true : undefined}
              onChange={(e) => { setNivel(e.target.value); tocar("nivel") }}
              className={`${entrada} cursor-pointer`}
            >
              <option value="">{tr("Selecciona una opción")}</option>
              {niveles.map((n) => <option key={n.idNivel} value={n.idNivel}>{tr(n.nombre)}</option>)}
            </select>
            {visible("nivel") && <span className="font-body text-xs font-medium text-red-600 dark:text-red-300">{tr(visible("nivel")!)}</span>}
          </label>
        </>
      )}
      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Observación (opcional)")}</span>
        <textarea rows={2} maxLength={300} value={observacion} disabled={guardando} onChange={(e) => setObservacion(e.target.value)} className={`${entrada} resize-y`} />
      </label>
      {error && <p role="alert" className="font-body text-sm text-red-600 dark:text-red-300 sm:col-span-2">{error}</p>}
      <div className="flex justify-end sm:col-span-2">
        <button
          type="button"
          onClick={guardar}
          disabled={guardando}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 font-condensed text-sm font-bold uppercase tracking-wider text-on-accent transition-colors hover:bg-accent-strong disabled:opacity-50"
        >
          {guardando ? tr("Guardando…") : tr("Guardar resultado")}
        </button>
      </div>
    </div>
  )
}

export default function CastingsInstructor() {
  const [castings, setCastings] = useState<CastingInstructor[]>([])
  const [niveles, setNiveles] = useState<{ idNivel: number; nombre: string }[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [abierto, setAbierto] = useState<number | null>(null)
  const [pagina, setPagina] = useState(1)
  const hoy = hoyColombia()

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [lista, opciones] = await Promise.all([castingsInstructorServicio.castings(), castingsInstructorServicio.niveles()])
      setCastings(lista)
      setNiveles(opciones)
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  // Primero los programados (los más cercanos arriba), después los cerrados
  const ordenados = useMemo(
    () =>
      [...castings].sort((a, b) =>
        a.estado === "Programado" && b.estado !== "Programado" ? -1
        : b.estado === "Programado" && a.estado !== "Programado" ? 1
        : a.estado === "Programado" ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha),
      ),
    [castings],
  )
  const totalPaginas = Math.max(1, Math.ceil(ordenados.length / REGISTROS_POR_PAGINA))
  const visibles = ordenados.slice((pagina - 1) * REGISTROS_POR_PAGINA, pagina * REGISTROS_POR_PAGINA)

  return (
    <div className="flex flex-col gap-6">
      <Cabecera titulo="Mis castings" descripcion="Desde el día del casting registra a cada persona: asistió (calificación de 0 a 5 y nivel) o no asistió. El nivel queda como sugerencia para su inscripción." />
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-600 dark:text-red-300">{error}</p>}
      {cargando ? (
        <div className="flex flex-col gap-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="esqueleto h-24 rounded-2xl" />)}</div>
      ) : castings.length === 0 ? (
        <div className={`${superficie} px-6 py-16 text-center`}>
          <h2 className="font-display text-xl uppercase">{tr("Sin castings asignados")}</h2>
          <p className="mt-2 text-sm text-text-muted">{tr("Cuando la academia te asigne un casting aparecerá aquí.")}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {visibles.map((c) => {
            const puedeEvaluar = c.estado === "Programado" && c.fecha <= hoy
            return (
              <article key={c.idCasting} className={`${superficie} p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-condensed text-xs font-semibold uppercase tracking-wider text-accent">
                      {tr("Casting")} {tr(c.tipo).toLowerCase()} · {c.estilo}
                    </p>
                    <h2 className="mt-1 font-display text-2xl uppercase text-text first-letter:uppercase">{fechaLarga(c.fecha)}</h2>
                    <p className="mt-1 text-sm text-text-muted">
                      {c.hora_inicio.slice(0, 5)}–{c.hora_fin.slice(0, 5)} · {c.sede} · {tr("Aula")} {c.idAula} · {c.evaluados}/{c.citados} {tr("evaluados")}
                    </p>
                  </div>
                  <StatusBadge status={c.estado} />
                </div>
                {c.estado === "Programado" && c.fecha > hoy && (
                  <p className="mt-3 text-sm text-text-muted">{tr("Podrás registrar los resultados desde el día del casting.")}</p>
                )}
                {c.participantes.length === 0 ? (
                  <p className="mt-4 text-sm text-text-muted">{tr("La academia aún no ha citado a nadie.")}</p>
                ) : (
                  <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
                    {c.participantes.map((p) => {
                      const clave = c.idCasting * 100000 + p.idParticipante
                      return (
                        <li key={p.idParticipante} className="p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-text">{p.nombre}</p>
                              <p className="text-xs text-text-muted">
                                {tr(p.origen)}{p.edad !== null ? ` · ${p.edad} ${tr("años")}` : ""}
                                {p.estado === "Evaluado" ? ` · ${p.calificacion} / 5 · ${tr(p.nivelAsignado ?? "")}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <StatusBadge status={p.estado} />
                              {puedeEvaluar && (
                                <button
                                  type="button"
                                  onClick={() => setAbierto(abierto === clave ? null : clave)}
                                  aria-expanded={abierto === clave}
                                  className="rounded-full border border-border px-3.5 py-1.5 font-condensed text-xs font-bold uppercase tracking-wider text-text-soft transition-colors hover:border-accent hover:text-text"
                                >
                                  {tr(p.estado === "Citado" ? "Registrar resultado" : "Corregir")}
                                </button>
                              )}
                            </div>
                          </div>
                          {puedeEvaluar && abierto === clave && (
                            <Evaluacion
                              casting={c}
                              participante={p}
                              niveles={niveles}
                              onGuardado={() => {
                                setAbierto(null)
                                cargar()
                              }}
                            />
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </article>
            )
          })}
          <div className={`${superficie} overflow-hidden empty:hidden`}>
            <Paginacion total={ordenados.length} pagina={pagina} tamano={REGISTROS_POR_PAGINA} totalPaginas={totalPaginas} onPagina={setPagina} />
          </div>
        </div>
      )}
    </div>
  )
}

export function AgendaInstructor() {
  return (
    <div className="flex flex-col gap-6">
      <Cabecera titulo="Mi agenda" descripcion="Tus clases, castings y talleres de la semana." />
      <AgendaSemanal cargar={castingsInstructorServicio.agenda} ocultarInstructor textoVacio="No tienes actividades esta semana." />
    </div>
  )
}
