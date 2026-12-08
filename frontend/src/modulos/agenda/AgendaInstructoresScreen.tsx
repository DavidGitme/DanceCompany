import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useState } from "react"
import { clienteHttp } from "@/nucleo/http/clienteHttp"
import { recursoApi } from "@/compartido/api/recursos"
import AgendaSemanal, { type EventoAgenda } from "@/compartido/ui/AgendaSemanal"
import { claseEntrada } from "@/compartido/ui/PantallaRecurso"

interface Props {
  sedeFija: number | null
}

/*
 * Agenda de instructores: la semana de un instructor con sus clases, castings y talleres.
 * Sirve para ver huecos antes de asignarle un grupo, un casting o un taller.
 */
export default function AgendaInstructoresScreen({ sedeFija }: Props) {
  const [instructores, setInstructores] = useState<{ idInstructor: number; nombre: string }[]>([])
  const [instructor, setInstructor] = useState("")

  useEffect(() => {
    recursoApi
      .listar<{ idInstructor: number; nombre: string }>("/instructores", { estado: 1, tamano: 100, ...(sedeFija ? { sede: sedeFija } : {}) })
      .then((r) => {
        setInstructores(r.datos)
        setInstructor((actual) => actual || (r.datos[0] ? String(r.datos[0].idInstructor) : ""))
      })
      .catch(() => setInstructores([]))
  }, [sedeFija])

  const cargar = useCallback(
    async (desde: string) =>
      instructor ? clienteHttp.get<EventoAgenda[]>(`/agenda?desde=${desde}&dias=7&instructor=${instructor}`) : [],
    [instructor],
  )

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-accent">{tr("Gestión humana")}</p>
          <h1 className="display mt-2 text-4xl text-text sm:text-5xl">{tr("Agenda de instructores")}</h1>
          <p className="mt-2 font-body text-sm text-text-soft">
            {tr("Clases, castings y talleres de cada instructor en la semana. Un instructor no puede tener dos actividades a la misma hora.")}
          </p>
        </div>
        <label className="flex flex-col gap-1.5 md:w-64">
          <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Instructor")}</span>
          <select value={instructor} onChange={(e) => setInstructor(e.target.value)} className={`${claseEntrada} cursor-pointer`}>
            {instructores.length === 0 && <option value="">{tr("No hay instructores activos")}</option>}
            {instructores.map((i) => <option key={i.idInstructor} value={i.idInstructor}>{i.nombre}</option>)}
          </select>
        </label>
      </header>
      <AgendaSemanal cargar={cargar} recargar={instructor} />
    </div>
  )
}
