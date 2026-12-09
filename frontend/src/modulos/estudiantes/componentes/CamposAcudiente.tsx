import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useEffect, useRef, useState } from "react"
import type { Opcion } from "@/compartido/ui/PantallaRecurso"
import { Icono, claseBotonIcono, claseBotonSecundario, claseEntrada, hoverPeligro } from "@/compartido/ui/PantallaRecurso"
import { mensajeError } from "@/compartido/api/recursos"
import { ESPERA_VALIDACION_MS } from "@/compartido/api/validacionRemota"
import type { ErrorApi } from "@/nucleo/http/clienteHttp"
import type { AcudienteSolicitudDto, PersonaEncontradaDto } from "../dtos/inscripcionDto"
import { inscripcionServicio } from "../servicios/inscripcionServicio"
import { Campo, correoValido, errorDocumento, errorNombre, errorTelefono } from "./formulario"

/*
 * Un acudiente: el formulario para registrarlo aparece de una vez. Al escribir su
 * documento se revisa si ya está registrado (por ejemplo, por un hermano) y se ofrece
 * reutilizar sus datos. También se puede buscar directamente por documento.
 */
export interface AcudienteFormulario {
  clave: number
  documentoBusqueda: string
  encontrada: PersonaEncontradaDto | null
  nuevo: { nombre: string; idTipoDocumento: string; documento: string; telefono: string; email: string } | null
  idParentesco: string
}

let siguiente = 0
const nuevoVacio = (documento = ""): NonNullable<AcudienteFormulario["nuevo"]> =>
  ({ nombre: "", idTipoDocumento: "1", documento, telefono: "", email: "" })

export const acudienteVacio = (): AcudienteFormulario => ({
  clave: ++siguiente,
  documentoBusqueda: "",
  encontrada: null,
  nuevo: nuevoVacio(),
  idParentesco: "",
})

// ¿La persona ya escribió algo en el bloque? (un bloque vacío se ignora si no es obligatorio)
export const acudienteConDatos = (a: AcudienteFormulario) =>
  Boolean(
    a.encontrada || a.idParentesco || a.documentoBusqueda.trim() ||
    (a.nuevo && (a.nuevo.nombre.trim() || a.nuevo.documento.trim() || a.nuevo.telefono.trim() || a.nuevo.email.trim())),
  )

export function validarAcudiente(a: AcudienteFormulario, tipos: Opcion[]): Record<string, string> {
  const errores: Record<string, string> = {}
  if (!a.idParentesco) errores.idParentesco = "Elige el parentesco."
  if (!a.encontrada && !a.nuevo) {
    errores.documentoBusqueda = "Busca el documento del acudiente."
    return errores
  }
  if (a.nuevo) {
    const tipo = tipos.find((t) => t.valor === a.nuevo!.idTipoDocumento)?.etiqueta ?? ""
    const errorNom = errorNombre(a.nuevo.nombre)
    if (errorNom) errores.nombre = errorNom
    if (!a.nuevo.idTipoDocumento) errores.idTipoDocumento = "Elige el tipo de documento."
    const errorDoc = errorDocumento(tipo, a.nuevo.documento)
    if (errorDoc) errores.documento = errorDoc
    const errorTel = errorTelefono(a.nuevo.telefono)
    if (errorTel) errores.telefono = errorTel
    if (a.nuevo.email && !correoValido(a.nuevo.email)) errores.email = "Escribe un correo válido."
  }
  return errores
}

export function acudienteASolicitud(a: AcudienteFormulario): AcudienteSolicitudDto {
  if (a.encontrada) return { idPersona: a.encontrada.idPersona, idParentesco: Number(a.idParentesco) }
  const n = a.nuevo!
  return {
    persona: {
      nombre: n.nombre.trim(),
      idTipoDocumento: Number(n.idTipoDocumento),
      documento: n.documento.trim(),
      telefono: n.telefono.trim(),
      email: n.email.trim() || undefined,
    },
    idParentesco: Number(a.idParentesco),
  }
}

interface Props {
  valor: AcudienteFormulario
  numero: number
  tipos: Opcion[]
  parentescos: Opcion[]
  errores: Record<string, string>
  deshabilitado?: boolean
  onCambiar: (valor: AcudienteFormulario) => void
  onQuitar?: () => void
  // Título del bloque (por defecto "Acudiente N"; p. ej. "Responsable de pago 1")
  titulo?: string
  // Columnas en pantallas grandes (2 cuando el bloque va en media pantalla)
  columnas?: 2 | 3
}

