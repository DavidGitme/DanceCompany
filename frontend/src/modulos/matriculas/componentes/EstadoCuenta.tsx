import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useEffect, useId, useRef, useState } from "react"
import {
  Icono,
  claseBotonIcono,
  claseBotonPrincipal,
  claseBotonSecundario,
  hoverNeutro,
} from "@/compartido/ui/PantallaRecurso"
import StatusBadge from "@/compartido/ui/StatusBadge"
import { mensajeError } from "@/compartido/api/recursos"
import { clienteHttp } from "@/nucleo/http/clienteHttp"

/*
 * Estado de cuenta de una matrícula: cargos (matrícula y cuentas de cobro), pagos y
 * saldo acumulado. Reemplaza el módulo independiente "Estado de cuenta". Se imprime o
 * se guarda como PDF desde el navegador con una hoja propia, sin depender del panel.
 */

interface Movimiento {
  fecha: string
  tipo: "cargo" | "pago"
  concepto: string
  numero: string | null
  cargo: string
  abono: string
  saldo: string
  detalle: string | null
}

interface Cobro {
  numero: string
  fecha_pago: string
  fecha_limite: string
  valor_pagar: string
  valorPagado: string
  saldo: string
  estado: string
}

export interface EstadoCuentaDto {
  matricula: {
    idMatricula: number
    estudiante: string
    documento: string
    grupo: string
    sede: string
    nivel: string
    estilo: string
    plan: string | null
    cuotas: number | null
    fecha_matricula: string
    estado: string
  }
  responsablesPago: string[]
  cobros: Cobro[]
  movimientos: Movimiento[]
  totalCargos: string
  totalPagado: string
  saldo: string
  generado: string
}

const pesos = (v: string | number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(v))
const fecha = (v: string) =>
  new Date(`${v.slice(0, 10)}T00:00:00`).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
const escapar = (t: string) =>
  t.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  )

