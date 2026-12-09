import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useEffect, useRef, useState } from "react"
import { FilterDefinition } from "@/app/admin/tipos"

interface FilterBarProps {
  filters: FilterDefinition[]
  values: Record<string, string>
  onChange: (key: string, value: string) => void
  onClear: () => void
}

/*
 * Un solo botón "Filtrar" con todos los filtros en un desplegable (mismo patrón que
 * PantallaRecurso). Los filtros puestos se ven como chips que se quitan con su X.
 */
export default function FilterBar({ filters, values, onChange, onClear }: FilterBarProps) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierto(false)
    }
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false)
    document.addEventListener("mousedown", fuera)
    document.addEventListener("keydown", tecla)
    return () => {
      document.removeEventListener("mousedown", fuera)
      document.removeEventListener("keydown", tecla)
    }
  }, [abierto])

  if (!filters.length) return null
  const puestos = filters
    .filter((f) => values[f.key])
    .map((f) => ({ ...f, texto: f.options.find((o) => o.value === values[f.key])?.label ?? values[f.key] }))
  const campo = "w-full cursor-pointer rounded-xl border border-border bg-surface-alt px-3 py-2.5 font-body text-sm text-text outline-none transition focus:border-accent"

  return (
    <div ref={contenedor} className="relative flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls="menu-filtros-crud"
        className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 font-condensed text-sm font-semibold uppercase tracking-wider transition-colors ${
          abierto || puestos.length ? "border-accent bg-accent/10 text-text" : "border-border bg-surface text-text-soft hover:border-accent hover:text-text"
        }`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-4 w-4" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" />
        </svg>
        {tr("Filtrar")}
        {puestos.length > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 font-condensed text-xs font-bold text-on-accent">{puestos.length}</span>
        )}
      </button>

      {puestos.map((p) => (
        <span key={p.key} className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-alt pl-3 pr-1 font-body text-xs text-text">
          <span className="text-text-muted">{p.label}:</span> {p.texto}
          <button
            type="button"
            onClick={() => onChange(p.key, "")}
            className="grid h-6 w-6 place-items-center rounded-full text-text-muted hover:bg-border hover:text-text"
            aria-label={tr("Quitar filtro {filtro}", { filtro: p.label.toLowerCase() })}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-3.5 w-3.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </span>
      ))}

      {abierto && (
        <div
          id="menu-filtros-crud"
          role="dialog"
          aria-label={tr("Filtros")}
          className="animar-entrada absolute left-0 top-full z-30 mt-2 flex w-[min(20rem,calc(100vw-3rem))] flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-2xl"
        >
          <p className="font-condensed text-xs font-bold uppercase tracking-wider text-text">{tr("Filtros")}</p>
          {filters.map((filter) => (
            <label key={filter.key} className="flex flex-col gap-1.5">
              <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{filter.label}</span>
              <select value={values[filter.key] ?? ""} onChange={(e) => onChange(filter.key, e.target.value)} className={campo}>
                <option value="">{tr("Todos")}</option>
                {filter.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          ))}
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            <button
              type="button"
              onClick={onClear}
              disabled={puestos.length === 0}
              className="font-condensed text-sm font-semibold uppercase tracking-wider text-accent underline-offset-4 hover:underline disabled:opacity-40 disabled:hover:no-underline"
            >
              {tr("Quitar todos")}
            </button>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="inline-flex h-10 items-center rounded-full bg-accent px-5 font-condensed text-sm font-semibold uppercase tracking-wider text-on-accent transition-colors hover:bg-accent-strong"
            >
              {tr("Listo")}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
