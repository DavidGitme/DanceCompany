import { useEffect, useRef, useState } from "react"
import { clienteHttp } from "@/nucleo/http/clienteHttp"

/*
 * Validaciones que necesitan al servidor mientras la persona escribe (documento repetido,
 * cruces de horario…). Esperan 400 ms sin cambios antes de consultar y descartan
 * respuestas viejas. El backend vuelve a validar todo al guardar.
 */
export const ESPERA_VALIDACION_MS = 400

/** true si ya hay una persona con ese documento (y no es `original`, al editar). */
export function useDocumentoOcupado(documento: string, original?: string): boolean {
  const [ocupado, setOcupado] = useState(false)
  const ultima = useRef(0)
  useEffect(() => {
    const limpio = documento.replace(/[\s.-]/g, "").toUpperCase()
    if (limpio.length < 3 || (original && limpio === original.replace(/[\s.-]/g, "").toUpperCase())) {
      setOcupado(false)
      return
    }
    const numero = ++ultima.current
    const espera = window.setTimeout(() => {
      clienteHttp
        .get<{ disponible: boolean }>(`/catalogos/documento-disponible?documento=${encodeURIComponent(limpio)}`)
        .then((r) => numero === ultima.current && setOcupado(!r.disponible))
        .catch(() => numero === ultima.current && setOcupado(false))
    }, ESPERA_VALIDACION_MS)
    return () => window.clearTimeout(espera)
  }, [documento, original])
  return ocupado
}
