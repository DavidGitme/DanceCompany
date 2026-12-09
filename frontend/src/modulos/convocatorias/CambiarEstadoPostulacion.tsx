import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useEffect, useId, useState } from "react"
import { claseBotonPrincipal, claseBotonSecundario, claseEntrada } from "@/compartido/ui/PantallaRecurso"
import { mensajeError, recursoApi } from "@/compartido/api/recursos"
import { POSTULACION, type Postulacion } from "@/app/admin/recursos"

/*
 * Cambia el estado de una postulación en cualquier dirección (también devolverla a
 * Postulado si se decidió por error). Mismo diálogo que el estado de las mensualidades.
 */
const ESTADOS = [
  { id: POSTULACION.postulado, nombre: "Postulado", ayuda: "Aún sin decidir. Solo así se puede retirar." },
  { id: POSTULACION.aceptado, nombre: "Aceptado", ayuda: "Queda dentro de la convocatoria." },
  { id: POSTULACION.rechazado, nombre: "Rechazado", ayuda: "No continúa en la convocatoria." },
]

export default function CambiarEstadoPostulacion({ postulacion: cobro, onCerrar, onCambiado }: {
  postulacion: Postulacion
  onCerrar: () => void
  onCambiado: (mensaje: string) => void
}) {
  const [estado, setEstado] = useState(String(cobro.idEstado))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tituloId = useId()

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && !guardando && onCerrar()
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      await recursoApi.cambiarEstado("/postulaciones", cobro.idPostulacion, Number(estado))
      const nombre = ESTADOS.find((x) => String(x.id) === estado)?.nombre ?? ""
      onCambiado(tr("La postulación de {nombre} quedó {estado}.", { nombre: cobro.estudiante, estado: nombre.toLowerCase() }))
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 animar-fondo" onMouseDown={(e) => e.target === e.currentTarget && !guardando && onCerrar()}>
      <form role="dialog" aria-modal="true" aria-labelledby={tituloId} onSubmit={guardar} className="w-full max-w-md overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl animar-entrada">
        <header className="border-b border-border px-6 py-5">
          <p className="font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-accent">{cobro.convocatoria}</p>
          <h2 id={tituloId} className="mt-1 font-display text-2xl uppercase leading-none text-text">{tr("Cambiar estado")}</h2>
          <p className="mt-2 font-body text-sm text-text-soft">{cobro.estudiante} · {cobro.documento}</p>
        </header>
        <fieldset className="flex flex-col gap-2 px-6 py-5">
          <legend className="sr-only">{tr("Estado")}</legend>
          {ESTADOS.map((x) => (
            <label key={x.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${String(x.id) === estado ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}>
              <input type="radio" name="estado-postulacion" value={x.id} checked={String(x.id) === estado} onChange={(e) => setEstado(e.target.value)} disabled={guardando} className="mt-1 h-4 w-4 accent-[var(--color-accent)]" />
              <span>
                <span className="block font-condensed text-sm font-bold uppercase tracking-wider text-text">{tr(x.nombre)}</span>
                <span className="block font-body text-xs text-text-muted">{tr(x.ayuda)}</span>
              </span>
            </label>
          ))}
          {error && <p role="alert" className={`${claseEntrada} border-red-400/40 bg-red-400/10 text-red-700 dark:text-red-300`}>{error}</p>}
        </fieldset>
        <footer className="flex flex-col-reverse gap-3 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCerrar} disabled={guardando} className={claseBotonSecundario}>{tr("Cancelar")}</button>
          <button type="submit" disabled={guardando || estado === String(cobro.idEstado)} className={claseBotonPrincipal}>{guardando ? tr("Guardando…") : tr("Cambiar estado")}</button>
        </footer>
      </form>
    </div>
  )
}
