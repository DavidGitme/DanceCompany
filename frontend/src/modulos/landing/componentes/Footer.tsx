import { useIdioma } from "@/nucleo/i18n/useIdioma"
import { CONTACTO, enlaceWhatsApp, registrarClicWhatsApp } from "@/nucleo/contacto"

// Solo enlaces que llevan a algún lado: secciones de la landing, páginas legales o contacto real
type EnlaceFooter = { texto: string; href: string; externo?: boolean; traducir?: boolean }
const columns: { title: string; links: EnlaceFooter[] }[] = [
  { title: "Compañía", links: [
    { texto: "Nosotros", href: "#nosotros" }, { texto: "Instructores", href: "#instructores" },
    { texto: "Sedes", href: "#sedes" }, { texto: "Planes", href: "#planes" },
  ] },
  { title: "Servicios", links: [
    { texto: "Estilos de baile", href: "#estilos" }, { texto: "Preinscripción", href: "#preinscripcion" },
    { texto: "Alquiler de aulas", href: "#alquiler" },
  ] },
  { title: "Legal", links: [
    { texto: "Aviso legal", href: "/aviso-legal" },
    { texto: "Política de datos personales", href: "/politica-de-privacidad" },
  ] },
  { title: "Contacto", links: [
    { texto: CONTACTO.correo, href: `mailto:${CONTACTO.correo}`, traducir: false },
    { texto: `WhatsApp ${CONTACTO.telefonoVisible}`, href: enlaceWhatsApp(), externo: true, traducir: false },
    { texto: "Bello, Antioquia", href: "#sedes" }, { texto: "Copacabana, Antioquia", href: "#sedes" },
  ] },
]

// Hover morado (corporativo) para todo el texto del footer y foco visible para teclado
const hoverMorado = "transition-colors duration-200 hover:text-purple-700 dark:hover:text-purple-400"
const focoVisible =
  "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple-700 dark:focus-visible:outline-purple-400"

// Cuentas oficiales (TikTok y YouTube se quitaron: la academia no tiene cuenta todavía)
const socials = [
  {
    name: "Instagram",
    href: CONTACTO.instagram,
    icon: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    name: "Facebook",
    href: CONTACTO.facebook,
    icon: (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
]

// Software de terceros que usa la plataforma (verificado contra package.json y requirements.txt)
const licencias = [
  { grupo: "Interfaz", items: [
    ["React y React DOM", "MIT"], ["Vite", "MIT"], ["Tailwind CSS", "MIT"], ["TypeScript", "Apache-2.0"], ["Heroicons", "MIT"],
  ] },
  { grupo: "Servidor", items: [
    ["FastAPI", "MIT"], ["Uvicorn", "BSD-3-Clause"], ["Pydantic", "MIT"], ["SQLAlchemy", "MIT"], ["psycopg", "LGPL-3.0"],
    ["PyJWT", "MIT"], ["pwdlib y argon2-cffi", "MIT"], ["email-validator", "Unlicense"], ["python-multipart", "Apache-2.0"], ["vercel-blob", "MIT"],
  ] },
  { grupo: "Tipografías", items: [
    ["Anton", "OFL-1.1"], ["Barlow Condensed", "OFL-1.1"], ["Inter", "OFL-1.1"], ["Big Shoulders Display", "OFL-1.1"],
  ] },
]

export default function Footer() {
  const { t } = useIdioma()
  return (
    <footer className="relative bg-page border-t border-border overflow-hidden">
      <div className="max-w-[88rem] mx-auto px-6 pt-16 pb-8 relative z-10">
        <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-12 mb-16">
          <div className="lg:col-span-2">
            <p className={`font-body text-sm text-text-soft leading-relaxed max-w-xs ${hoverMorado}`}>
              {t("La academia de Hip Hop urbano más auténtica de Antioquia. Movimiento, cultura y comunidad desde 2016.")}
            </p>
            <div className="flex gap-3 mt-6">
              {socials.map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${s.name} (${t("se abre en una pestaña nueva")})`}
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
                  <li key={link.texto}>
                    <a
                      href={link.href}
                      {...(link.externo ? { target: "_blank", rel: "noopener noreferrer", onClick: () => registrarClicWhatsApp("footer") } : {})}
                      className={`font-body text-sm text-text-soft break-words ${hoverMorado} ${focoVisible}`}
                    >
                      {link.traducir === false ? link.texto : t(link.texto)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-8 flex flex-col sm:flex-row justify-between gap-4 items-center">
          <p className={`font-body text-xs text-text-soft ${hoverMorado}`}>© {new Date().getFullYear()} F&A Dance Company. {t("Todos los derechos reservados.")}</p>
          <div className="flex gap-6">
            {[
              { texto: "Privacidad", href: "/politica-de-privacidad" },
              { texto: "Aviso legal", href: "/aviso-legal" },
            ].map((link) => (
              <a key={link.texto} href={link.href} className={`font-body text-xs text-text-soft ${hoverMorado} ${focoVisible}`}>
                {t(link.texto)}
              </a>
            ))}
          </div>
        </div>

        <details className="group mt-6 border-t border-border pt-4">
          <summary className={`inline-flex cursor-pointer list-none items-center gap-2 font-condensed text-xs font-bold uppercase tracking-[0.2em] text-text-soft ${hoverMorado} ${focoVisible}`}>
            {t("Licencias de código abierto")}
            <svg className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          </summary>
          <div className="mt-4 grid gap-6 sm:grid-cols-3">
            {licencias.map((g) => (
              <div key={g.grupo}>
                <p className="mb-2 font-condensed text-xs font-bold uppercase tracking-[0.2em] text-accent">{t(g.grupo)}</p>
                <ul className="flex flex-col gap-1">
                  {g.items.map(([nombre, licencia]) => (
                    <li key={nombre} className="flex justify-between gap-3 font-body text-xs text-text-soft">
                      <span>{nombre}</span>
                      <span className="font-condensed font-semibold tracking-wide">{licencia}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 font-body text-xs text-text-soft">
            {t("Cada componente conserva los derechos de sus autores y se distribuye bajo la licencia indicada.")}
          </p>
        </details>
      </div>
    </footer>
  )
}