export default function CamposAcudiente({ valor, numero, tipos, parentescos, errores, deshabilitado, onCambiar, onQuitar, titulo, columnas = 3 }: Props) {
  const [buscando, setBuscando] = useState(false)
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null)
  const prefijo = `acudiente-${valor.clave}`

  // Mientras se escribe el documento del formulario: ¿ya está registrado?
  const [sugerida, setSugerida] = useState<PersonaEncontradaDto | null>(null)
  const ultima = useRef(0)
  const documentoNuevo = valor.nuevo?.documento ?? ""
  useEffect(() => {
    const limpio = documentoNuevo.replace(/[\s.-]/g, "")
    if (limpio.length < 5) {
      setSugerida(null)
      return
    }
    const numero = ++ultima.current
    const espera = window.setTimeout(() => {
      inscripcionServicio
        .buscarPersona(limpio)
        .then((persona) => numero === ultima.current && setSugerida(persona))
        .catch(() => numero === ultima.current && setSugerida(null))
    }, ESPERA_VALIDACION_MS)
    return () => window.clearTimeout(espera)
  }, [documentoNuevo])

  const buscar = async () => {
    const documento = valor.documentoBusqueda.trim()
    if (documento.replace(/[\s.-]/g, "").length < 5) {
      setErrorBusqueda(tr("Escribe al menos 5 caracteres del documento."))
      return
    }
    setBuscando(true)
    setErrorBusqueda(null)
    try {
      const persona = await inscripcionServicio.buscarPersona(documento)
      onCambiar({ ...valor, encontrada: persona, nuevo: null })
    } catch (e) {
      if ((e as ErrorApi)?.codigo === "no_encontrado") {
        // No existe: se registran sus datos con el documento ya escrito
        onCambiar({
          ...valor,
          encontrada: null,
          nuevo: nuevoVacio(documento),
        })
      } else {
        setErrorBusqueda(mensajeError(e))
      }
    } finally {
      setBuscando(false)
    }
  }

  const cambiarNuevo = (campo: keyof NonNullable<AcudienteFormulario["nuevo"]>, texto: string) =>
    onCambiar({ ...valor, nuevo: { ...valor.nuevo!, [campo]: texto } })

  return (
    <fieldset className={`grid gap-x-4 gap-y-3 rounded-2xl border border-border p-4 col-span-full sm:grid-cols-2 ${columnas === 3 ? "lg:grid-cols-3" : ""}`}>
      <legend className="flex w-full flex-wrap items-center justify-between gap-x-4 px-1 font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">
        <span>{titulo ?? `${tr("Acudiente")} ${numero}`}</span>
        {valor.nuevo && (
          <span className="font-body text-xs font-normal normal-case tracking-normal text-text-muted">
            {tr("¿Ya está registrado (por ejemplo, por un hermano)?")}{" "}
            <button
              type="button"
              onClick={() => onCambiar({ ...valor, nuevo: null, documentoBusqueda: "" })}
              disabled={deshabilitado}
              className="font-semibold text-accent hover:underline"
            >
              {tr("Buscar por documento")}
            </button>
          </span>
        )}
      </legend>
      {onQuitar && (
        <div className="-mt-2 flex justify-end col-span-full">
          <button
            type="button"
            onClick={onQuitar}
            disabled={deshabilitado}
            className={`${claseBotonIcono} ${hoverPeligro}`}
            aria-label={`${tr("Quitar")} ${titulo ?? `${tr("acudiente")} ${numero}`}`}
            title={tr("Quitar")}
          >
            <Icono nombre="eliminar" />
          </button>
        </div>
      )}

      {!valor.encontrada && !valor.nuevo && (
        <>
        <Campo
          id={`${prefijo}-buscar`}
          etiqueta="Documento del acudiente"
          requerido
          ancho="completo"
          error={errorBusqueda ?? errores.documentoBusqueda}
          ayuda="Solo números. Si ya está registrado (por ejemplo, por un hermano) se reutilizan sus datos."
        >
          {(props) => (
            <div className="flex gap-2">
              <input
                {...props}
                value={valor.documentoBusqueda}
                // Solo números: el acudiente se busca por cédula
                onChange={(e) => onCambiar({ ...valor, documentoBusqueda: e.target.value.replace(/\D/g, "") })}
                inputMode="numeric"
                pattern="[0-9]*"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    buscar()
                  }
                }}
                maxLength={20}
                autoComplete="off"
                disabled={deshabilitado || buscando}
                className={claseEntrada}
              />
              <button type="button" onClick={buscar} disabled={deshabilitado || buscando} className={claseBotonSecundario}>
                {buscando ? tr("Buscando…") : tr("Buscar")}
              </button>
            </div>
          )}
        </Campo>
        <p className="-mt-2 font-body text-xs text-text-muted col-span-full">
          {tr("¿No está registrado?")}{" "}
          <button type="button" onClick={() => onCambiar({ ...valor, nuevo: nuevoVacio(valor.documentoBusqueda) })}
            disabled={deshabilitado} className="font-semibold text-accent hover:underline">
            {tr("Registrar sus datos")}
          </button>
        </p>
        </>
      )}

      {valor.encontrada && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-alt p-3 col-span-full">
          <div>
            <p className="font-body text-sm font-semibold text-text">{valor.encontrada.nombre}</p>
            <p className="font-body text-xs text-text-muted">
              {valor.encontrada.tipoDocumento} {valor.encontrada.documento}
              {valor.encontrada.esAcudiente ? tr(" · ya es acudiente") : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCambiar({ ...valor, encontrada: null, nuevo: nuevoVacio() })}
            disabled={deshabilitado}
            className="font-condensed text-xs font-semibold uppercase tracking-wider text-accent hover:underline"
          >
            {tr("Cambiar")}
          </button>
        </div>
      )}

      {valor.nuevo && (
        <>
          <Campo id={`${prefijo}-nombre`} etiqueta="Nombre completo" requerido ancho="completo" error={errores.nombre}>
            {(props) => (
              <input {...props} value={valor.nuevo!.nombre} maxLength={100} disabled={deshabilitado}
                onChange={(e) => cambiarNuevo("nombre", e.target.value)} className={claseEntrada} />
            )}
          </Campo>
          <Campo id={`${prefijo}-tipo`} etiqueta="Tipo de documento" requerido error={errores.idTipoDocumento}>
            {(props) => (
              <select {...props} value={valor.nuevo!.idTipoDocumento} disabled={deshabilitado}
                onChange={(e) => cambiarNuevo("idTipoDocumento", e.target.value)} className={claseEntrada}>
                {tipos.map((t) => <option key={t.valor} value={t.valor}>{tr(t.etiqueta)}</option>)}
              </select>
            )}
          </Campo>
          <Campo id={`${prefijo}-documento`} etiqueta="Número de documento" requerido error={errores.documento}>
            {(props) => (
              <input {...props} value={valor.nuevo!.documento} maxLength={20} disabled={deshabilitado}
                onChange={(e) => cambiarNuevo("documento", e.target.value)} className={claseEntrada} />
            )}
          </Campo>
          {sugerida && (
            <div role="status" className="flex items-start justify-between gap-3 rounded-xl border border-accent/40 bg-accent/10 p-3 col-span-full">
              <p className="font-body text-sm text-text">
                {tr("Ya está registrado:")} <span className="font-semibold">{sugerida.nombre}</span>
                <span className="block text-xs text-text-muted">{sugerida.tipoDocumento} {sugerida.documento}{sugerida.esAcudiente ? tr(" · ya es acudiente") : ""}</span>
              </p>
              <button type="button" onClick={() => onCambiar({ ...valor, encontrada: sugerida, nuevo: null })}
                disabled={deshabilitado} className={claseBotonSecundario}>
                {tr("Usar sus datos")}
              </button>
            </div>
          )}
          <Campo id={`${prefijo}-telefono`} etiqueta="Teléfono" requerido error={errores.telefono}>
            {(props) => (
              <input {...props} type="tel" inputMode="tel" value={valor.nuevo!.telefono} maxLength={20} disabled={deshabilitado}
                onChange={(e) => cambiarNuevo("telefono", e.target.value)} className={claseEntrada} />
            )}
          </Campo>
          <Campo id={`${prefijo}-email`} etiqueta="Correo electrónico" error={errores.email}>
            {(props) => (
              <input {...props} type="email" value={valor.nuevo!.email} maxLength={100} disabled={deshabilitado}
                onChange={(e) => cambiarNuevo("email", e.target.value)} className={claseEntrada} />
            )}
          </Campo>
        </>
      )}

      <Campo id={`${prefijo}-parentesco`} etiqueta="Parentesco" requerido error={errores.idParentesco}>
        {(props) => (
          <select {...props} value={valor.idParentesco} disabled={deshabilitado}
            onChange={(e) => onCambiar({ ...valor, idParentesco: e.target.value })} className={claseEntrada}>
            <option value="">{tr("Selecciona…")}</option>
            {parentescos.map((p) => <option key={p.valor} value={p.valor}>{tr(p.etiqueta)}</option>)}
          </select>
        )}
      </Campo>
    </fieldset>
  )
}
