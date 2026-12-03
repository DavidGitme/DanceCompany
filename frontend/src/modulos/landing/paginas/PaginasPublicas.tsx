import { useIdioma } from "@/nucleo/i18n/useIdioma"
import { AVISO_LEGAL, POLITICA_DATOS } from "@/modulos/autenticacion/legal/textosPublicos"
import { PaginaLegal, PaginaLicencias, PaginaNoEncontrada } from "./PaginaPublica"

/** Páginas sueltas (aviso legal, privacidad, licencias, 404). Se cargan aparte de la landing. */
export default function PaginasPublicas({ ruta }: { ruta: string }) {
  const { t } = useIdioma()
  if (ruta === "/aviso-legal") return <PaginaLegal titulo={t("Aviso legal")} secciones={AVISO_LEGAL} />
  if (ruta === "/politica-de-privacidad") return <PaginaLegal titulo={t("Política de tratamiento de datos personales")} secciones={POLITICA_DATOS} />
  if (ruta === "/licencias") return <PaginaLicencias />
  return <PaginaNoEncontrada />
}
