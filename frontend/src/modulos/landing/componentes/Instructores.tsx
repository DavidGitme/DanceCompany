import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import Reveal, { MaskLine } from "@/compartido/ui/Reveal"
import { useIdioma } from "@/nucleo/i18n/useIdioma"

const instructors = [
  {
    name: 'Carlos "Krazy" Vélez',
    specialty: "Breaking & Power Moves",
    description:
      "Campeón nacional de Breaking, 12 años de experiencia en competencias internacionales. Formado en la escuela neoyorquina.",
    img: "https://images.unsplash.com/photo-1769535348339-b004086b6809?w=900&h=1100&fit=crop&auto=format",
  },
  {
    name: 'Valentina "Flame" Reyes',
    specialty: "New Style & Coreografía",
    description:
      "Coreógrafa y bailarina con presentaciones en festivales de toda Latinoamérica. Especialista en fusión urbana contemporánea.",
    img: "https://images.unsplash.com/photo-1759720107956-1cbad755e952?w=900&h=1100&fit=crop&auto=format",
  },
  {
    name: 'Andrés "Flex" Montoya',
    specialty: "Popping & Locking",
    description:
      "Referente del Popping en Colombia, discípulo directo de maestros de la Costa Oeste. Instructor certificado internacionalmente.",
    img: "https://images.unsplash.com/photo-1724439692201-b991c941709f?w=900&h=1100&fit=crop&auto=format",
  },
  {
    name: 'Daniela "Storm" García',
    specialty: "Freestyle & Krump",
    description:
      "Finalista del Battle of the Year Colombia 2022. Especialista en movimiento libre, expresión corporal y entrenamiento mental.",
    img: "https://images.unsplash.com/photo-1777158375313-60eb6dc76413?w=900&h=1100&fit=crop&auto=format",
  },
]

const apodo = (nombre: string) => nombre.match(/"(.*)"/)?.[1] ?? ""
const sinApodo = (nombre: string) => nombre.replace(/ ".*" /, " ")

/*
 * Equipo en acordeón de paneles (como antes, pero simétrico):
 * - Escritorio: cuatro columnas del mismo alto. La activa se abre y las otras tres quedan
 *   exactamente del mismo ancho, con el número arriba y el nombre en vertical abajo.
 *   Pasar el mouse un instante, enfocar con teclado o hacer clic abre una columna.
 * - Móvil: filas que se abren hacia abajo.
 * La foto pasa de gris a color al abrirse. Con prefers-reduced-motion cambia sin animación.
 */
export default function Instructors() {
  const { t } = useIdioma()
  const [activeIdx, setActiveIdx] = useState(0)
  const intencion = useRef(0)

  useEffect(() => () => window.clearTimeout(intencion.current), [])

  // Una pausa corta antes de abrir con el mouse, para que cruzar por encima no lo mueva todo
  const alEntrar = (i: number) => {
    window.clearTimeout(intencion.current)
    intencion.current = window.setTimeout(() => setActiveIdx(i), 120)
  }

  const mover = (e: KeyboardEvent<HTMLDivElement>, i: number) => {
    setActiveIdx(i)
    ;(e.currentTarget.parentElement?.children[i] as HTMLElement | undefined)?.focus()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>, i: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      setActiveIdx(i)
    }
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault()
      mover(e, (i + 1) % instructors.length)
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault()
      mover(e, (i - 1 + instructors.length) % instructors.length)
    }
  }

  return (
    <section id="instructores" aria-labelledby="titulo-instructores" className="seccion relative bg-surface-alt overflow-hidden">
      <div className="max-w-[88rem] mx-auto px-6">
        <div className="mb-[clamp(1.5rem,4dvh,2.5rem)] flex flex-wrap items-end justify-between gap-6">
          <div>
            <Reveal>
              <span className="etiqueta-seccion">(04) {t("El equipo")}</span>
            </Reveal>
            <Reveal variant="mask" as="h2" className="titulo-seccion text-text mt-3">
              <span id="titulo-instructores">
                <MaskLine>{t("Nuestros")} <span className="text-blush">{t("instructores")}</span></MaskLine>
              </span>
            </Reveal>
          </div>
          <Reveal delay={120}>
            <p className="max-w-sm font-body text-text-soft md:text-right">
              {t("Bailarines activos que compiten, crean y enseñan lo que viven en la escena.")}
            </p>
          </Reveal>
        </div>

        <Reveal delay={150}>
          <div
            className="flex flex-col gap-3 lg:h-[clamp(20rem,calc(100dvh-19rem),34rem)] lg:flex-row"
            role="list"
            aria-label={t("Instructores")}
            onMouseLeave={() => window.clearTimeout(intencion.current)}
          >
            {instructors.map((inst, i) => {
              const active = activeIdx === i
              return (
                <div
                  key={inst.name}
                  role="listitem"
                  tabIndex={0}
                  aria-current={active}
                  aria-label={`${inst.name}, ${t(inst.specialty)}`}
                  data-activo={active || undefined}
                  onPointerEnter={(e) => e.pointerType === "mouse" && alEntrar(i)}
                  onFocus={() => setActiveIdx(i)}
                  onClick={() => setActiveIdx(i)}
                  onKeyDown={(e) => onKeyDown(e, i)}
                  className="panel-equipo group relative cursor-pointer overflow-hidden rounded-[1.75rem] bg-purple-900 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-alt"
                >
                  <img
                    src={inst.img}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width={900}
                    height={1100}
                    className="panel-equipo-foto absolute inset-0 h-full w-full object-cover object-[center_25%]"
                  />
                  <div className="absolute inset-0 bg-purple-900/40 mix-blend-multiply" aria-hidden="true" />
                  <div className="panel-equipo-velo absolute inset-0" aria-hidden="true" />

                  {/* Número y apodo arriba (en todas) */}
                  <div className="absolute inset-x-5 top-4 flex items-center justify-between gap-3 font-condensed text-sm text-white/80" aria-hidden="true">
                    <span>({String(i + 1).padStart(2, "0")})</span>
                    <span className="panel-equipo-apodo uppercase tracking-[0.25em]">{apodo(inst.name)}</span>
                  </div>

                  {/* Cerrada: nombre en vertical abajo (escritorio) o en una línea (móvil) */}
                  <span className="panel-equipo-vertical font-display uppercase text-white" aria-hidden="true">
                    {sinApodo(inst.name)}
                  </span>

                  {/* Abierta: ficha completa */}
                  <div className="panel-equipo-ficha absolute inset-x-0 bottom-0 p-6 lg:p-8">
                    <span className="font-condensed text-sm uppercase tracking-[0.2em] text-purple-100">{t(inst.specialty)}</span>
                    <h3 className="display mt-2 text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[0.9] text-white">{inst.name}</h3>
                    <p className="mt-3 max-w-md font-body text-sm leading-relaxed text-white/85 lg:text-base">{t(inst.description)}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
