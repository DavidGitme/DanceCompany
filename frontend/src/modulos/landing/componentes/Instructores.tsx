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

/*
 * Equipo en cuadrícula simétrica: cuatro tarjetas del mismo tamaño (retrato 3:4).
 * Escritorio: 4 columnas; tablet: 2; móvil: carrusel que se desliza con el dedo.
 * La foto pasa de gris a color y la descripción aparece al pasar el mouse o con el foco;
 * en pantallas táctiles la descripción se ve siempre.
 */
export default function Instructors() {
  const { t } = useIdioma()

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
      </div>

      <Reveal delay={150}>
      <ul
        aria-label={t("Instructores")}
        className="mx-auto flex max-w-[88rem] snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 scroll-px-6 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4 lg:gap-5"
      >
        {instructors.map((inst, i) => (
          <li key={inst.name} className="w-[78vw] max-w-[22rem] shrink-0 snap-start sm:w-auto sm:max-w-none">
            <article
              tabIndex={0}
              aria-labelledby={`instructor-${i}`}
              className="group relative aspect-[3/4] overflow-hidden lg:aspect-auto lg:h-[clamp(20rem,calc(100dvh-19rem),34rem)] rounded-[1.75rem] bg-purple-900 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface-alt"
            >
              <img
                src={inst.img}
                alt={inst.name}
                loading="lazy"
                decoding="async"
                width={600}
                height={800}
                className="absolute inset-0 h-full w-full object-cover object-[center_25%] grayscale transition-[filter,scale] duration-500 group-hover:scale-[1.04] group-hover:grayscale-0 group-focus:grayscale-0 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <div className="absolute inset-0 bg-purple-900/35 mix-blend-multiply" aria-hidden="true" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" aria-hidden="true" />

              <span className="absolute left-5 top-4 font-condensed text-sm text-white/80" aria-hidden="true">
                ({String(i + 1).padStart(2, "0")})
              </span>

              <div className="absolute inset-x-0 bottom-0 p-5 lg:p-6">
                <span className="font-condensed text-xs uppercase tracking-[0.2em] text-purple-100">{t(inst.specialty)}</span>
                <h3 id={`instructor-${i}`} className="display mt-1.5 text-[clamp(1.6rem,2.2vw,2.1rem)] leading-[0.95] text-white">
                  {inst.name}
                </h3>
                <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:grid-rows-[1fr] group-focus:grid-rows-[1fr] [@media(hover:none)]:grid-rows-[1fr] motion-reduce:transition-none">
                  <p className="overflow-hidden font-body text-sm leading-relaxed text-white/85">
                    <span className="block pt-2.5">{t(inst.description)}</span>
                  </p>
                </div>
              </div>
            </article>
          </li>
        ))}
      </ul>
      </Reveal>
    </section>
  )
}
