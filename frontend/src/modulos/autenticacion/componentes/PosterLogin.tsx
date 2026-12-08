import bailarina from "@/recursos/hero-bailarina.webp"
import logoFna from "@/recursos/logo-fna.webp"
import { tr } from "@/nucleo/i18n/IdiomaContext"

/*
 * Póster de marca del inicio de sesión.
 * Escritorio: columna izquierda a toda la altura. Móvil: cabecera compacta sobre el formulario.
 * Es un afiche: mismos colores en claro y oscuro (estilos .login-* en index.css).
 * Diseño: Figma "DanceFlow — Login rediseño".
 */

interface PosterLoginProps {
  onBack: () => void
  isDark: boolean
  onAlternarTema: () => void
}

const DATOS = [
  { valor: "2", etiqueta: "Sedes" },
  { valor: "2016", etiqueta: "Desde" },
  { valor: "Hip Hop", etiqueta: "Danza urbana" },
]

export default function PosterLogin({ onBack, isDark, onAlternarTema }: PosterLoginProps) {
  return (
    <section
      aria-label={tr("F&A Dance Company")}
      className="login-poster relative isolate h-60 overflow-hidden rounded-3xl text-purple-50 sm:h-72 lg:h-full lg:rounded-[1.75rem]"
    >
      {/* Iniciales en contorno, cortadas por el borde del afiche */}
      <span
        aria-hidden="true"
        className="login-marca-agua pointer-events-none absolute -left-3 -top-8 select-none font-display text-[12.5rem] leading-[0.8] lg:-left-8 lg:-top-14 lg:text-[clamp(22rem,36vw,35rem)]"
      >
        F&amp;A
      </span>

      {/* La bailarina de la marca, anclada abajo a la derecha */}
      <img
        src={bailarina}
        alt=""
        width={632}
        height={980}
        draggable={false}
        className="login-bailarina absolute bottom-0 -right-2 h-[94%] w-auto max-w-none select-none object-contain object-bottom sm:right-4 lg:-right-[2%] lg:h-[86%]"
      />

      {/* Sombra para que el lema se lea sobre la foto */}
      <div aria-hidden="true" className="login-poster-sombra absolute inset-0" />

      {/* Cabecera: logo (vuelve a la landing) y, en móvil, el cambio de tema */}
      <div className="absolute inset-x-4 top-4 flex items-start justify-between sm:inset-x-6 sm:top-6 lg:inset-x-10 lg:top-9">
        <button
          type="button"
          onClick={onBack}
          aria-label={tr("Ir al inicio de F&A Dance Company")}
          className="group flex items-center gap-3 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple-50"
        >
          <img src={logoFna} alt="" width={44} height={44} className="h-10 w-10 object-contain opacity-90 transition-opacity group-hover:opacity-100 lg:h-11 lg:w-11" />
          <span className="flex flex-col text-left leading-none">
            <span className="font-display text-lg uppercase lg:text-xl">F&amp;A Dance</span>
            <span className="mt-1 font-condensed text-[10px] font-semibold uppercase tracking-[0.3em] text-purple-50/70">Company</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onAlternarTema}
          aria-label={isDark ? tr("Cambiar a modo claro") : tr("Cambiar a modo oscuro")}
          className="grid h-11 w-11 place-items-center rounded-full border border-purple-50/30 bg-purple-50/10 text-purple-50 backdrop-blur-sm transition-colors hover:bg-purple-50/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-50 lg:hidden"
        >
          <IconoTema isDark={isDark} />
        </button>
      </div>

      {/* Lema */}
      <div className="absolute bottom-5 left-5 right-5 sm:bottom-7 sm:left-7 lg:bottom-11 lg:left-11 lg:right-11">
        <p className="flex items-center gap-2.5 font-condensed text-[11px] font-bold uppercase tracking-[0.22em] text-purple-100 lg:text-sm">
          <span aria-hidden="true" className="h-0.5 w-6 bg-purple-400" />
          Bello · Copacabana
        </p>
        <p className="mt-2 font-display text-[2.6rem] uppercase leading-[0.88] sm:text-5xl lg:mt-4 lg:text-[clamp(4.5rem,6.6vw,6.5rem)]">
          {tr("Tu pista")}
          <br />
          {tr("te espera")}
        </p>
        <p className="mt-5 hidden max-w-sm font-body text-[1.0625rem] leading-relaxed text-purple-50/75 lg:block">
          {tr("Clases, horarios, asistencia y pagos de la academia en un solo lugar.")}
        </p>
        <dl className="mt-8 hidden gap-8 lg:flex">
          {DATOS.map((d) => (
            <div key={d.etiqueta} className="flex flex-col-reverse">
              <dt className="mt-1 font-condensed text-xs font-semibold uppercase tracking-[0.18em] text-purple-50/65">{tr(d.etiqueta)}</dt>
              <dd className="font-display text-[1.75rem] leading-none">{d.valor}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

export function IconoTema({ isDark }: { isDark: boolean }) {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
      {isDark ? (
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
      ) : (
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
      )}
    </svg>
  )
}
