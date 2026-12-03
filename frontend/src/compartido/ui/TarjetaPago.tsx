import type { PointerEvent, ReactNode } from "react"

/*
 * Tarjeta con aspecto de tarjeta de pago: degradado violeta de la marca, chip, onda sin
 * contacto y un brillo holográfico que sigue al cursor con una leve inclinación 3D.
 * Se usa en métodos de pago, en los resúmenes de cartera y en el portal del estudiante.
 * Sin inclinación con prefers-reduced-motion (ver .tarjeta-pago en index.css).
 */

export function ChipTarjeta() {
  return (
    <span className="tarjeta-pago-chip relative block h-8 w-11 rounded-md" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
      <span className="absolute inset-y-0 left-1/3 w-px bg-black/25" />
      <span className="absolute inset-y-0 left-2/3 w-px bg-black/25" />
    </span>
  )
}

export function OndaSinContacto() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-6 w-6 rotate-90 text-white/80" aria-hidden="true">
      <path strokeLinecap="round" d="M8.25 15a4.5 4.5 0 0 1 7.5 0M5.25 12a9 9 0 0 1 13.5 0M2.25 9a13.5 13.5 0 0 1 19.5 0" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.008v.008H12V18Z" />
    </svg>
  )
}

export default function TarjetaPago({
  children,
  className = "",
  tono = "violeta",
  as: Etiqueta = "div",
}: {
  children: ReactNode
  className?: string
  tono?: "violeta" | "noche" | "alerta"
  as?: "div" | "article" | "section"
}) {
  const mover = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    e.currentTarget.style.setProperty("--sx", `${x * 100}%`)
    e.currentTarget.style.setProperty("--sy", `${y * 100}%`)
    e.currentTarget.style.setProperty("--ry", `${(x - 0.5) * 10}deg`)
    e.currentTarget.style.setProperty("--rx", `${(0.5 - y) * 8}deg`)
  }
  const soltar = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg")
    e.currentTarget.style.setProperty("--ry", "0deg")
  }
  return (
    <Etiqueta onPointerMove={mover} onPointerLeave={soltar} className={`tarjeta-pago tarjeta-pago-${tono} ${className}`}>
      <span className="tarjeta-pago-ondas" aria-hidden="true" />
      <span className="tarjeta-pago-brillo" aria-hidden="true" />
      <div className="relative z-[1] flex h-full flex-col">{children}</div>
    </Etiqueta>
  )
}
