import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useEffect, useId, useState } from "react"
import {
  claseBotonPrincipal,
  claseBotonSecundario,
  claseEntrada,
} from "@/compartido/ui/PantallaRecurso"
import { mensajeError, recursoApi } from "@/compartido/api/recursos"
import type { Cobro } from "@/app/admin/recursos"

/*
 * Reemplaza "Editar mensualidad": el valor y las fechas salen del plan, así que solo
 * cambia el estado. La fecha del cambio queda guardada y se ve en la lista.
 */
const ESTADOS = [
  { id: 3, nombre: "Pendiente", ayuda: "Todavía no vence." },
  {
    id: 5,
    nombre: "Vencida",
    ayuda: "Pasó la fecha límite sin pago completo.",
  },
  { id: 6, nombre: "Mora", ayuda: "Vencida y en gestión de cobro." },
  {
    id: 4,
    nombre: "Pagada",
    ayuda:
      "Solo si los pagos ya cubren el valor (se marca sola al registrar el pago).",
  },
]

export default function CambiarEstadoCobro({
  cobro,
  onCerrar,
  onCambiado,
}: {
  cobro: Cobro
  onCerrar: () => void
  onCambiado: (mensaje: string) => void
}) {
  const [estado, setEstado] = useState(String(cobro.idEstado))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tituloId = useId()

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) =>
      e.key === "Escape" && !guardando && onCerrar()
    document.addEventListener("keydown", alTeclear)
    return () => document.removeEventListener("keydown", alTeclear)
  }, [guardando, onCerrar])

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      await recursoApi.cambiarEstado(
        "/mensualidades",
        cobro.idMensualidad,
        Number(estado),
      )
      const nombre = ESTADOS.find((x) => String(x.id) === estado)?.nombre ?? ""
      onCambiado(
        tr("La cuenta de cobro {numero} quedó {estado}.", {
          numero: cobro.numero,
          estado: nombre.toLowerCase(),
        }),
      )
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 animar-fondo"
      onMouseDown={(e) =>
        e.target === e.currentTarget && !guardando && onCerrar()
      }
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        onSubmit={guardar}
        className="w-full max-w-md overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl animar-entrada"
      >
        <header className="border-b border-border px-6 py-5">
          <p className="font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            {cobro.numero}
          </p>
          <h2
            id={tituloId}
            className="mt-1 font-display text-2xl uppercase leading-none text-text"
          >
            {tr("Cambiar estado")}
          </h2>
          <p className="mt-2 font-body text-sm text-text-soft">
            {cobro.estudiante} · {tr("saldo")}{" "}
            {new Intl.NumberFormat("es-CO", {
              style: "currency",
              currency: "COP",
              maximumFractionDigits: 0,
            }).format(Number(cobro.saldo))}
          </p>
        </header>
        <fieldset className="flex flex-col gap-2 px-6 py-5">
          <legend className="sr-only">{tr("Estado")}</legend>
          {ESTADOS.map((x) => (
            <label
              key={x.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${
                String(x.id) === estado
                  ? "border-accent bg-accent/10"
                  : "border-border hover:border-accent/50"
              }`}
            >
              <input
                type="radio"
                name="estado-cobro"
                value={x.id}
                checked={String(x.id) === estado}
                onChange={(e) => setEstado(e.target.value)}
                disabled={guardando}
                className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
              />
              <span>
                <span className="block font-condensed text-sm font-bold uppercase tracking-wider text-text">
                  {tr(x.nombre)}
                </span>
                <span className="block font-body text-xs text-text-muted">
                  {tr(x.ayuda)}
                </span>
              </span>
            </label>
          ))}
          {error && (
            <p
              role="alert"
              className={`${claseEntrada} border-red-400/40 bg-red-400/10 text-red-700 dark:text-red-300`}
            >
              {error}
            </p>
          )}
        </fieldset>
        <footer className="flex flex-col-reverse gap-3 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            className={claseBotonSecundario}
          >
            {tr("Cancelar")}
          </button>
          <button
            type="submit"
            disabled={guardando || estado === String(cobro.idEstado)}
            className={claseBotonPrincipal}
          >
            {guardando ? tr("Guardando…") : tr("Cambiar estado")}
          </button>
        </footer>
      </form>
    </div>
  )
}
