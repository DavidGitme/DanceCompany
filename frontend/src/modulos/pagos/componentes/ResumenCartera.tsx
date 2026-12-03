import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useEffect, useState } from "react"
import { clienteHttp } from "@/nucleo/http/clienteHttp"
import { formatoPesos } from "@/app/admin/recursos"
import TarjetaPago, { ChipTarjeta, OndaSinContacto } from "@/compartido/ui/TarjetaPago"

/*
 * Resumen del mes en forma de tarjeta, sobre las listas de Mensualidades y de Pagos.
 * Usa GET /reportes/finanzas (el mismo del panel principal). Si falla, no muestra nada:
 * la lista sigue funcionando.
 */

interface Finanzas {
  mensualidades: { esperado: string; recaudado: string; pendiente: string; cantidad: number; pagadas: number }
  recibido: { total: string; mensualidad: string; matricula: string; taller: string; cantidad: number }
  vencidas: { cantidad: number; valor: string; estudiantes: number }
}

const hoy = new Date()
const periodo = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`
const nombreMes = () => new Intl.DateTimeFormat(tr("es-CO"), { month: "long", year: "numeric" }).format(hoy)

// Alto aproximado del resumen, para que la lista calcule cuántas filas caben
export const ALTO_RESUMEN = 140

function Dato({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div className="flex min-w-0 flex-col justify-center rounded-2xl border border-border bg-surface p-4">
      <p className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-muted">{tr(etiqueta)}</p>
      <p className="mt-1.5 truncate font-display text-2xl tabular-nums text-text">{valor}</p>
      {detalle && <p className="mt-0.5 truncate font-body text-xs text-text-muted">{detalle}</p>}
    </div>
  )
}

export default function ResumenCartera({ tipo }: { tipo: "mensualidades" | "pagos" }) {
  const [datos, setDatos] = useState<Finanzas | null | "error">(null)

  useEffect(() => {
    let vigente = true
    clienteHttp
      .get<Finanzas>(`/reportes/finanzas?periodo=${periodo}&meses=1`)
      .then((d) => vigente && setDatos(d))
      .catch(() => vigente && setDatos("error"))
    return () => { vigente = false }
  }, [])

  if (datos === "error") return null
  if (datos === null) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={tr("Cargando resumen")}>
        {[0, 1, 2, 3].map((i) => <div key={i} className="esqueleto h-28 rounded-2xl" />)}
      </div>
    )
  }

  const m = datos.mensualidades
  const esperado = Number(m.esperado)
  const avance = esperado > 0 ? Math.min(100, Math.round((Number(m.recaudado) / esperado) * 100)) : 0
  const esMensualidades = tipo === "mensualidades"

  return (
    <section aria-label={tr("Resumen del mes")} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <TarjetaPago className="p-4 sm:col-span-2 xl:col-span-1">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-white/80">
            {esMensualidades ? tr("Recaudado en {mes}", { mes: nombreMes() }) : tr("Recibido en {mes}", { mes: nombreMes() })}
          </p>
          <span className="flex shrink-0 items-center gap-2"><ChipTarjeta /><OndaSinContacto /></span>
        </div>
        <p className="mt-1.5 font-display text-3xl leading-none tabular-nums">
          {formatoPesos(esMensualidades ? m.recaudado : datos.recibido.total)}
        </p>
        {esMensualidades ? (
          <div className="mt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-white/20" role="img" aria-label={tr("{p}% de lo esperado", { p: avance })}>
              <div className="h-full origin-left rounded-full bg-white transition-transform duration-700" style={{ transform: `scaleX(${avance / 100})` }} />
            </div>
            <p className="mt-1.5 font-body text-xs text-white/80">{tr("{p}% de lo esperado", { p: avance })}</p>
          </div>
        ) : (
          <p className="mt-3 font-body text-xs text-white/80">{tr("{n} pagos registrados este mes", { n: datos.recibido.cantidad })}</p>
        )}
      </TarjetaPago>
      {esMensualidades ? (
        <>
          <Dato etiqueta="Pendiente del mes" valor={formatoPesos(m.pendiente)} detalle={tr("{p} de {n} pagadas", { p: m.pagadas, n: m.cantidad })} />
          <Dato etiqueta="Vencidas" valor={formatoPesos(datos.vencidas.valor)} detalle={tr("{n} cuentas · {e} estudiantes", { n: datos.vencidas.cantidad, e: datos.vencidas.estudiantes })} />
          <Dato etiqueta="Esperado del mes" valor={formatoPesos(m.esperado)} detalle={tr("{n} cuentas de cobro", { n: m.cantidad })} />
        </>
      ) : (
        <>
          <Dato etiqueta="Mensualidades" valor={formatoPesos(datos.recibido.mensualidad)} />
          <Dato etiqueta="Matrículas" valor={formatoPesos(datos.recibido.matricula)} />
          <Dato etiqueta="Talleres" valor={formatoPesos(datos.recibido.taller)} />
        </>
      )}
    </section>
  )
}
