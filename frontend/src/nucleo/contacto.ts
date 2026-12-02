/*
 * Datos de contacto públicos de la academia. Si cambian, se cambian solo aquí
 * (y en el JSON-LD de index.html y en los textos legales).
 */

export const CONTACTO = {
  nombre: "F&A Dance Company",
  responsable: "FNA DANCE FREE",
  correo: "fnadancecompanyoficial@gmail.com",
  telefonoVisible: "+57 304 388 6759",
  whatsapp: "573043886759",
  instagram: "https://www.instagram.com/fna_dance_company",
  facebook: "https://www.facebook.com/share/1A5D1QYb9Y/",
}

export const MENSAJE_WHATSAPP =
  "¡Hola, F&A Dance Company! 🎶 Quiero ponerle ritmo a mi semana: ¿me cuentan horarios, planes y cómo empiezo a bailar con ustedes?"

export const enlaceWhatsApp = (mensaje: string = MENSAJE_WHATSAPP) =>
  `https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(mensaje)}`

/*
 * Evento de analítica del CTA principal (Vercel Web Analytics, sin cookies).
 * index.html deja la cola `window.va`; si la analítica no está activa en Vercel, no pasa nada.
 * Los eventos personalizados solo se ven en planes Pro/Enterprise de Vercel.
 */
type Va = (accion: "event", datos: { name: string; data?: Record<string, string> }) => void

export function registrarClicWhatsApp(origen: string) {
  try {
    const va = (window as unknown as { va?: Va }).va
    va?.("event", { name: "cta_whatsapp", data: { origen } })
  } catch {
    // La analítica nunca debe romper el botón
  }
}

/** Abre WhatsApp en una pestaña nueva y registra de dónde vino el clic. */
export function abrirWhatsApp(origen: string) {
  registrarClicWhatsApp(origen)
  window.open(enlaceWhatsApp(), "_blank", "noopener,noreferrer")
}
