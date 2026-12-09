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

type Pestana = "calendario" | "bloques"

/*
 * Agenda de programas de formación (reemplaza al módulo Horarios). Dos pestañas:
 * el calendario de la semana (clases, castings y talleres, por sede y aula) y los
 * bloques semanales de clase de cada grupo, que son los que se crean y editan.
 */
export default function AgendaProgramasScreen({ sedeFija, privilegios }: Props) {
  const [pestana, setPestana] = useState<Pestana>("calendario")
  const [sedes, setSedes] = useState<{ idSede: number; nombre: string }[]>([])
  const [sede, setSede] = useState<string>(sedeFija ? String(sedeFija) : "")
  const [aulas, setAulas] = useState<{ idAula: number; capacidad: number }[]>([])
  const [aula, setAula] = useState("")
  const [cambios, setCambios] = useState(0)

  useEffect(() => {
    if (sedeFija) return
    recursoApi.opciones<{ idSede: number; nombre: string }>("/sedes/disponibles").then(setSedes).catch(() => setSedes([]))
  }, [sedeFija])

  // Las aulas dependen de la sede elegida
  useEffect(() => {
    setAula("")
    if (!sede) {
      setAulas([])
      return
    }
    recursoApi.opciones<{ idAula: number; capacidad: number }>("/grupos/aulas", { sede }).then(setAulas).catch(() => setAulas([]))
  }, [sede])

  const cargar = useCallback(
    (desde: string) => {
      const filtros = new URLSearchParams({ desde, dias: "7" })
      if (sede) filtros.set("sede", sede)
      if (aula) filtros.set("aula", aula)
      return clienteHttp.get<EventoAgenda[]>(`/agenda?${filtros}`)
    },
    [sede, aula],
  )

  const pestanas: { id: Pestana; etiqueta: string; ayuda: string }[] = [
    { id: "calendario", etiqueta: "Calendario", ayuda: "La semana con clases, castings y talleres" },
    { id: "bloques", etiqueta: "Bloques semanales", ayuda: "Días y horas fijas de cada grupo" },
  ]

  return (
    <div className="flex flex-col gap-6">
      <header className="max-w-3xl">
        <p className="font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-accent">{tr("Clases")}</p>
        <h1 className="display mt-2 text-4xl text-text sm:text-5xl">{tr("Agenda de programas de formación")}</h1>
        <p className="mt-2 font-body text-sm text-text-soft">
          {tr("Mira la ocupación de cada sede y aula en la semana. Los días y horas fijas de cada grupo se definen en Bloques semanales.")}
        </p>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div role="tablist" aria-label={tr("Vista")} className="inline-flex w-full rounded-full border border-border bg-surface p-1 sm:w-auto">
          {pestanas.map((p) => {
            const activa = pestana === p.id
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                id={`pestana-${p.id}`}
                aria-selected={activa}
                aria-controls={`panel-${p.id}`}
                title={tr(p.ayuda)}
                onClick={() => setPestana(p.id)}
                className={`h-11 flex-1 rounded-full px-5 font-condensed text-sm font-semibold uppercase tracking-wider transition-colors sm:flex-none lg:h-10 ${
                  activa ? "bg-accent text-on-accent" : "text-text-soft hover:text-text"
                }`}
              >
                {tr(p.etiqueta)}
              </button>
            )
          })}
        </div>

        {pestana === "calendario" && (
          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
            {!sedeFija && (
              <label className="flex flex-col gap-1.5 sm:w-52">
                <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Sede")}</span>
                <select value={sede} onChange={(e) => setSede(e.target.value)} className={`${claseEntrada} cursor-pointer`}>
                  <option value="">{tr("Todas las sedes")}</option>
                  {sedes.map((s) => <option key={s.idSede} value={s.idSede}>{s.nombre}</option>)}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1.5 sm:w-44">
              <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Aula")}</span>
              <select
                value={aula}
                onChange={(e) => setAula(e.target.value)}
                disabled={!sede}
                title={sede ? undefined : tr("Elige primero una sede")}
                className={`${claseEntrada} cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <option value="">{sede ? tr("Todas las aulas") : tr("Elige una sede")}</option>
                {aulas.map((a) => <option key={a.idAula} value={a.idAula}>{tr("Aula")} {a.idAula} · {a.capacidad} {tr("cupos")}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>

      <div role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`pestana-${pestana}`}>
        {pestana === "calendario" ? (
          <AgendaSemanal cargar={cargar} recargar={cambios} textoVacio={aula ? "Esta aula no tiene actividades esta semana." : undefined} />
        ) : (
          <PantallaRecurso
            definicion={horarios}
            sedeFija={sedeFija}
            privilegios={privilegios}
            alCreado={() => setCambios((n) => n + 1)}
          />
        )}
      </div>
    </div>
  )
}
