/*
 * Honeypot anti-spam: un campo que las personas no ven ni alcanzan con el teclado,
 * pero que muchos bots llenan solos. Si llega con texto, el formulario no se envía.
 * Es una capa más: el servidor ya valida los datos y limita los intentos por IP.
 */
export const NOMBRE_TRAMPA = "sitio_web"

export const esBot = (formulario: HTMLFormElement) =>
  Boolean((formulario.elements.namedItem(NOMBRE_TRAMPA) as HTMLInputElement | null)?.value)

export default function CampoTrampa() {
  return (
    <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
      <label>
        Sitio web
        <input type="text" name={NOMBRE_TRAMPA} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  )
}
