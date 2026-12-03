import { tr } from "@/nucleo/i18n/IdiomaContext"
import type { ReactNode } from "react"
import type { MetodoPago } from "@/app/admin/recursos"
import TarjetaPago, { ChipTarjeta, OndaSinContacto } from "@/compartido/ui/TarjetaPago"

// Ícono (Heroicons outline) según el tipo de método; las billeteras como Nequi usan el celular
function iconoMetodo(nombre: string) {
  const n = nombre.toLowerCase()
  if (n.includes("efectivo")) return "M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z"
  if (n.includes("tarjeta") || n.includes("crédito") || n.includes("débito") || n.includes("credito") || n.includes("debito"))
    return "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z"
  if (n.includes("transfer") || n.includes("banco") || n.includes("pse"))
    return "M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
  return "M10.5 1.5H8.25A2.25 2.25 0 0 0 6 3.75v16.5a2.25 2.25 0 0 0 2.25 2.25h7.5A2.25 2.25 0 0 0 18 20.25V3.75a2.25 2.25 0 0 0-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"
}

/** Un método de pago como tarjeta física; las acciones (editar, eliminar) van debajo, sobre la superficie. */
export default function TarjetaMetodo({ metodo, acciones }: { metodo: MetodoPago; acciones: ReactNode }) {
  const tono = metodo.registrosAsociados > 0 ? "violeta" : "noche"
  return (
    <div className="flex flex-col gap-3">
      <TarjetaPago as="article" tono={tono} className="aspect-[1.586] p-4">
        <div className="flex items-start justify-between">
          <ChipTarjeta />
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15 backdrop-blur-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d={iconoMetodo(metodo.nombre)} />
            </svg>
          </span>
        </div>
        <p className="mt-auto font-condensed text-sm tracking-[0.3em] text-white/70 tabular-nums" aria-hidden="true">
          •••• •••• •••• {String(metodo.idMetodo).padStart(4, "0")}
        </p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-condensed text-[11px] uppercase tracking-[0.25em] text-white/70">{tr("Método de pago")}</p>
            <h3 className="truncate font-display text-xl uppercase leading-tight">{tr(metodo.nombre)}</h3>
          </div>
          <OndaSinContacto />
        </div>
      </TarjetaPago>
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="font-body text-sm text-text-soft">
          <strong className="font-semibold tabular-nums text-text">{metodo.registrosAsociados}</strong>{" "}
          {tr(metodo.registrosAsociados === 1 ? "pago registrado" : "pagos registrados")}
        </p>
        {acciones}
      </div>
    </div>
  )
}
