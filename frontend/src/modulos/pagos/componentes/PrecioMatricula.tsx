import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useEffect, useState } from "react"
import {
  claseBotonPrincipal,
  claseEntrada,
} from "@/compartido/ui/PantallaRecurso"
import { mensajeError } from "@/compartido/api/recursos"
import { clienteHttp } from "@/nucleo/http/clienteHttp"

/* Precio único de la matrícula y días de plazo de cada cuenta de cobro (toda la academia). */
export default function PrecioMatricula({ editable }: { editable: boolean }) {
  const [valor, setValor] = useState("")
  const [plazo, setPlazo] = useState("")
  const [mensaje, setMensaje] = useState<{ ok: boolean texto: string } | null>(
    null,
  )
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    clienteHttp
      .get<{ valor_matricula: string dias_plazo: number }>(
        "/matriculas/academia",
      )
      .then((a) => {
        setValor(String(Number(a.valor_matricula)))
        setPlazo(String(a.dias_plazo))
      })
      .catch((e) => setMensaje({ ok: false, texto: mensajeError(e) }))
  }, [])

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    setMensaje(null)
    try {
      await clienteHttp.put("/matriculas/academia", {
        valor_matricula: Number(valor),
        dias_plazo: Number(plazo),
      })
      setMensaje({
        ok: true,
        texto: tr("Precio actualizado. Aplica a las matrículas nuevas."),
      })
    } catch (err) {
      setMensaje({ ok: false, texto: mensajeError(err) })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form
      onSubmit={guardar}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 md:flex-row md:items-end"
    >
      <div className="md:max-w-xs">
        <p className="font-condensed text-xs font-bold uppercase tracking-[0.2em] text-accent">
          {tr("Precio de la matrícula")}
        </p>
        <p className="mt-1 font-body text-xs text-text-muted">
          {tr(
            "Es el mismo en toda la academia. Cada matrícula guarda el valor del día en que se hizo.",
          )}
        </p>
      </div>
      <label className="flex-1">
        <span className="mb-1.5 block font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">
          {tr("Valor (COP)")}
        </span>
        <input
          type="number"
          min={0}
          required
          disabled={!editable || guardando}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          className={claseEntrada}
        />
      </label>
      <label className="flex-1">
        <span className="mb-1.5 block font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">
          {tr("Días para pagar cada cobro")}
        </span>
        <input
          type="number"
          min={0}
          max={60}
          required
          disabled={!editable || guardando}
          value={plazo}
          onChange={(e) => setPlazo(e.target.value)}
          className={claseEntrada}
        />
      </label>
      {editable && (
        <button
          type="submit"
          disabled={guardando}
          className={claseBotonPrincipal}
        >
          {guardando ? tr("Guardando…") : tr("Guardar")}
        </button>
      )}
      {mensaje && (
        <p
          role={mensaje.ok ? "status" : "alert"}
          className={`font-body text-xs md:basis-full ${
            mensaje.ok
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-red-600 dark:text-red-300"
          }`}
        >
          {mensaje.texto}
        </p>
      )}
      {!editable && (
        <p className="font-body text-xs text-text-muted md:basis-full">
          {tr("Solo la administración general cambia el precio.")}
        </p>
      )}
    </form>
  )
}
