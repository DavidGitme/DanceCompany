import { useIdioma } from "@/nucleo/i18n/useIdioma"
import { enlaceWhatsApp, registrarClicWhatsApp } from "@/nucleo/contacto"

/*
 * Botón flotante de WhatsApp (CTA principal de la landing).
 * Va abajo a la derecha con z-40: el aviso de cookies (z-85) queda por encima y no se tapa.
 * En pantallas muy anchas (2xl) muestra la etiqueta; en las demás solo el ícono, para no chocar con el aviso de cookies ni cubrir contenido.
 */
export default function BotonWhatsApp({ className = "" }: { className?: string }) {
  const { t } = useIdioma()
  return (
    <a
      href={enlaceWhatsApp()}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => registrarClicWhatsApp("flotante")}
      aria-label={t("Escríbenos por WhatsApp (se abre en una pestaña nueva)")}
      className={[
        "group fixed z-40 inline-flex h-14 items-center gap-3 rounded-full bg-accent pl-4 pr-4 text-on-accent shadow-2xl shadow-purple-900/30",
        "transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent 2xl:pr-6",
        className,
      ].join(" ")}
    >
      {/* Burbuja de chat (Heroicons Outline: chat-bubble-oval-left) */}
      <svg className="h-6 w-6 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337Z"
        />
      </svg>
      <span className="hidden font-condensed text-sm font-bold uppercase tracking-wider 2xl:inline">{t("¿Bailamos? Escríbenos")}</span>
    </a>
  )
}