// Hoja imprimible: HTML propio con la marca, para imprimir o "Guardar como PDF"
function hojaImprimible(e: EstadoCuentaDto): string {
  const m = e.matricula
  const filas = e.movimientos
    .map(
      (x) => `<tr><td>${fecha(x.fecha)}</td><td>${escapar(x.concepto)}${
        x.detalle ? `<small>${escapar(x.detalle)}</small>` : ""
      }</td>
        <td class="n">${
          Number(x.cargo) ? pesos(x.cargo) : ""
        }</td><td class="n">${
          Number(x.abono) ? pesos(x.abono) : ""
        }</td><td class="n">${pesos(x.saldo)}</td></tr>`,
    )
    .join("")
  const cobros = e.cobros
    .map(
      (c) =>
        `<tr><td>${c.numero}</td><td>${fecha(c.fecha_limite)}</td><td class="n">${pesos(c.valor_pagar)}</td><td class="n">${pesos(c.saldo)}</td><td>${escapar(c.estado)}</td></tr>`,
    )
    .join("")
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estado de cuenta · ${escapar(m.estudiante)}</title>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>
@page{size:letter;margin:16mm}*{box-sizing:border-box}body{font-family:Inter,Arial,sans-serif;color:#1d1528;margin:0;font-size:12px}
header{background:#1a1624;color:#f4f0f9;padding:22px 26px;border-radius:16px;display:flex;justify-content:space-between;align-items:flex-end}
.marca{font-family:Anton,Impact,sans-serif;font-size:20px;text-transform:uppercase;letter-spacing:1px}.marca span{color:#b4a2d6}
h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:34px;line-height:.95;margin:14px 0 0}
.meta{font-family:'Barlow Condensed',Arial Narrow,sans-serif;text-transform:uppercase;letter-spacing:2px;font-size:11px;color:#b4a2d6;text-align:right}
.datos{display:grid;grid-template-columns:repeat(3,1fr);gap:10px 18px;margin:18px 2px}.datos b{display:block;font-family:'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:1.5px;font-size:10px;color:#6f6280}
.totales{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:6px 0 18px}.totales div{border:1px solid #ddd4e8;border-radius:12px;padding:12px 14px}
.totales b{display:block;font-family:'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:1.5px;font-size:10px;color:#6f6280}.totales strong{font-size:18px}
.saldo{background:#1a1624;color:#f4f0f9;border-color:#1a1624!important}.saldo b{color:#b4a2d6!important}
h2{font-family:'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:2px;font-size:13px;color:#5a4577;margin:18px 0 6px}
table{width:100%;border-collapse:collapse}th{text-align:left;font-family:'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:1.2px;font-size:10px;color:#6f6280;border-bottom:2px solid #1a1624;padding:6px 6px}
td{padding:7px 6px;border-bottom:1px solid #ddd4e8;vertical-align:top}td small{display:block;color:#6f6280}.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
footer{margin-top:22px;color:#6f6280;font-size:10px;text-align:center}
</style></head><body>
<header><div><div class="marca">F&amp;A <span>Dance</span> Company</div><h1>Estado de cuenta</h1></div>
<div class="meta">Matrícula #${m.idMatricula}<br>Generado ${new Date(e.generado).toLocaleString("es-CO")}</div></header>
<section class="datos">
<div><b>Estudiante</b>${escapar(m.estudiante)}<br>${escapar(m.documento)}</div>
<div><b>Grupo</b>${escapar(m.grupo)}<br>${escapar(m.nivel)} · ${escapar(m.estilo)} · ${escapar(m.sede)}</div>
<div><b>Plan</b>${escapar(m.plan ?? "—")}${
    m.cuotas && m.cuotas > 1 ? ` en ${m.cuotas} cuotas` : ""
  }<br>Desde ${fecha(m.fecha_matricula)}</div>
<div style="grid-column:span 3"><b>Responsables de pago</b>${e.responsablesPago.map(escapar).join(" · ")}</div>
</section>
<section class="totales"><div><b>Total cargado</b><strong>${pesos(e.totalCargos)}</strong></div><div><b>Total pagado</b><strong>${pesos(e.totalPagado)}</strong></div>
<div class="saldo"><b>Saldo pendiente</b><strong>${pesos(e.saldo)}</strong></div></section>
<h2>Movimientos</h2><table><thead><tr><th>Fecha</th><th>Concepto</th><th class="n">Cargo</th><th class="n">Pago</th><th class="n">Saldo</th></tr></thead><tbody>${filas}</tbody></table>
<h2>Cuentas de cobro</h2><table><thead><tr><th>Número</th><th>Vence</th><th class="n">Valor</th><th class="n">Saldo</th><th>Estado</th></tr></thead><tbody>${cobros || '<tr><td colspan="5">Sin cuentas de cobro.</td></tr>'}</tbody></table>
<footer>F&amp;A Dance Company · Sedes Bello y Copacabana · Documento informativo generado desde DanceFlow</footer>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
</body></html>`
}

export default function EstadoCuenta({
  idMatricula,
  onCerrar,
}: {
  idMatricula: number
  onCerrar: () => void
}) {
  const [datos, setDatos] = useState<EstadoCuentaDto | null>(null)
  const [error, setError] = useState<string | null>(null)
  const tituloId = useId()
  const cerrarRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    clienteHttp
      .get<EstadoCuentaDto>(`/matriculas/${idMatricula}/estado-cuenta`)
      .then(setDatos)
      .catch((e) => setError(mensajeError(e)))
  }, [idMatricula])

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    cerrarRef.current?.focus()
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && onCerrar()
    document.addEventListener("keydown", alTeclear)
    return () => {
      document.removeEventListener("keydown", alTeclear)
      anterior?.focus?.()
    }
  }, [onCerrar])

  // Abre la hoja en una ventana nueva y lanza el diálogo de impresión (ahí se elige "Guardar como PDF")
  const imprimir = () => {
    if (!datos) return
    const ventana = window.open("", "_blank", "width=900,height=1100")
    if (!ventana) {
      setError(
        tr(
          "El navegador bloqueó la ventana. Permite las ventanas emergentes para imprimir.",
        ),
      )
      return
    }
    ventana.document.write(hojaImprimible(datos))
    ventana.document.close()
  }

  const m = datos?.matricula
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 animar-fondo"
      onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl animar-entrada"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div className="min-w-0">
            <p className="font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              {tr("Matrícula")} {m ? `#${m.idMatricula}` : ""}
            </p>
            <h2
              id={tituloId}
              className="mt-1 font-display text-2xl uppercase leading-none text-text"
            >
              {tr("Estado de cuenta")}
            </h2>
            {m && (
              <p className="mt-1 truncate font-body text-sm text-text-soft">
                {m.estudiante} · {m.grupo} · {m.sede}
              </p>
            )}
          </div>
          <button
            ref={cerrarRef}
            type="button"
            onClick={onCerrar}
            className={`${claseBotonIcono} ${hoverNeutro}`}
            aria-label={tr("Cerrar")}
          >
            <Icono nombre="cerrar" clase="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 font-body text-sm text-red-600 dark:text-red-300"
            >
              {error}
            </p>
          )}
          {!datos && !error && (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="esqueleto h-10 rounded-xl" />
              ))}
            </div>
          )}
          {datos && (
            <>
              <dl className="grid gap-3 sm:grid-cols-3">
                {[
                  ["Total cargado", datos.totalCargos],
                  ["Total pagado", datos.totalPagado],
                  ["Saldo pendiente", datos.saldo],
                ].map(([etiqueta, valor], i) => (
                  <div
                    key={etiqueta}
                    className={`rounded-2xl border p-4 ${
                      i === 2
                        ? "border-transparent bg-accent text-on-accent"
                        : "border-border bg-surface-alt"
                    }`}
                  >
                    <dt
                      className={`font-condensed text-xs font-semibold uppercase tracking-wider ${
                        i === 2 ? "opacity-80" : "text-text-muted"
                      }`}
                    >
                      {tr(etiqueta)}
                    </dt>
                    <dd className="mt-1 font-display text-3xl leading-none tabular-nums">
                      {pesos(valor)}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 font-body text-xs text-text-muted">
                {tr("Plan")}: {m?.plan ?? "—"}
                {m?.cuotas && m.cuotas > 1
                  ? ` · ${m.cuotas} ${tr("cuotas")}`
                  : ""}{" "}
                · {tr("Responsables de pago")}:{" "}
                {datos.responsablesPago.join(", ")}
              </p>

              <h3 className="mt-6 font-condensed text-xs font-bold uppercase tracking-[0.2em] text-accent">
                {tr("Cargos, pagos y saldos")}
              </h3>
              <div className="mt-2 overflow-x-auto rounded-2xl border border-border">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-surface-alt/60">
                      {["Fecha", "Concepto", "Cargo", "Pago", "Saldo"].map(
                        (t, i) => (
                          <th
                            key={t}
                            scope="col"
                            className={`px-4 py-2.5 font-condensed text-xs font-semibold uppercase tracking-wider text-text-muted ${
                              i > 1 ? "text-right" : ""
                            }`}
                          >
                            {tr(t)}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {datos.movimientos.map((x, i) => (
                      <tr
                        key={i}
                        className="border-b border-border last:border-0"
                      >
                        <td className="whitespace-nowrap px-4 py-2.5 font-body text-sm text-text-soft">
                          {fecha(x.fecha)}
                        </td>
                        <td className="px-4 py-2.5 font-body text-sm text-text">
                          {x.concepto}
                          {x.detalle && (
                            <span className="block text-xs text-text-muted">
                              {x.detalle}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-body text-sm tabular-nums text-text">
                          {Number(x.cargo) ? pesos(x.cargo) : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right font-body text-sm tabular-nums text-emerald-700 dark:text-emerald-300">
                          {Number(x.abono) ? `− ${pesos(x.abono)}` : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right font-body text-sm font-semibold tabular-nums text-text">
                          {pesos(x.saldo)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className="mt-6 font-condensed text-xs font-bold uppercase tracking-[0.2em] text-accent">
                {tr("Cuentas de cobro")}
              </h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {datos.cobros.map((c) => (
                  <li
                    key={c.numero}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
                  >
                    <span>
                      <span className="block font-condensed text-base tracking-wider text-text">
                        {c.numero}
                      </span>
                      <span className="font-body text-xs text-text-muted">
                        {tr("Vence")} {fecha(c.fecha_limite)} ·{" "}
                        {pesos(c.valor_pagar)}
                      </span>
                    </span>
                    <StatusBadge status={c.estado} />
                  </li>
                ))}
                {!datos.cobros.length && (
                  <li className="font-body text-sm text-text-muted">
                    {tr("Sin cuentas de cobro.")}
                  </li>
                )}
              </ul>
            </>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-3 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCerrar}
            className={claseBotonSecundario}
          >
            {tr("Cerrar")}
          </button>
          <button
            type="button"
            onClick={imprimir}
            disabled={!datos}
            className={claseBotonSecundario}
            title={tr("En el diálogo de impresión elige «Guardar como PDF»")}
          >
            {tr("Descargar PDF")}
          </button>
          <button
            type="button"
            onClick={imprimir}
            disabled={!datos}
            className={claseBotonPrincipal}
          >
            {tr("Imprimir")}
          </button>
        </footer>
      </section>
    </div>
  )
}
