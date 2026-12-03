import { useEffect } from "react"
import { useIdioma } from "@/nucleo/i18n/useIdioma"
import { ES_BORRADOR, type SeccionLegal } from "@/modulos/autenticacion/legal/textosLegales"
import { CONTACTO } from "@/nucleo/contacto"
import logoFna from "@/recursos/logo-fna.webp"
import { licencias } from "../datos/licencias"

/*
 * Páginas públicas sin la landing completa: /aviso-legal, /politica-de-privacidad
 * y la vista de "página no encontrada". La 404 real (código HTTP) la da Vercel con
 * public/404.html; esta vista cubre rutas internas que lleguen a la SPA.
 */

function Marco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const { t } = useIdioma()
  useEffect(() => {
    const anterior = document.title
    document.title = `${titulo} · ${CONTACTO.nombre}`
    return () => {
      document.title = anterior
    }
  }, [titulo])

  return (
    <div className="min-h-screen bg-page">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-6 py-4">
          <a href="/" className="flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            <img src={logoFna} alt="" width={40} height={40} className="h-10 w-auto object-contain brightness-0 opacity-85 dark:brightness-100 dark:opacity-100" />
            <span className="font-condensed text-sm font-bold uppercase tracking-[0.2em] text-text">{CONTACTO.nombre}</span>
          </a>
          <a href="/" className="font-condensed text-sm font-semibold uppercase tracking-wider text-accent underline-offset-4 hover:underline">
            {t("Volver al inicio")}
          </a>
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="font-display text-4xl uppercase text-text md:text-5xl">{titulo}</h1>
        {children}
      </main>
    </div>
  )
}

export function PaginaLegal({ titulo, secciones }: { titulo: string; secciones: SeccionLegal[] }) {
  const { t } = useIdioma()
  return (
    <Marco titulo={titulo}>
      {ES_BORRADOR && (
        <p className="mt-6 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 font-body text-sm text-amber-800 dark:text-amber-200">
          {t("Borrador pendiente de aprobación por la academia.")}
        </p>
      )}
      <div className="mt-8 font-body text-base text-text-soft">
        {secciones.map((s) => (
          <section key={s.titulo} className="mb-8">
            <h2 className="mb-2 font-condensed text-lg font-bold uppercase tracking-wider text-text">{s.titulo}</h2>
            {s.parrafos.map((p, i) => (
              <p key={i} className="mb-3 leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
    </Marco>
  )
}

// Enlace al texto oficial de cada licencia (SPDX)
const textoLicencia = (id: string) => `https://spdx.org/licenses/${id}.html`

export function PaginaLicencias() {
  const { t } = useIdioma()
  return (
    <Marco titulo={t("Licencias de código abierto")}>
      <p className="mt-6 font-body text-base leading-relaxed text-text-soft">
        {t("La plataforma de F&A Dance Company se construye con software libre. Estos son los componentes de terceros que usa y la licencia de cada uno.")}
      </p>
      <div className="mt-10 flex flex-col gap-8">
        {licencias.map((g) => (
          <section key={g.grupo} aria-labelledby={`licencias-${g.grupo}`}>
            <h2 id={`licencias-${g.grupo}`} className="mb-3 font-condensed text-sm font-bold uppercase tracking-[0.2em] text-accent">{t(g.grupo)}</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {g.items.map(([nombre, licencia]) => (
                <li key={nombre} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <span className="font-body text-base text-text">{nombre}</span>
                  <a
                    href={textoLicencia(licencia)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("Licencia {licencia} de {nombre} (se abre en una pestaña nueva)", { licencia, nombre })}
                    className="shrink-0 rounded-full border border-border bg-surface-alt px-3 py-1 font-condensed text-sm font-semibold tracking-wide text-text-soft transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {licencia}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-8 font-body text-sm text-text-muted">
        {t("Cada componente conserva los derechos de sus autores y se distribuye bajo la licencia indicada.")}
      </p>
    </Marco>
  )
}

export function PaginaNoEncontrada() {
  const { t } = useIdioma()
  return (
    <Marco titulo={t("Página no encontrada")}>
      <p className="mt-6 font-body text-lg text-text-soft">
        {t("Este paso no está en la coreografía. La página que buscas no existe o cambió de lugar.")}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a href="/" className="rounded-full bg-accent px-6 py-3 font-condensed text-sm font-bold uppercase tracking-wider text-on-accent">
          {t("Volver al inicio")}
        </a>
        <a href="/#sedes" className="rounded-full border border-accent px-6 py-3 font-condensed text-sm font-bold uppercase tracking-wider text-accent">
          {t("Ver sedes y horarios")}
        </a>
      </div>
    </Marco>
  )
}
