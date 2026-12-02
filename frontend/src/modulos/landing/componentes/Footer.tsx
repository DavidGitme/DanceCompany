import { useIdioma } from "@/nucleo/i18n/useIdioma"

const columns = [
  {
    title: "Compañía",
    links: [
      "Nosotros",
      "Historia",
      "Instructores",
      "Prensa",
      "Trabaja con nosotros",
    ],
  },
  {
    title: "Servicios",
    links: [
      "Clases de Hip Hop",
      "Breaking",
      "Popping & Locking",
      "Freestyle",
      "Alquiler de aulas",
    ],
  },
  {
    title: "Ayuda",
    links: [
      "Preguntas frecuentes",
      "Políticas de cancelación",
      "Términos y condiciones",
      "Privacidad",
    ],
  },
  {
    title: "Contacto",
    links: [
      "info@fandadance.co",
      "+57 300 123 4567",
      "Bello, Antioquia",
      "Copacabana, Antioquia",
    ],
  },
]

// Hover morado (corporativo) para todo el texto del footer y foco visible para teclado
const hoverMorado =
  "transition-colors duration-200 hover:text-purple-700 dark:hover:text-purple-400"
const focoVisible =
  "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple-700 dark:focus-visible:outline-purple-400"

const socials = [
  {
    name: "Instagram",
    href: "https://instagram.com",
    icon: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    name: "TikTok",
    href: "https://tiktok.com",
    icon: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.75a4.85 4.85 0 01-1.01-.06z" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    href: "https://youtube.com",
    icon: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    name: "Facebook",
    href: "https://facebook.com",
    icon: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
]

// Software de terceros que usa la plataforma (verificado contra package.json y requirements.txt)
const licencias = [
  {
    grupo: "Interfaz",
    items: [
      ["React y React DOM", "MIT"],
      ["Vite", "MIT"],
      ["Tailwind CSS", "MIT"],
      ["TypeScript", "Apache-2.0"],
      ["Heroicons", "MIT"],
    ],
  },
  {
    grupo: "Servidor",
    items: [
      ["FastAPI", "MIT"],
      ["Uvicorn", "BSD-3-Clause"],
      ["Pydantic", "MIT"],
      ["SQLAlchemy", "MIT"],
      ["psycopg", "LGPL-3.0"],
      ["PyJWT", "MIT"],
      ["pwdlib y argon2-cffi", "MIT"],
      ["email-validator", "Unlicense"],
      ["python-multipart", "Apache-2.0"],
      ["vercel-blob", "MIT"],
    ],
  },
  {
    grupo: "Tipografías",
    items: [
      ["Anton", "OFL-1.1"],
      ["Barlow Condensed", "OFL-1.1"],
      ["Inter", "OFL-1.1"],
      ["Big Shoulders Display", "OFL-1.1"],
    ],
  },
]

export default function Footer() {
  const { t } = useIdioma()
  return (
    <footer className="relative bg-page border-t border-border overflow-hidden">
      <div className="max-w-[88rem] mx-auto px-6 pt-16 pb-8 relative z-10">
        <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-12 mb-16">
          <div className="lg:col-span-2">
            <p
              className={`font-body text-sm text-text-soft leading-relaxed max-w-xs ${hoverMorado}`}
            >
              {t(
                "La academia de Hip Hop urbano más auténtica de Antioquia. Movimiento, cultura y comunidad desde 2016.",
              )}
            </p>
            <div className="flex gap-3 mt-6">
              {socials.map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.name}
                  className="grid h-10 w-10 place-items-center rounded-full border border-border text-text-soft hover:text-purple-700 hover:border-purple-700 dark:hover:text-purple-400 dark:hover:border-purple-400 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700 dark:focus-visible:outline-purple-400"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {columns.map((col, ci) => (
            <div key={col.title}>
              <h4 className="font-condensed font-bold text-xs uppercase tracking-[0.2em] text-accent mb-4">
                ({String(ci + 1).padStart(2, "0")}) {t(col.title)}
              </h4>
              <ul className="flex flex-col gap-2.5">
                {col.links.map((link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className={`font-body text-sm text-text-soft ${hoverMorado} ${focoVisible}`}
                    >
                      {t(link)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-8 flex flex-col sm:flex-row justify-between gap-4 items-center">
          <p className={`font-body text-xs text-text-soft ${hoverMorado}`}>
            © {new Date().getFullYear()} F&A Dance Company.{" "}
            {t("Todos los derechos reservados.")}
          </p>
          <div className="flex gap-6">
            {["Privacidad", "Términos", "Cookies"].map((link) => (
              <a
                key={link}
                href="#"
                className={`font-body text-xs text-text-soft ${hoverMorado} ${focoVisible}`}
              >
                {t(link)}
              </a>
            ))}
          </div>
        </div>

        <details className="group mt-6 border-t border-border pt-4">
          <summary
            className={`inline-flex cursor-pointer list-none items-center gap-2 font-condensed text-xs font-bold uppercase tracking-[0.2em] text-text-soft ${hoverMorado} ${focoVisible}`}
          >
            {t("Licencias de código abierto")}
            <svg
              className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m19.5 8.25-7.5 7.5-7.5-7.5"
              />
            </svg>
          </summary>
          <div className="mt-4 grid gap-6 sm:grid-cols-3">
            {licencias.map((g) => (
              <div key={g.grupo}>
                <p className="mb-2 font-condensed text-xs font-bold uppercase tracking-[0.2em] text-accent">
                  {t(g.grupo)}
                </p>
                <ul className="flex flex-col gap-1">
                  {g.items.map(([nombre, licencia]) => (
                    <li
                      key={nombre}
                      className="flex justify-between gap-3 font-body text-xs text-text-soft"
                    >
                      <span>{nombre}</span>
                      <span className="font-condensed font-semibold tracking-wide">
                        {licencia}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 font-body text-xs text-text-soft">
            {t(
              "Cada componente conserva los derechos de sus autores y se distribuye bajo la licencia indicada.",
            )}
          </p>
        </details>
      </div>
    </footer>
  )
}
