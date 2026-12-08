import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useState } from "react"
import { clienteHttp } from "@/nucleo/http/clienteHttp"
import { recursoApi } from "@/compartido/api/recursos"
import AgendaSemanal, { type EventoAgenda } from "@/compartido/ui/AgendaSemanal"
import PantallaRecurso, { claseEntrada } from "@/compartido/ui/PantallaRecurso"
import { horarios } from "@/app/admin/recursos"

interface Props {
  // Administrador de sede: la agenda y los bloques son solo de su sede
  sedeFija: number | null
  privilegios?: string[]
}

/*
 * Agenda de programas de formación (reemplaza al módulo Horarios): la semana de la sede
 * con clases, castings y talleres, y debajo los bloques semanales de cada grupo.
 */
export default function AgendaProgramasScreen({ sedeFija, privilegios }: Props) {
  const [sedes, setSedes] = useState<{ idSede: number; nombre: string }[]>([])
  const [sede, setSede] = useState<string>(sedeFija ? String(sedeFija) : "")
  const [cambios, setCambios] = useState(0)

  useEffect(() => {
    if (sedeFija) return
    recursoApi.opciones<{ idSede: number; nombre: string }>("/sedes/disponibles").then(setSedes).catch(() => setSedes([]))
  }, [sedeFija])

  const cargar = useCallback(
    (desde: string) => clienteHttp.get<EventoAgenda[]>(`/agenda?desde=${desde}&dias=7${sede ? `&sede=${sede}` : ""}`),
    [sede],
  )

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-accent">{tr("Clases")}</p>
          <h1 className="display mt-2 text-4xl text-text sm:text-5xl">{tr("Agenda de programas de formación")}</h1>
          <p className="mt-2 font-body text-sm text-text-soft">
            {tr("La semana de cada sede: clases de los grupos, castings y talleres. Los bloques de clase se editan abajo.")}
          </p>
        </div>
        {!sedeFija && (
          <label className="flex flex-col gap-1.5 md:w-56">
            <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Sede")}</span>
            <select value={sede} onChange={(e) => setSede(e.target.value)} className={`${claseEntrada} cursor-pointer`}>
              <option value="">{tr("Todas las sedes")}</option>
              {sedes.map((s) => <option key={s.idSede} value={s.idSede}>{s.nombre}</option>)}
            </select>
          </label>
        )}
      </header>

      <AgendaSemanal cargar={cargar} recargar={cambios} />

      <PantallaRecurso
        definicion={horarios}
        sedeFija={sedeFija}
        privilegios={privilegios}
        alCreado={() => setCambios((n) => n + 1)}
      />
    </div>
  )
}
