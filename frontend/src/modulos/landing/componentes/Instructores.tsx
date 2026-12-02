import { useState, type KeyboardEvent } from "react"
import Reveal, { MaskLine } from "@/compartido/ui/Reveal"
import { useIdioma } from "@/nucleo/i18n/useIdioma"

const instructors = [
  {
    name: 'Carlos "Krazy" Vélez',
    specialty: "Breaking & Power Moves",
    description:
      "Campeón nacional de Breaking, 12 años de experiencia en competencias internacionales. Formado en la escuela neoyorquina.",
    img: "https://images.unsplash.com/photo-1769535348339-b004086b6809?w=600&h=800&fit=crop&auto=format",
  },
  {
    name: 'Valentina "Flame" Reyes',
    specialty: "New Style & Coreografía",
    description:
      "Coreógrafa y bailarina con presentaciones en festivales de toda Latinoamérica. Especialista en fusión urbana contemporánea.",
    img: "https://images.unsplash.com/photo-1759720107956-1cbad755e952?w=600&h=800&fit=crop&auto=format",
  },
  {
    name: 'Andrés "Flex" Montoya',
    specialty: "Popping & Locking",
    description:
      "Referente del Popping en Colombia, discípulo directo de maestros de la Costa Oeste. Instructor certificado internacionalmente.",
    img: "https://images.unsplash.com/photo-1724439692201-b991c941709f?w=600&h=800&fit=crop&auto=format",
  },
  {
    name: 'Daniela "Storm" García',
    specialty: "Freestyle & Krump",
    description:
      "Finalista del Battle of the Year Colombia 2022. Especialista en movimiento libre, expresión corporal y entrenamiento mental.",
    img: "https://images.unsplash.com/photo-1777158375313-60eb6dc76413?w=600&h=800&fit=crop&auto=format",
  },
]

export default function Instructors() {
  const { t } = useIdioma()
  const [activeIdx, setActiveIdx] = useState(0)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>, i: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      setActiveIdx(i)
    }
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault()
      setActiveIdx((i + 1) % instructors.length)
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault()
      setActiveIdx((i - 1 + instructors.length) % instructors.length)
    }
  }

  return (
    <section
      id="instructores"
      className="relative py-28 bg-surface-alt overflow-hidden"
    >
      <div className="max-w-[88rem] mx-auto px-6">
        <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
          <div>
            <Reveal>
              <span className="font-condensed text-sm uppercase tracking-[0.25em] text-accent font-semibold">
                (03) {t("El equipo")}
              </span>
            </Reveal>
            <Reveal
              variant="mask"
              as="h2"
              className="display text-[clamp(3rem,9vw,8rem)] text-text mt-4"
            >
              <MaskLine>{t("Nuestros")}</MaskLine>
              <MaskLine delay={150}>
                <span className="text-blush">{t("instructores")}</span>
              </MaskLine>
            </Reveal>
          </div>
          <span className="display text-5xl text-text-muted" aria-hidden="true">
            ({String(instructors.length).padStart(2, "0")})
          </span>
        </div>

        <div
          className="flex flex-col lg:flex-row gap-2 lg:h-[580px]"
          role="list"
          aria-label={t("Instructores")}
        >
          {instructors.map((inst, i) => {
            const active = activeIdx === i
            return (
              <div
                key={inst.name}
                role="listitem"
                tabIndex={0}
                aria-current={active}
                onMouseEnter={() => setActiveIdx(i)}
                onFocus={() => setActiveIdx(i)}
                onClick={() => setActiveIdx(i)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={[
                  "group relative overflow-hidden cursor-pointer bg-purple-900 outline-none",
                  "focus-visible:ring-2 focus-visible:ring-accent",
                  "transition-[flex-grow,height] duration-700 ease-[cubic-bezier(0.77,0,0.18,1)]",
                  "motion-reduce:transition-none",
                  active
                    ? "h-[28rem] lg:h-auto lg:flex-[6]"
                    : "h-20 lg:h-auto lg:flex-[1]",
                  "lg:basis-0 lg:min-w-0",
                ].join(" ")}
              >
                <img
                  src={inst.img}
                  alt={inst.name}
                  className={[
                    "absolute inset-0 w-full h-full object-cover object-[center_25%] transition-all duration-700 motion-reduce:transition-none",
                    active
                      ? "scale-100 grayscale-[30%]"
                      : "scale-110 grayscale",
                  ].join(" ")}
                />
                <div className="absolute inset-0 bg-purple-900/45 mix-blend-multiply" />
                <div
                  className={[
                    "absolute inset-0 bg-gradient-to-t transition-opacity duration-500",
                    active
                      ? "from-black/90 via-black/20 to-transparent"
                      : "from-black/75 to-black/55",
                  ].join(" ")}
                />

                <span className="absolute left-5 top-4 font-condensed text-sm text-white/80">
                  ({String(i + 1).padStart(2, "0")})
                </span>

                <span
                  className={[
                    "absolute font-display uppercase text-white tracking-wide transition-opacity duration-300",
                    "left-14 top-1/2 -translate-y-1/2 text-xl",
                    "lg:left-1/2 lg:top-auto lg:bottom-8 lg:-translate-x-1/2 lg:translate-y-0",
                    "lg:text-3xl lg:[writing-mode:vertical-rl] lg:rotate-180",
                    active ? "opacity-0" : "opacity-100 delay-300",
                  ].join(" ")}
                >
                  {inst.name.replace(/ ".*" /, " ")}
                </span>

                <div
                  className={[
                    "absolute left-0 bottom-0 p-6 lg:p-8 w-full lg:w-[30rem] transition-all duration-500 motion-reduce:transition-none",
                    active
                      ? "opacity-100 translate-y-0 delay-300"
                      : "opacity-0 translate-y-4 pointer-events-none",
                  ].join(" ")}
                >
                  <span className="font-condensed text-sm uppercase tracking-[0.2em] text-[#dcc8db]">
                    {t(inst.specialty)}
                  </span>
                  <h3 className="display text-4xl lg:text-6xl text-white mt-2 mb-3">
                    {inst.name}
                  </h3>
                  <p className="font-body text-sm lg:text-base text-white/85 leading-relaxed">
                    {t(inst.description)}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
