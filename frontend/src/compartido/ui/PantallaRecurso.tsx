import { tr } from "@/nucleo/i18n/IdiomaContext"
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react"
import ConfirmDialog from "@/compartido/ui/ConfirmDialog"
import Paginacion, { REGISTROS_POR_PAGINA } from "@/compartido/ui/Paginacion"
import StatusBadge from "@/compartido/ui/StatusBadge"
import { erroresDeCampo, mensajeError, recursoApi } from "@/compartido/api/recursos"
import { ESPERA_VALIDACION_MS } from "@/compartido/api/validacionRemota"
import type { ErrorApi } from "@/nucleo/http/clienteHttp"

/* ─── Tipos que describe cada módulo ─── */

export type Valores = Record<string, string | string[]>

export interface Opcion {
  valor: string
  etiqueta: string
  // Datos extra para validar (p. ej. la capacidad de un aula)
  extra?: Record<string, unknown>
}

export interface CampoFormulario {
  clave: string
  etiqueta: string
  // sesiones: lista de "YYYY-MM-DD|HH:MM|HH:MM" (fecha, inicio y fin), p. ej. las sesiones de un taller
  tipo?: "texto" | "numero" | "fecha" | "hora" | "fechaHora" | "email" | "tel" | "area" | "seleccion" | "multiple" | "clave" | "casilla" | "imagen" | "sesiones"
  requerido?: boolean
  ayuda?: string
  min?: number
  max?: number
  ancho?: "mitad" | "completo"
  seccion?: string
  // Nombre de la fuente de opciones (selección y selección múltiple)
  fuente?: string
  // Campo(s) del que dependen las opciones, separados por coma (se recargan al cambiarlos)
  dependeDe?: string
  placeholder?: string
  // Solo aparece al crear (por ejemplo, el grupo de un grupo de competencia no cambia)
  soloCrear?: boolean
  // Solo aparece al editar
  soloEditar?: boolean
  // Se muestra pero no se edita (p. ej. el documento de una cuenta)
  soloLectura?: boolean
  // Nombre de una persona: no admite números (el backend aplica la misma regla)
  nombrePersona?: boolean
  // Casilla: texto que acompaña la marca ("Aceptaron los términos…")
  textoCasilla?: string
}

export interface ColumnaTabla<T> {
  clave: string
  etiqueta: string
  render?: (fila: T) => ReactNode
  alinear?: "derecha"
}

export interface FiltroLista {
  // Nombre del parámetro de la API (sede, nivel, estilo…)
  clave: string
  etiqueta: string
  fuente: string
}

export type CargadorOpciones = (valores: Valores) => Promise<Opcion[]>

export interface DefinicionRecurso<T> {
  id: string
  titulo: string
  singular: string
  // Para los mensajes: "La sede se creó" / "El nivel se creó"
  genero: "f" | "m"
  grupo: string
  descripcion: string
  ruta: string
  idClave: keyof T & string
  nombreFila: (fila: T) => string
  columnas: ColumnaTabla<T>[]
  campos: CampoFormulario[]
  filtros?: FiltroLista[]
  // Activo / Inactivo con PATCH /estado
  conEstado?: boolean
  // Borrado físico (solo catálogos sin estado)
  eliminable?: boolean
  buscarPlaceholder?: string
  fuentes?: Record<string, CargadorOpciones>
  valoresIniciales?: Valores
  aFormulario: (fila: T) => Valores
  aSolicitud: (valores: Valores, modo: "crear" | "editar") => Record<string, unknown>
  validar?: (valores: Valores, opciones: Record<string, Opcion[]>) => Record<string, string>
  // Reglas que necesitan al servidor (cruces de horario, documento repetido). Se consulta
  // mientras se escribe, con una espera corta; el backend vuelve a validar al guardar.
  validarRemoto?: (valores: Valores, modo: "crear" | "editar") => Promise<Record<string, string>>
  // Advertencia (no bloquea) antes de inactivar
  avisoInactivar?: (fila: T) => string | undefined
  // Bloquea el borrado con un motivo
  bloqueoEliminar?: (fila: T) => string | undefined
  // Con sede fija, el campo idSede sigue visible al editar (traslado de estudiante)
  permiteCambiarSede?: boolean
  // La API de este módulo no busca por texto: se oculta el buscador
  sinBusqueda?: boolean
  // Texto cuando no hay registros (por defecto invita a crear el primero)
  textoVacio?: string
  // Campos extra que muestra "Ver" además de las columnas
  detalle?: ColumnaTabla<T>[]
  // Oculta la acción "Ver" (el módulo tiene su propia ficha)
  sinVer?: boolean
  // Oculta "Editar" aunque tenga campos (p. ej. cobros: solo cambian de estado)
  sinEditar?: boolean
  // Etiqueta del botón de crear (por defecto "Nuevo {singular}")
  etiquetaCrear?: string
}

// Valor de los campos padre ("" si falta alguno)
const padresDe = (campo: CampoFormulario, valores: Valores) => {
  const partes = (campo.dependeDe ?? "").split(",").map((clave) => comoTexto(valores[clave.trim()]))
  return partes.some((parte) => !parte) ? "" : partes.join("|")
}
const dependeDeCampo = (campo: CampoFormulario, clave: string) =>
  (campo.dependeDe ?? "").split(",").map((c) => c.trim()).includes(clave)

// Campos visibles según el modo del formulario
export function camposDelModo<T>(definicion: DefinicionRecurso<T>, modo: "crear" | "editar"): DefinicionRecurso<T> {
  return { ...definicion, campos: definicion.campos.filter((c) => (modo === "editar" ? !c.soloCrear : !c.soloEditar)) }
}

/*
 * Cuenta de administrador de una sede: el backend ya limita todo a su sede, así que
 * el filtro y la columna de sede sobran y el formulario muestra su sede fija.
 */
export function conSedeFija<T>(
  definicion: DefinicionRecurso<T>,
  sedeFija: number | null | undefined,
  modo?: "crear" | "editar",
): DefinicionRecurso<T> {
  if (!sedeFija) return definicion
  const mostrarSede = modo === "editar" && definicion.permiteCambiarSede
  return {
    ...definicion,
    filtros: definicion.filtros?.filter((f) => f.clave !== "sede"),
    columnas: definicion.columnas.filter((c) => c.clave !== "sede"),
    // La sede se sigue viendo (fija, de solo lectura) para que quede claro de dónde salen
    // las aulas y los instructores que se pueden elegir
    campos: mostrarSede
      ? definicion.campos
      : definicion.campos.map((c) =>
          c.clave === "idSede" ? { ...c, soloLectura: true, ayuda: c.ayuda ?? "Tu cuenta solo gestiona esta sede." } : c,
        ),
    valoresIniciales: { ...(definicion.valoresIniciales ?? {}), idSede: String(sedeFija) },
  }
}

interface FilaBase {
  idEstado?: number
  estado?: string
}

/* ─── Contexto por pantalla: se conserva al cambiar de módulo ─── */

interface ContextoLista {
  pagina: number
  tamano: number
  buscar: string
  estado: string
  filtros: Record<string, string>
}

const contextos = new Map<string, ContextoLista>()
const contextoInicial = (): ContextoLista => ({ pagina: 1, tamano: REGISTROS_POR_PAGINA, buscar: "", estado: "", filtros: {} })

const ESTADO_ACTIVO = 1
const ESTADO_INACTIVO = 2

/* ─── Iconos (Heroicons outline, trazo 1.5 como en la landing) ─── */

const rutasIcono = {
  buscar: "M21 21l-5.2-5.2m0 0A7.5 7.5 0 105.2 5.2a7.5 7.5 0 0010.6 10.6z",
  mas: "M12 4.5v15m7.5-7.5h-15",
  editar: "M16.86 4.49l1.69-1.69a1.88 1.88 0 112.65 2.65L10.58 16.07a4.5 4.5 0 01-1.9 1.13L6 18l.8-2.69a4.5 4.5 0 011.13-1.9l8.93-8.92z",
  inactivar: "M18.36 18.36A9 9 0 005.64 5.64m12.72 12.72A9 9 0 015.64 5.64m12.72 12.72L5.64 5.64",
  encender: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  eliminar: "M14.74 9l-.35 9m-4.78 0L9.26 9m9.97-3.21L18.16 19.67A2.25 2.25 0 0115.92 21.75H8.08a2.25 2.25 0 01-2.24-2.08L4.77 5.79m14.46 0a48 48 0 00-3.48-.4m-12 .56c.34-.06.68-.11 1.02-.17m0 0a48 48 0 013.48-.4m7.5 0v-.92c0-1.18-.91-2.16-2.09-2.2a51.96 51.96 0 00-3.32 0c-1.18.04-2.09 1.02-2.09 2.2v.92m7.5 0a48.67 48.67 0 00-7.5 0",
  cerrar: "M6 18L18 6M6 6l12 12",
  alerta: "M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.01",
  vacio: "M20.25 7.5l-.63 10.63a2.25 2.25 0 01-2.24 2.12H6.62a2.25 2.25 0 01-2.24-2.12L3.75 7.5M10 11.25h4M3.38 7.5h17.25c.62 0 1.12-.5 1.12-1.12v-1.5c0-.63-.5-1.13-1.12-1.13H3.38c-.63 0-1.13.5-1.13 1.13v1.5c0 .62.5 1.12 1.13 1.12z",
  check: "M4.5 12.75l6 6 9-13.5",
  ojo: "M2.04 12.32a1 1 0 010-.64C3.42 7.51 7.36 4.5 12 4.5c4.64 0 8.57 3.01 9.96 7.18.07.21.07.43 0 .64C20.58 16.49 16.64 19.5 12 19.5c-4.64 0-8.57-3.01-9.96-7.18zM15 12a3 3 0 11-6 0 3 3 0 016 0z",
  filtrar: "M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75",
  recargar: "M16.02 9.35h4.99V4.36M2.99 19.64v-4.99h4.99m-4.99 0l3.18 3.18a8.25 8.25 0 0013.8-3.7M4.03 9.35a8.25 8.25 0 0113.8-3.7l3.18 3.18",
}

export function Icono({ nombre, clase = "h-4 w-4" }: { nombre: keyof typeof rutasIcono; clase?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={clase} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={rutasIcono[nombre]} />
    </svg>
  )
}

export const claseEntrada =
  "w-full rounded-xl border border-border bg-surface-alt px-3.5 py-2.5 font-body text-sm text-text outline-none transition-colors placeholder:text-text-muted focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 disabled:opacity-60"
export const claseBotonPrincipal =
  "inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 font-condensed text-sm font-bold uppercase tracking-wider text-on-accent transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent-strong active:translate-y-0 disabled:pointer-events-none disabled:opacity-50"
export const claseBotonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-full border border-border px-5 py-2.5 font-condensed text-sm font-semibold uppercase tracking-wider text-text-soft transition-colors hover:border-accent hover:text-text disabled:opacity-50"
export const claseBotonIcono =
  "grid h-9 w-9 place-items-center rounded-full text-text-muted transition-colors"
export const hoverNeutro = "hover:bg-accent/10 hover:text-accent"
export const hoverPeligro = "hover:bg-red-500/10 hover:text-red-500"
const hoverExito = "hover:bg-emerald-500/10 hover:text-emerald-500"

const comoTexto = (valor: string | string[] | undefined) => (Array.isArray(valor) ? valor.join(",") : (valor ?? ""))

// Nombre de persona: letras (con tildes y ñ), espacios, apóstrofo, guion y punto. Sin números.
export const errorNombrePersona = (valor: string): string | undefined => {
  const limpio = valor.trim()
  if (!limpio) return undefined
  if (/\d/.test(limpio)) return "El nombre no puede tener números."
  if (!/^[\p{L}\s'.-]+$/u.test(limpio)) return "El nombre solo admite letras, espacios, apóstrofo y guion."
  if (limpio.length < 2) return "Escribe al menos 2 caracteres."
  return undefined
}

/*
 * Validación de un formulario completo. Se ejecuta en cada cambio: los mensajes se
 * muestran apenas la persona toca un campo, no solo al pulsar «Guardar».
 */
export function validarCampos(
  campos: CampoFormulario[],
  valores: Valores,
  extra?: Record<string, string>,
): Record<string, string> {
  const encontrados: Record<string, string> = {}
  campos.forEach((campo) => {
    if (campo.soloLectura) return
    const valor = valores[campo.clave]
    const vacio = Array.isArray(valor) ? valor.length === 0 : !String(valor ?? "").trim()
    if (campo.requerido && vacio) {
      encontrados[campo.clave] =
        campo.tipo === "multiple" ? "Selecciona al menos una opción." : campo.tipo === "sesiones" ? "Agrega al menos una sesión." : campo.tipo === "casilla" ? "Debes marcar esta casilla." : "Este campo es obligatorio."
      return
    }
    if (vacio || Array.isArray(valor)) return
    const texto = String(valor).trim()
    if (campo.tipo === "numero") {
      const numero = Number(texto)
      if (Number.isNaN(numero)) encontrados[campo.clave] = "Escribe un número válido."
      else if (campo.min !== undefined && numero < campo.min) encontrados[campo.clave] = tr("El valor mínimo es {min}.", { min: campo.min })
      else if (campo.max !== undefined && numero > campo.max) encontrados[campo.clave] = tr("El valor máximo es {max}.", { max: campo.max })
    } else if (campo.max !== undefined && texto.length > campo.max) {
      encontrados[campo.clave] = tr("Máximo {max} caracteres.", { max: campo.max })
    } else if (campo.min !== undefined && texto.length < campo.min) {
      encontrados[campo.clave] = tr("Escribe al menos {min} caracteres.", { min: campo.min })
    }
    if (!encontrados[campo.clave] && campo.nombrePersona) {
      const error = errorNombrePersona(texto)
      if (error) encontrados[campo.clave] = error
    }
    if (campo.tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto)) {
      encontrados[campo.clave] = "Escribe un correo válido."
    }
  })
  Object.entries(extra ?? {}).forEach(([clave, mensaje]) => {
    if (mensaje && !encontrados[clave]) encontrados[clave] = mensaje
  })
  return encontrados
}

/* ─── Formulario (diálogo modal) ─── */

interface ErrorGuardado {
  general: string
  campos: Record<string, string>
}

interface FormularioProps<T> {
  definicion: DefinicionRecurso<T>
  modo: "crear" | "editar"
  valoresIniciales: Valores
  opcionesBase: Record<string, Opcion[]>
  onGuardar: (valores: Valores) => Promise<ErrorGuardado | null>
  onCerrar: () => void
}

function FormularioRecurso<T>({ definicion, modo, valoresIniciales, opcionesBase, onGuardar, onCerrar }: FormularioProps<T>) {
  const [valores, setValores] = useState<Valores>(valoresIniciales)
  // Campos que la persona ya tocó y errores que devolvió el servidor
  const [tocados, setTocados] = useState<Set<string>>(new Set())
  const [intentoGuardar, setIntentoGuardar] = useState(false)
  const [erroresServidor, setErroresServidor] = useState<Record<string, string>>({})
  const [opciones, setOpciones] = useState<Record<string, Opcion[]>>(opcionesBase)
  const [cargandoOpciones, setCargandoOpciones] = useState<Record<string, boolean>>({})
  const [guardando, setGuardando] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const tituloId = useId()
  // Con muchos campos el formulario se ensancha a cuatro columnas para caber en una pantalla
  const amplio = definicion.campos.length >= 7
  // En cuatro columnas: textos largos ocupan la fila, listas y casillas tres columnas (al lado de su campo previo)
  const anchoCampo = (campo: { ancho?: string; tipo?: string }) => {
    if (!amplio) return campo.tipo === "area" || campo.tipo === "multiple" || campo.tipo === "sesiones" || campo.ancho !== "mitad" ? "sm:col-span-2" : ""
    if (campo.tipo === "area" || campo.tipo === "sesiones") return "sm:col-span-2 lg:col-span-4"
    if (campo.tipo === "multiple" || campo.tipo === "casilla") return "sm:col-span-2 lg:col-span-3"
    return ""
  }
  const dialogoRef = useRef<HTMLFormElement>(null)
  const guardandoRef = useRef(false)
  const cerrarRef = useRef(onCerrar)
  cerrarRef.current = onCerrar
  guardandoRef.current = guardando

  // Opciones que dependen de otro campo (aulas e instructores según la sede)
  const dependientes = definicion.campos.filter((c) => c.fuente && c.dependeDe)
  const llaveDependencias = dependientes.map((c) => padresDe(c, valores)).join("#")

  useEffect(() => {
    dependientes.forEach((campo) => {
      const padre = padresDe(campo, valores)
      const cargar = definicion.fuentes?.[campo.fuente!]
      if (!cargar) return
      if (!padre) {
        setOpciones((prev) => ({ ...prev, [campo.fuente!]: [] }))
        return
      }
      setCargandoOpciones((prev) => ({ ...prev, [campo.clave]: true }))
      cargar(valores)
        .then((lista) => setOpciones((prev) => ({ ...prev, [campo.fuente!]: lista })))
        .catch(() => setOpciones((prev) => ({ ...prev, [campo.fuente!]: [] })))
        .finally(() => setCargandoOpciones((prev) => ({ ...prev, [campo.clave]: false })))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llaveDependencias])

  // Foco inicial, Escape para cerrar y foco atrapado dentro del diálogo
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    const dialogo = dialogoRef.current
    dialogo?.querySelector<HTMLElement>("input, select, textarea")?.focus()
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardandoRef.current) cerrarRef.current()
      if (evento.key !== "Tab" || !dialogo) return
      const enfocables = Array.from(
        dialogo.querySelectorAll<HTMLElement>("button, input, select, textarea, [href]"),
      ).filter((el) => !el.hasAttribute("disabled"))
      if (!enfocables.length) return
      const primero = enfocables[0]
      const ultimo = enfocables[enfocables.length - 1]
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault()
        ultimo.focus()
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault()
        primero.focus()
      }
    }
    document.addEventListener("keydown", alTeclear)
    return () => {
      document.removeEventListener("keydown", alTeclear)
      anterior?.focus?.()
    }
  }, [])

  const cambiar = (clave: string, valor: string | string[]) => {
    setValores((prev) => {
      const siguiente = { ...prev, [clave]: valor }
      // Al cambiar el campo padre se limpian sus dependientes
      definicion.campos
        .filter((c) => dependeDeCampo(c, clave))
        .forEach((c) => {
          siguiente[c.clave] = c.tipo === "multiple" || c.tipo === "sesiones" ? [] : ""
        })
      return siguiente
    })
    setTocados((prev) => new Set(prev).add(clave))
    setErroresServidor((prev) => ({ ...prev, [clave]: "" }))
  }
  const tocar = (clave: string) => setTocados((prev) => (prev.has(clave) ? prev : new Set(prev).add(clave)))

  // Validación contra el servidor mientras se escribe (cruces, duplicados)
  const [erroresRemotos, setErroresRemotos] = useState<Record<string, string>>({})
  const consultaRemota = useRef(0)
  useEffect(() => {
    if (!definicion.validarRemoto) return
    const numero = ++consultaRemota.current
    const espera = window.setTimeout(() => {
      definicion.validarRemoto!(valores, modo)
        .then((encontrados) => numero === consultaRemota.current && setErroresRemotos(encontrados))
        .catch(() => numero === consultaRemota.current && setErroresRemotos({}))
    }, ESPERA_VALIDACION_MS)
    return () => window.clearTimeout(espera)
  }, [definicion, valores, modo])

  // Se recalcula en cada cambio; se muestra solo en los campos tocados (o todos al guardar)
  const erroresActuales = useMemo(
    () => validarCampos(definicion.campos, valores, { ...erroresRemotos, ...(definicion.validar?.(valores, opciones) ?? {}) }),
    [definicion, valores, opciones, erroresRemotos],
  )
  const errores: Record<string, string> = {}
  definicion.campos.forEach(({ clave }) => {
    const mensaje = erroresServidor[clave] || ((intentoGuardar || tocados.has(clave)) && erroresActuales[clave])
    if (mensaje) errores[clave] = mensaje
  })

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setErrorGeneral(null)
    setIntentoGuardar(true)
    const encontrados = erroresActuales
    const primero = Object.keys(encontrados).find((clave) => encontrados[clave])
    if (primero) {
      dialogoRef.current?.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus()
      return
    }
    setGuardando(true)
    try {
      const resultado = await onGuardar(valores)
      if (resultado) {
        setErroresServidor(resultado.campos)
        setErrorGeneral(resultado.general)
      }
    } finally {
      setGuardando(false)
    }
  }

  const titulo = tr(modo === "crear" ? "Crear {singular}" : "Editar {singular}", { singular: tr(definicion.singular) })
  let seccionAnterior = ""

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 animar-fondo"
      onMouseDown={(e) => e.target === e.currentTarget && !guardando && onCerrar()}
    >
      <form
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        noValidate
        onSubmit={enviar}
        className={`flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl animar-entrada ${amplio ? "max-w-6xl" : "max-w-2xl"}`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            <p className="font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-accent">{tr(definicion.titulo)}</p>
            <h2 id={tituloId} className="mt-1 font-display text-2xl uppercase leading-none text-text">{titulo}</h2>
          </div>
          <button type="button" onClick={onCerrar} disabled={guardando} className={`${claseBotonIcono} ${hoverNeutro}`} aria-label={tr("Cerrar formulario")}>
            <Icono nombre="cerrar" clase="h-5 w-5" />
          </button>
        </header>

        {/* El scroll interno solo aparece en pantallas muy bajas (móvil); en escritorio el formulario cabe completo */}
        <div className="flex-1 overflow-y-auto px-6 py-5 [scrollbar-gutter:auto]">
          {errorGeneral && (
            <p role="alert" className="mb-4 flex gap-2 rounded-xl border border-red-400/30 bg-red-400/10 p-3 font-body text-sm text-red-600 dark:text-red-300">
              <Icono nombre="alerta" clase="h-5 w-5 shrink-0" />
              {errorGeneral}
            </p>
          )}
          <div className={`grid gap-x-5 gap-y-3.5 sm:grid-cols-2 ${amplio ? "lg:grid-cols-4" : ""}`}>
            {definicion.campos.map((campo) => {
              const id = `${definicion.id}-${campo.clave}`
              const error = errores[campo.clave]
              const idAyuda = `${id}-ayuda`
              const idError = `${id}-error`
              const describe = [campo.ayuda ? idAyuda : "", error ? idError : ""].filter(Boolean).join(" ") || undefined
              const lista = campo.fuente ? opciones[campo.fuente] ?? [] : []
              const valor = valores[campo.clave]
              const cargandoLista = cargandoOpciones[campo.clave]
              const sinPadre = campo.dependeDe && !padresDe(campo, valores)
              const nuevaSeccion = campo.seccion && campo.seccion !== seccionAnterior
              if (campo.seccion) seccionAnterior = campo.seccion
              const comunes = {
                id,
                name: campo.clave,
                "aria-invalid": error ? true : undefined,
                "aria-describedby": describe,
                "aria-required": campo.requerido || undefined,
                disabled: guardando || campo.soloLectura,
                readOnly: campo.soloLectura || undefined,
                onBlur: () => tocar(campo.clave),
              }

              let control: ReactNode
              if (campo.tipo === "multiple") {
                const seleccion = Array.isArray(valor) ? valor : []
                control = (
                  <fieldset aria-describedby={describe} aria-invalid={error ? true : undefined} className="flex flex-wrap gap-2">
                    <legend className="sr-only">{tr(campo.etiqueta)}</legend>
                    {lista.length === 0 && (
                      <span className="font-body text-sm text-text-muted">
                        {cargandoLista
                          ? tr("Cargando…")
                          : sinPadre
                            ? tr("Primero elige {campos}.", { campos: definicion.campos.filter((c) => dependeDeCampo(campo, c.clave)).map((c) => tr(c.etiqueta).toLowerCase()).join(tr(" y ")) })
                            : tr("No hay opciones disponibles.")}
                      </span>
                    )}
                    {lista.map((opcion) => {
                      const marcado = seleccion.includes(opcion.valor)
                      return (
                        <label
                          key={opcion.valor}
                          className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 font-body text-sm transition-colors focus-within:outline-2 focus-within:outline-accent ${marcado ? "border-accent bg-accent/10 text-text" : "border-border text-text-soft hover:border-accent/50"}`}
                        >
                          <input
                            type="checkbox"
                            name={campo.clave}
                            className="h-4 w-4 accent-[var(--color-accent)]"
                            checked={marcado}
                            disabled={guardando}
                            onChange={() =>
                              cambiar(campo.clave, marcado ? seleccion.filter((v) => v !== opcion.valor) : [...seleccion, opcion.valor])
                            }
                          />
                          {tr(opcion.etiqueta)}
                        </label>
                      )
                    })}
                  </fieldset>
                )
              } else if (campo.tipo === "seleccion") {
                control = (
                  <select
                    {...comunes}
                    disabled={guardando || Boolean(sinPadre) || cargandoLista}
                    value={comoTexto(valor)}
                    onChange={(e) => cambiar(campo.clave, e.target.value)}
                    className={`${claseEntrada} cursor-pointer`}
                  >
                    <option value="">
                      {sinPadre
                        ? tr("Primero elige {campos}", { campos: definicion.campos.filter((c) => dependeDeCampo(campo, c.clave)).map((c) => tr(c.etiqueta).toLowerCase()).join(tr(" y ")) })
                        : cargandoLista
                          ? tr("Cargando opciones…")
                          : lista.length
                            ? tr("Selecciona una opción")
                            : tr("No hay opciones disponibles")}
                    </option>
                    {lista.map((opcion) => (
                      <option key={opcion.valor} value={opcion.valor}>{tr(opcion.etiqueta)}</option>
                    ))}
                  </select>
                )
              } else if (campo.tipo === "casilla") {
                const marcada = comoTexto(valor) === "si"
                control = (
                  <label className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 font-body text-sm transition-colors focus-within:outline-2 focus-within:outline-accent ${marcada ? "border-accent bg-accent/10 text-text" : "border-border text-text-soft hover:border-accent/50"}`}>
                    <input
                      {...comunes}
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-accent)]"
                      checked={marcada}
                      onChange={(e) => cambiar(campo.clave, e.target.checked ? "si" : "")}
                    />
                    <span>{tr(campo.textoCasilla ?? campo.etiqueta)}</span>
                  </label>
                )
              } else if (campo.tipo === "sesiones") {
                const filas = (Array.isArray(valor) ? valor : []).map((v) => v.split("|"))
                const poner = (nuevas: string[][]) => cambiar(campo.clave, nuevas.map((f) => f.join("|")))
                const claseMini = "w-full rounded-xl border border-border bg-surface-alt px-3 py-2 font-body text-sm text-text outline-none transition-colors focus:border-accent disabled:opacity-60"
                control = (
                  <fieldset aria-describedby={describe} aria-invalid={error ? true : undefined} className="flex flex-col gap-2">
                    <legend className="sr-only">{tr(campo.etiqueta)}</legend>
                    {filas.map(([fecha, inicio, fin], i) => (
                      <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl border border-border p-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
                        <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                          <span className="font-body text-xs text-text-muted">{tr("Sesión")} {i + 1}: {tr("fecha")}</span>
                          <input type="date" value={fecha ?? ""} disabled={guardando} onBlur={() => tocar(campo.clave)} className={claseMini}
                            onChange={(e) => poner(filas.map((f, j) => (j === i ? [e.target.value, f[1] ?? "", f[2] ?? ""] : f)))} />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-body text-xs text-text-muted">{tr("Inicio")}</span>
                          <input type="time" value={inicio ?? ""} disabled={guardando} onBlur={() => tocar(campo.clave)} className={claseMini}
                            onChange={(e) => poner(filas.map((f, j) => (j === i ? [f[0] ?? "", e.target.value, f[2] ?? ""] : f)))} />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-body text-xs text-text-muted">{tr("Fin")}</span>
                          <input type="time" value={fin ?? ""} disabled={guardando} onBlur={() => tocar(campo.clave)} className={claseMini}
                            onChange={(e) => poner(filas.map((f, j) => (j === i ? [f[0] ?? "", f[1] ?? "", e.target.value] : f)))} />
                        </label>
                        <button type="button" disabled={guardando} onClick={() => { tocar(campo.clave); poner(filas.filter((_, j) => j !== i)) }}
                          className={`${claseBotonIcono} ${hoverPeligro} self-end`} aria-label={tr("Quitar la sesión {n}", { n: i + 1 })} title={tr("Quitar")}>
                          <Icono nombre="eliminar" />
                        </button>
                      </div>
                    ))}
                    <button type="button" disabled={guardando} onClick={() => poner([...filas, ["", "", ""]])} className={`${claseBotonSecundario} self-start`}>
                      <Icono nombre="mas" /> {tr("Agregar sesión")}
                    </button>
                  </fieldset>
                )
              } else if (campo.tipo === "imagen") {
                control = (
                  <CampoImagen
                    id={id}
                    valor={comoTexto(valor)}
                    deshabilitado={guardando}
                    describe={describe}
                    onCambiar={(url) => cambiar(campo.clave, url)}
                  />
                )
              } else if (campo.tipo === "area") {
                control = (
                  <textarea
                    {...comunes}
                    rows={amplio ? 2 : 3}
                    maxLength={campo.max}
                    placeholder={campo.placeholder}
                    value={comoTexto(valor)}
                    onChange={(e) => cambiar(campo.clave, e.target.value)}
                    className={`${claseEntrada} resize-y`}
                  />
                )
              } else {
                const tipos = { texto: "text", numero: "number", fecha: "date", hora: "time", fechaHora: "datetime-local", email: "email", tel: "tel", clave: "password" } as const
                control = (
                  <input
                    {...comunes}
                    type={tipos[(campo.tipo ?? "texto") as keyof typeof tipos]}
                    inputMode={campo.tipo === "numero" ? "numeric" : campo.tipo === "tel" ? "tel" : undefined}
                    min={campo.tipo === "numero" ? campo.min : undefined}
                    max={campo.tipo === "numero" ? campo.max : undefined}
                    maxLength={campo.tipo !== "numero" ? campo.max : undefined}
                    placeholder={campo.placeholder}
                    autoComplete={campo.tipo === "clave" ? "new-password" : "off"}
                    value={comoTexto(valor)}
                    onChange={(e) => cambiar(campo.clave, e.target.value)}
                    className={claseEntrada}
                  />
                )
              }

              return (
                <Fragment key={campo.clave}>
                  {nuevaSeccion && (
                    <p className={`mt-1 border-b border-border pb-2 font-condensed text-xs font-bold uppercase tracking-[0.2em] text-accent sm:col-span-2 ${amplio ? "lg:col-span-4" : ""}`}>
                      {campo.seccion}
                    </p>
                  )}
                <div className={anchoCampo(campo)}>
                  <label htmlFor={campo.tipo === "multiple" || campo.tipo === "casilla" || campo.tipo === "sesiones" ? undefined : id} className="mb-1.5 block font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">
                    {tr(campo.etiqueta)}
                    {campo.requerido && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
                  </label>
                  {control}
                  {campo.ayuda && <p id={idAyuda} className="mt-1 font-body text-xs text-text-muted">{tr(campo.ayuda)}</p>}
                  {error && <p id={idError} className="mt-1 font-body text-xs font-medium text-red-600 dark:text-red-300">{tr(error)}</p>}
                </div>
                </Fragment>
              )
            })}
          </div>
        </div>

        <footer className="flex flex-col-reverse gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
          <p className="font-body text-xs text-text-muted sm:mr-auto">
            {tr("Los campos con")} <span className="text-red-500" aria-hidden="true">*</span>
            <span className="sr-only">{tr("asterisco")}</span> {tr("son obligatorios.")}
          </p>
          <button type="button" onClick={onCerrar} disabled={guardando} className={claseBotonSecundario}>{tr("Cancelar")}</button>
          <button type="submit" disabled={guardando} aria-busy={guardando} className={claseBotonPrincipal}>
            {guardando && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
            {guardando ? tr("Guardando…") : modo === "crear" ? tr("Crear {singular}", { singular: tr(definicion.singular) }) : tr("Guardar cambios")}
          </button>
        </footer>
      </form>
    </div>
  )
}

/* ─── Ver: ficha de solo lectura (sin botones de editar, activar ni eliminar) ─── */

export function DetalleRecurso<T>({
  definicion,
  fila,
  onCerrar,
}: {
  definicion: DefinicionRecurso<T>
  fila: T
  onCerrar: () => void
}) {
  const tituloId = useId()
  const cerrarRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    cerrarRef.current?.focus()
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && onCerrar()
    document.addEventListener("keydown", alTeclear)
    return () => {
      document.removeEventListener("keydown", alTeclear)
      anterior?.focus?.()
    }
  }, [onCerrar])
  const columnas = [...definicion.columnas, ...(definicion.detalle ?? [])]
  const valor = (col: ColumnaTabla<T>) =>
    col.render ? col.render(fila) : tr(String((fila as Record<string, unknown>)[col.clave] ?? "—"))
  const estado = (fila as FilaBase).estado
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 animar-fondo"
      onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-border bg-surface shadow-2xl sm:rounded-3xl animar-entrada"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div className="min-w-0">
            <p className="font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-accent">{tr(definicion.titulo)} · {tr("Solo lectura")}</p>
            <h2 id={tituloId} className="mt-1 truncate font-display text-2xl uppercase leading-none text-text">{definicion.nombreFila(fila)}</h2>
          </div>
          <button ref={cerrarRef} type="button" onClick={onCerrar} className={`${claseBotonIcono} ${hoverNeutro}`} aria-label={tr("Cerrar")}>
            <Icono nombre="cerrar" clase="h-5 w-5" />
          </button>
        </header>
        <dl className="grid flex-1 gap-x-6 gap-y-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {columnas.map((col) => (
            <div key={col.clave} className="min-w-0">
              <dt className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-muted">{tr(col.etiqueta)}</dt>
              <dd className="mt-1 break-words font-body text-sm text-text">{valor(col)}</dd>
            </div>
          ))}
          {definicion.conEstado && (
            <div>
              <dt className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-muted">{tr("Estado")}</dt>
              <dd className="mt-1"><StatusBadge status={estado ?? "—"} /></dd>
            </div>
          )}
        </dl>
        <footer className="flex justify-end border-t border-border px-6 py-4">
          <button type="button" onClick={onCerrar} className={claseBotonSecundario}>{tr("Cerrar")}</button>
        </footer>
      </section>
    </div>
  )
}

/* ─── Pantalla ─── */

/* ─── Foto (Vercel Blob): sube el archivo y guarda la URL en el campo ─── */

function CampoImagen({ id, valor, deshabilitado, describe, onCambiar }: {
  id: string
  valor: string
  deshabilitado: boolean
  describe?: string
  onCambiar: (url: string) => void
}) {
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const subir = async (archivo: File | undefined) => {
    if (!archivo) return
    setError(null)
    if (archivo.size > 4 * 1024 * 1024) {
      setError(tr("La imagen pesa más de 4 MB."))
      return
    }
    setSubiendo(true)
    try {
      onCambiar((await recursoApi.subirImagen(archivo)).url)
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setSubiendo(false)
      if (entrada.current) entrada.current.value = ""
    }
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center" aria-describedby={describe}>
      <div className="relative grid aspect-[4/3] w-full shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-surface-alt sm:w-40">
        {valor ? (
          <img src={valor} alt={tr("Vista previa de la foto")} className="h-full w-full object-cover" />
        ) : (
          <span className="px-3 text-center font-body text-xs text-text-muted">{tr("Sin foto")}</span>
        )}
        {subiendo && <span className="esqueleto absolute inset-0" aria-hidden="true" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <input
          ref={entrada}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={deshabilitado || subiendo}
          onChange={(e) => subir(e.target.files?.[0])}
          className="block w-full font-body text-xs text-text-soft file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-accent file:px-4 file:py-2 file:font-condensed file:text-xs file:font-bold file:uppercase file:tracking-wider file:text-on-accent"
        />
        <p className="font-body text-xs text-text-muted">{subiendo ? tr("Subiendo…") : tr("JPG, PNG o WebP de máximo 4 MB.")}</p>
        {valor && !subiendo && (
          <button type="button" onClick={() => onCambiar("")} className="self-start font-condensed text-xs font-semibold uppercase tracking-wider text-red-600 hover:underline dark:text-red-300">
            {tr("Quitar foto")}
          </button>
        )}
        {error && <p role="alert" className="font-body text-xs font-medium text-red-600 dark:text-red-300">{error}</p>}
      </div>
    </div>
  )
}

// Otra forma de crear desde la misma pantalla (p. ej. "Nuevo grupo de competencia")
export interface CreacionExtra {
  etiqueta: string
  definicion: DefinicionRecurso<any> // eslint-disable-line @typescript-eslint/no-explicit-any
}

interface PantallaRecursoProps<T> {
  definicion: DefinicionRecurso<T>
  // Abre el formulario de creación al entrar (acciones rápidas del Dashboard)
  abrirCrear?: boolean
  onCrearAbierto?: () => void
  // Sede de la cuenta (administrador de sede); null = sin restricción
  sedeFija?: number | null
  // Reemplaza el formulario genérico de creación (inscripción del estudiante)
  alCrear?: () => void
  // Reemplaza el formulario genérico de edición (edición del estudiante con su acudiente)
  alEditar?: (fila: T) => void
  // Botones adicionales por fila (por ejemplo, ver la ficha)
  accionesFila?: (fila: T) => ReactNode
  // Cambia el valor para volver a cargar la lista desde afuera
  recargar?: number
  // false oculta "Nuevo" (por ejemplo, sedes para un administrador de sede)
  permiteCrear?: boolean
  // false oculta editar, inactivar y eliminar en esa fila (registros de otra sede)
  puedeGestionar?: (fila: T) => boolean
  // Privilegios del rol en el módulo (nivel 3). Sin valor = todos
  privilegios?: string[]
  // Contenido bajo el encabezado (avisos propios del módulo)
  antesDeLista?: ReactNode
  // Botones de creación adicionales con su propia definición (ruta y campos)
  creacionesExtra?: CreacionExtra[]
  // Edición con otra definición para algunas filas (grupo de competencia)
  definicionEdicion?: (fila: T) => DefinicionRecurso<any> | undefined // eslint-disable-line @typescript-eslint/no-explicit-any
  // Se llama con la respuesta del servidor al crear (avisos del backend)
  alCreado?: (respuesta: unknown) => void
  // Muestra cada registro como tarjeta en lugar de la tabla (métodos de pago)
  vistaTarjeta?: (fila: T, acciones: ReactNode) => ReactNode
}

type Accion<T> = { tipo: "estado" | "eliminar"; fila: T } | null

export default function PantallaRecurso<T extends FilaBase>({
  definicion: definicionBase,
  abrirCrear,
  onCrearAbierto,
  sedeFija,
  alCrear,
  alEditar,
  accionesFila,
  recargar,
  permiteCrear: permiteCrearProp = true,
  puedeGestionar,
  privilegios,
  antesDeLista,
  creacionesExtra,
  definicionEdicion,
  alCreado,
  vistaTarjeta,
}: PantallaRecursoProps<T>) {
  // Lo que el rol puede hacer en el módulo; el backend vuelve a validar cada acción
  const permitido = (accion: string) => !privilegios || privilegios.includes(accion)
  const permiteCrear = permiteCrearProp && permitido("crear")
  const definicion = useMemo(() => conSedeFija(definicionBase, sedeFija), [definicionBase, sedeFija])
  const [contexto, setContexto] = useState<ContextoLista>(() => {
    const guardado = contextos.get(definicion.id)
    return guardado ? { ...guardado, tamano: REGISTROS_POR_PAGINA } : contextoInicial()
  })
  const [busqueda, setBusqueda] = useState(contexto.buscar)
  const [filas, setFilas] = useState<T[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<{ mensaje: string; sinPermiso: boolean } | null>(null)
  const [opcionesFiltro, setOpcionesFiltro] = useState<Record<string, Opcion[]>>({})
  // `propia`: definición distinta a la de la lista (creación extra o edición especial)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [formulario, setFormulario] = useState<{ modo: "crear" | "editar"; fila: T | null; propia?: DefinicionRecurso<any> } | null>(null)
  const [accion, setAccion] = useState<Accion<T>>(null)
  const [procesando, setProcesando] = useState(false)
  const [errorAccion, setErrorAccion] = useState<string | undefined>()
  const [aviso, setAviso] = useState<string | null>(null)
  const [viendo, setViendo] = useState<T | null>(null)
  const cerrarVer = useCallback(() => setViendo(null), [])
  const peticion = useRef(0)

  // Guarda filtros y página para volver al mismo punto
  useEffect(() => {
    contextos.set(definicion.id, contexto)
  }, [contexto, definicion.id])

  const actualizar = (cambios: Partial<ContextoLista>) =>
    setContexto((prev) => ({ ...prev, pagina: 1, ...cambios }))

  // Búsqueda con espera corta para no consultar en cada tecla
  useEffect(() => {
    if (busqueda === contexto.buscar) return
    const espera = window.setTimeout(() => actualizar({ buscar: busqueda }), 350)
    return () => window.clearTimeout(espera)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda])

  const cargar = useCallback(async () => {
    const numero = ++peticion.current
    setCargando(true)
    setError(null)
    try {
      const respuesta = await recursoApi.listar<T>(definicion.ruta, {
        pagina: contexto.pagina,
        tamano: contexto.tamano,
        buscar: contexto.buscar,
        estado: definicion.conEstado ? contexto.estado : undefined,
        ...contexto.filtros,
        // Con sede fija no se envía un filtro de sede guardado de otra sesión
        ...(sedeFija ? { sede: undefined } : {}),
      })
      if (numero !== peticion.current) return
      // Si se borró el último registro de la página, vuelve a la anterior
      if (respuesta.datos.length === 0 && respuesta.total > 0 && contexto.pagina > 1) {
        setContexto((prev) => ({ ...prev, pagina: Math.max(1, Math.ceil(respuesta.total / prev.tamano)) }))
        return
      }
      setFilas(respuesta.datos)
      setTotal(respuesta.total)
    } catch (e) {
      if (numero !== peticion.current) return
      const codigo = (e as ErrorApi)?.codigo
      setError({ mensaje: mensajeError(e), sinPermiso: codigo === "no_autorizado" })
    } finally {
      if (numero === peticion.current) setCargando(false)
    }
  }, [contexto, definicion, sedeFija])

  useEffect(() => {
    cargar()
  }, [cargar, recargar])

  // Opciones de los filtros y de los campos sin dependencia (una vez)
  // Se usa la definición completa: con sede fija, el campo sede solo aparece al editar
  const fuentesBase = useMemo(() => {
    const nombres = new Set<string>()
    definicionBase.filtros?.forEach((f) => nombres.add(f.fuente))
    ;[definicionBase, ...(creacionesExtra ?? []).map((c) => c.definicion)].forEach((d) =>
      d.campos.forEach((c) => c.fuente && !c.dependeDe && nombres.add(c.fuente)),
    )
    return [...nombres]
  }, [definicionBase, creacionesExtra])

  const cargarFuentes = useCallback(() => {
    const todas: Record<string, CargadorOpciones> = Object.assign({}, ...(creacionesExtra ?? []).map((c) => c.definicion.fuentes ?? {}), definicion.fuentes ?? {})
    fuentesBase.forEach((nombre) => {
      todas[nombre]?.({})
        .then((lista) => setOpcionesFiltro((prev) => ({ ...prev, [nombre]: lista })))
        .catch(() => setOpcionesFiltro((prev) => ({ ...prev, [nombre]: prev[nombre] ?? [] })))
    })
  }, [definicion, fuentesBase, creacionesExtra])

  useEffect(() => {
    cargarFuentes()
  }, [cargarFuentes])

  const abrirNuevo = useCallback(() => {
    if (!permiteCrear) return
    if (alCrear) alCrear()
    else setFormulario({ modo: "crear", fila: null })
  }, [alCrear, permiteCrear])

  useEffect(() => {
    if (!abrirCrear) return
    abrirNuevo()
    onCrearAbierto?.()
  }, [abrirCrear, onCrearAbierto, abrirNuevo])

  useEffect(() => {
    if (!aviso) return
    const espera = window.setTimeout(() => setAviso(null), 4500)
    return () => window.clearTimeout(espera)
  }, [aviso])

  const articulo = definicion.genero === "f" ? "La" : "El"
  const nombreDe = (fila: T) => definicion.nombreFila(fila)

  const guardar = async (valores: Valores): Promise<ErrorGuardado | null> => {
    const modo = formulario?.modo ?? "crear"
    const def = formulario?.propia ?? definicion
    try {
      const cuerpo = def.aSolicitud(valores, modo)
      if (modo === "crear") {
        alCreado?.(await recursoApi.crear(def.ruta, cuerpo))
      } else if (formulario?.fila) {
        await recursoApi.actualizar(def.ruta, formulario.fila[def.idClave as keyof T] as unknown as string, cuerpo)
      }
      setFormulario(null)
      const art = def.genero === "f" ? "La" : "El"
      setAviso(tr(modo === "crear" ? "{articulo} {singular} se creó correctamente." : "{articulo} {singular} se actualizó correctamente.", { articulo: art, singular: tr(def.singular) }))
      // Los catálogos nuevos aparecen en los filtros y formularios
      cargarFuentes()
      await cargar()
      return null
    } catch (e) {
      const campos = erroresDeCampo(e)
      return {
        general: Object.keys(campos).length ? tr("Revisa los campos marcados.") : mensajeError(e),
        campos,
      }
    }
  }

  const confirmarAccion = async () => {
    if (!accion) return
    setProcesando(true)
    setErrorAccion(undefined)
    const id = accion.fila[definicion.idClave] as unknown as string
    try {
      if (accion.tipo === "eliminar") {
        await recursoApi.eliminar(definicion.ruta, id)
        setAviso(tr("{articulo} {singular} se eliminó.", { articulo, singular: tr(definicion.singular) }))
      } else {
        const activar = accion.fila.idEstado !== ESTADO_ACTIVO
        await recursoApi.cambiarEstado(definicion.ruta, id, activar ? ESTADO_ACTIVO : ESTADO_INACTIVO)
        setAviso(tr(activar ? "{articulo} {singular} quedó {activa}." : "{articulo} {singular} quedó {inactiva}.", { articulo, singular: tr(definicion.singular), activa: definicion.genero === "f" ? "activa" : "activo", inactiva: definicion.genero === "f" ? "inactiva" : "inactivo" }))
      }
      setAccion(null)
      cargarFuentes()
      await cargar()
    } catch (e) {
      setErrorAccion(mensajeError(e))
    } finally {
      setProcesando(false)
    }
  }

  const filtrosActivos =
    Object.values(contexto.filtros).filter(Boolean).length + (contexto.estado ? 1 : 0) + (contexto.buscar ? 1 : 0)
  const limpiarFiltros = () => {
    setBusqueda("")
    actualizar({ buscar: "", estado: "", filtros: {} })
  }
  const totalPaginas = Math.max(1, Math.ceil(total / contexto.tamano))

  const acciones = (fila: T) => {
    const activo = fila.idEstado === ESTADO_ACTIVO
    const nombre = nombreDe(fila)
    // Ver va primero en todos los módulos y es solo lectura
    const ver = !definicion.sinVer && (
      <button type="button" className={`${claseBotonIcono} ${hoverNeutro}`} onClick={() => setViendo(fila)} aria-label={tr("Ver {nombre}", { nombre })} title={tr("Ver")}>
        <Icono nombre="ojo" />
      </button>
    )
    if (puedeGestionar && !puedeGestionar(fila)) {
      return <div className="flex items-center justify-end gap-1">{ver}{accionesFila?.(fila)}</div>
    }
    return (
      <div className="flex items-center justify-end gap-1">
        {ver}
        {accionesFila?.(fila)}
        {permitido("editar") && !definicion.sinEditar && (definicion.campos.length > 0 || alEditar) && (
          <button type="button" className={`${claseBotonIcono} ${hoverNeutro}`} onClick={() => (alEditar ? alEditar(fila) : setFormulario({ modo: "editar", fila, propia: definicionEdicion?.(fila) }))} aria-label={tr("Editar {nombre}", { nombre })} title={tr("Editar")}>
            <Icono nombre="editar" />
          </button>
        )}
        {definicion.conEstado && permitido("editar") && (
          <button
            type="button"
            className={`${claseBotonIcono} ${activo ? hoverPeligro : hoverExito}`}
            onClick={() => {
              setErrorAccion(undefined)
              setAccion({ tipo: "estado", fila })
            }}
            aria-label={tr(activo ? "Inactivar {nombre}" : "Activar {nombre}", { nombre })}
            title={tr(activo ? "Inactivar" : "Activar")}
          >
            <Icono nombre={activo ? "inactivar" : "encender"} />
          </button>
        )}
        {definicion.eliminable && permitido("eliminar") && (
          <button
            type="button"
            className={`${claseBotonIcono} ${hoverPeligro}`}
            onClick={() => {
              setErrorAccion(undefined)
              setAccion({ tipo: "eliminar", fila })
            }}
            aria-label={tr("Eliminar {nombre}", { nombre })}
            title={tr("Eliminar")}
          >
            <Icono nombre="eliminar" />
          </button>
        )}
      </div>
    )
  }

  const textoAccion = () => {
    if (!accion) return { titulo: "", mensaje: "", boton: "", bloqueo: undefined as string | undefined, peligro: false }
    const nombre = nombreDe(accion.fila)
    if (accion.tipo === "eliminar") {
      return {
        titulo: tr("Eliminar {singular}", { singular: tr(definicion.singular) }),
        mensaje: tr("Se eliminará “{nombre}” de forma permanente. Esta acción no se puede deshacer.", { nombre }),
        boton: tr("Eliminar"),
        bloqueo: definicion.bloqueoEliminar?.(accion.fila) ?? errorAccion,
        peligro: true,
      }
    }
    const activo = accion.fila.idEstado === ESTADO_ACTIVO
    const advertencia = activo ? definicion.avisoInactivar?.(accion.fila) : undefined
    return {
      titulo: tr(activo ? "Inactivar {singular}" : "Activar {singular}", { singular: tr(definicion.singular) }),
      mensaje: activo
        ? tr("“{nombre}” dejará de aparecer en las listas de selección. El registro y su historial se conservan y puedes activarlo de nuevo.", { nombre }) + (advertencia ? ` ${tr(advertencia)}` : "")
        : tr("“{nombre}” volverá a estar disponible en las listas de selección.", { nombre }),
      boton: tr(activo ? "Inactivar" : "Activar"),
      bloqueo: errorAccion,
      peligro: activo,
    }
  }
  const datosAccion = textoAccion()

  const controlFiltro = "rounded-xl border border-border bg-surface-alt px-3 py-2.5 font-body text-sm text-text outline-none transition-colors focus:border-accent cursor-pointer"

  return (
    <section aria-labelledby={`${definicion.id}-titulo`} className="flex flex-col gap-6">
      {/* Avisos de éxito, anunciados a lectores de pantalla */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-[70] flex justify-end sm:inset-x-auto sm:right-6">
        {aviso && (
          <p role="status" className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-surface px-5 py-4 font-body text-sm font-semibold text-emerald-700 shadow-2xl shadow-black/20 dark:text-emerald-300 animar-entrada">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500/15"><Icono nombre="check" /></span>
            {aviso}
            <button type="button" onClick={() => setAviso(null)} className="ml-1 text-text-muted hover:text-text" aria-label={tr("Cerrar aviso")}>
              <Icono nombre="cerrar" />
            </button>
          </p>
        )}
      </div>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-accent">{definicion.grupo && tr(definicion.grupo)}</p>
          <h1 id={`${definicion.id}-titulo`} className="display mt-2 text-4xl text-text sm:text-5xl">{tr(definicion.titulo)}</h1>
          <p className="mt-2 font-body text-sm text-text-soft">{tr(definicion.descripcion)}</p>
        </div>
        {permiteCrear && (
          <div className="flex flex-wrap gap-2">
            {creacionesExtra?.map((extra) => (
              <button key={extra.etiqueta} type="button" onClick={() => setFormulario({ modo: "crear", fila: null, propia: extra.definicion })} className={claseBotonSecundario}>
                <Icono nombre="mas" />
                {tr(extra.etiqueta)}
              </button>
            ))}
            <button type="button" onClick={abrirNuevo} className={claseBotonPrincipal}>
              <Icono nombre="mas" />
              {definicion.etiquetaCrear ? tr(definicion.etiquetaCrear) : tr(definicion.genero === "f" ? "Nueva {singular}" : "Nuevo {singular}", { singular: tr(definicion.singular) })}
            </button>
          </div>
        )}
      </header>

      {antesDeLista}

      {/* Búsqueda y filtros */}
      <div role="search" className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-3">
        {!definicion.sinBusqueda && (
        <label className="relative min-w-0 flex-1 basis-56">
          <span className="sr-only">{tr("Buscar {titulo}", { titulo: tr(definicion.titulo).toLowerCase() })}</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"><Icono nombre="buscar" /></span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={definicion.buscarPlaceholder ? tr(definicion.buscarPlaceholder) : tr("Buscar {titulo}…", { titulo: tr(definicion.titulo).toLowerCase() })}
            className={`${claseEntrada} pl-9`}
          />
        </label>
        )}
        <MenuFiltros
          conEstado={Boolean(definicion.conEstado)}
          filtros={definicion.filtros ?? []}
          opciones={opcionesFiltro}
          estado={contexto.estado}
          valores={contexto.filtros}
          onCambiar={(cambio) => actualizar(cambio)}
        />
        {filtrosActivos > 0 && (
          <button type="button" onClick={limpiarFiltros} className="font-condensed text-sm font-semibold uppercase tracking-wider text-accent underline-offset-4 hover:underline">
            {tr("Limpiar")} ({filtrosActivos})
          </button>
        )}
      </div>

      {/* Resultados */}
      <div className="overflow-hidden rounded-[20px] border border-border bg-surface" aria-busy={cargando}>
        {error ? (
          <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-500/10 text-red-500"><Icono nombre="alerta" clase="h-6 w-6" /></span>
            <h2 className="font-display text-xl uppercase text-text">
              {error.sinPermiso ? tr("Sin permiso para este módulo") : tr("No se pudo cargar la información")}
            </h2>
            <p className="max-w-md font-body text-sm text-text-soft">{error.mensaje}</p>
            {!error.sinPermiso && (
              <button type="button" onClick={cargar} className={claseBotonSecundario}>
                <Icono nombre="recargar" /> Reintentar
              </button>
            )}
          </div>
        ) : cargando && filas.length === 0 ? (
          <div className="flex flex-col gap-3 p-5" aria-label={tr("Cargando registros")}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="esqueleto h-11 rounded-xl" />
            ))}
            <span className="sr-only">{tr("Cargando…")}</span>
          </div>
        ) : filas.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-accent/20 bg-accent/10 text-accent"><Icono nombre="vacio" clase="h-6 w-6" /></span>
            <h2 className="font-display text-xl uppercase text-text">{filtrosActivos ? tr("Sin resultados") : tr("Aún no hay {titulo}", { titulo: tr(definicion.titulo).toLowerCase() })}</h2>
            <p className="max-w-md font-body text-sm text-text-soft">
              {filtrosActivos
                ? tr("Ningún registro coincide con la búsqueda o los filtros.")
                : definicion.textoVacio ? tr(definicion.textoVacio) : permiteCrear ? tr(definicion.genero === "f" ? "Crea la primera {singular} para empezar." : "Crea el primer {singular} para empezar.", { singular: tr(definicion.singular) }) : tr("Todavía no hay registros.")}
            </p>
            {filtrosActivos ? (
              <button type="button" onClick={limpiarFiltros} className={claseBotonSecundario}>{tr("Limpiar filtros")}</button>
            ) : (
              permiteCrear && (
                <button type="button" onClick={abrirNuevo} className={claseBotonPrincipal}>
                  <Icono nombre="mas" /> {tr(definicion.genero === "f" ? "Nueva {singular}" : "Nuevo {singular}", { singular: tr(definicion.singular) })}
                </button>
              )
            )}
          </div>
        ) : (
          <div className={`transition-opacity ${cargando ? "opacity-60" : ""}`}>
            {vistaTarjeta ? (
              <ul className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filas.map((fila) => (
                  <li key={String(fila[definicion.idClave])}>{vistaTarjeta(fila, acciones(fila))}</li>
                ))}
              </ul>
            ) : (
            <>
            {/* Tabla en pantallas medianas y grandes */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">
                  {tr(total === 1 ? "{titulo}: {total} registro, página {pagina} de {paginas}" : "{titulo}: {total} registros, página {pagina} de {paginas}", { titulo: tr(definicion.titulo), total, pagina: contexto.pagina, paginas: totalPaginas })}
                </caption>
                <thead>
                  <tr className="border-b border-border bg-surface-alt/60">
                    {definicion.columnas.map((col) => (
                      <th key={col.clave} scope="col" className={`px-5 py-3 font-condensed text-xs font-semibold uppercase tracking-wider text-text-muted ${col.alinear === "derecha" ? "text-right" : ""}`}>
                        {tr(col.etiqueta)}
                      </th>
                    ))}
                    {definicion.conEstado && <th scope="col" className="px-5 py-3 font-condensed text-xs font-semibold uppercase tracking-wider text-text-muted">{tr("Estado")}</th>}
                    <th scope="col" className="px-5 py-3 text-right font-condensed text-xs font-semibold uppercase tracking-wider text-text-muted">{tr("Acciones")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((fila) => (
                    <tr key={String(fila[definicion.idClave])} className="border-b border-border last:border-0 transition-colors hover:bg-accent/5">
                      {definicion.columnas.map((col, i) => {
                        const contenido = col.render ? col.render(fila) : tr(String((fila as Record<string, unknown>)[col.clave] ?? "—"))
                        return i === 0 ? (
                          <th key={col.clave} scope="row" className="px-5 py-3.5 font-body text-sm font-semibold text-text">{contenido}</th>
                        ) : (
                          <td key={col.clave} className={`px-5 py-3.5 font-body text-sm text-text-soft ${col.alinear === "derecha" ? "text-right tabular-nums" : ""}`}>{contenido}</td>
                        )
                      })}
                      {definicion.conEstado && <td className="px-5 py-3.5"><StatusBadge status={fila.estado ?? "—"} /></td>}
                      <td className="px-5 py-2">{acciones(fila)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tarjetas en móvil */}
            <ul className="divide-y divide-border md:hidden">
              {filas.map((fila) => (
                <li key={String(fila[definicion.idClave])} className="flex flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-body text-sm font-semibold text-text">
                      {definicion.columnas[0].render ? definicion.columnas[0].render(fila) : String((fila as Record<string, unknown>)[definicion.columnas[0].clave] ?? "—")}
                    </p>
                    {definicion.conEstado && <StatusBadge status={fila.estado ?? "—"} />}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {definicion.columnas.slice(1).map((col) => (
                      <div key={col.clave} className="min-w-0">
                        <dt className="font-condensed text-[11px] uppercase tracking-wider text-text-muted">{tr(col.etiqueta)}</dt>
                        <dd className="truncate font-body text-sm text-text-soft">
                          {col.render ? col.render(fila) : tr(String((fila as Record<string, unknown>)[col.clave] ?? "—"))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {acciones(fila)}
                </li>
              ))}
            </ul>
            </>
            )}

            {total > REGISTROS_POR_PAGINA && (
              <Paginacion
                total={total}
                pagina={contexto.pagina}
                tamano={contexto.tamano}
                totalPaginas={totalPaginas}
                onPagina={(pagina) => setContexto((prev) => ({ ...prev, pagina }))}
              />
            )}
          </div>
        )}
      </div>

      {formulario && (
        <FormularioRecurso
          definicion={camposDelModo(conSedeFija(formulario.propia ?? definicionBase, sedeFija, formulario.modo), formulario.modo)}
          modo={formulario.modo}
          valoresIniciales={
            formulario.fila
              ? (formulario.propia ?? definicion).aFormulario(formulario.fila)
              : { ...((formulario.propia ? conSedeFija(formulario.propia, sedeFija) : definicion).valoresIniciales ?? {}) }
          }
          opcionesBase={opcionesFiltro}
          onGuardar={guardar}
          onCerrar={() => setFormulario(null)}
        />
      )}

      {viendo && <DetalleRecurso definicion={definicion} fila={viendo} onCerrar={cerrarVer} />}

      <ConfirmDialog
        open={Boolean(accion)}
        title={datosAccion.titulo}
        message={datosAccion.mensaje}
        confirmLabel={datosAccion.boton}
        blockedMessage={datosAccion.bloqueo}
        tone={datosAccion.peligro ? "peligro" : "normal"}
        loading={procesando}
        onConfirm={confirmarAccion}
        onClose={() => setAccion(null)}
      />
    </section>
  )
}

/*
 * Un solo botón "Filtrar" que abre un desplegable con todos los filtros de la lista
 * (estado y los propios del módulo). Los filtros que están puestos se ven como chips
 * al lado del botón y se quitan con su X.
 */
function MenuFiltros({
  conEstado,
  filtros,
  opciones,
  estado,
  valores,
  onCambiar,
}: {
  conEstado: boolean
  filtros: FiltroLista[]
  opciones: Record<string, Opcion[]>
  estado: string
  valores: Record<string, string>
  onCambiar: (cambio: { estado?: string; filtros?: Record<string, string> }) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierto(false)
    }
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false)
    document.addEventListener("mousedown", fuera)
    document.addEventListener("keydown", tecla)
    return () => {
      document.removeEventListener("mousedown", fuera)
      document.removeEventListener("keydown", tecla)
    }
  }, [abierto])

  if (!conEstado && filtros.length === 0) return null

  const estados: Opcion[] = [
    { valor: String(ESTADO_ACTIVO), etiqueta: "Activos" },
    { valor: String(ESTADO_INACTIVO), etiqueta: "Inactivos" },
  ]
  const puestos = [
    ...(conEstado && estado ? [{ clave: "__estado", etiqueta: "Estado", valor: estados.find((o) => o.valor === estado)?.etiqueta ?? estado }] : []),
    ...filtros
      .filter((f) => valores[f.clave])
      .map((f) => ({
        clave: f.clave,
        etiqueta: f.etiqueta,
        valor: opciones[f.fuente]?.find((o) => o.valor === valores[f.clave])?.etiqueta ?? valores[f.clave],
      })),
  ]
  const quitar = (clave: string) =>
    clave === "__estado" ? onCambiar({ estado: "" }) : onCambiar({ filtros: { ...valores, [clave]: "" } })
  const idPanel = "menu-filtros"

  return (
    <div ref={contenedor} className="relative flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls={idPanel}
        className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 font-condensed text-sm font-semibold uppercase tracking-wider transition-colors ${
          abierto || puestos.length ? "border-accent bg-accent/10 text-text" : "border-border text-text-soft hover:border-accent hover:text-text"
        }`}
      >
        <Icono nombre="filtrar" />
        {tr("Filtrar")}
        {puestos.length > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 font-condensed text-xs font-bold text-on-accent">{puestos.length}</span>
        )}
      </button>

      {puestos.map((p) => (
        <span key={p.clave} className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-alt pl-3 pr-1 font-body text-xs text-text">
          <span className="text-text-muted">{tr(p.etiqueta)}:</span> {tr(p.valor)}
          <button
            type="button"
            onClick={() => quitar(p.clave)}
            className="grid h-6 w-6 place-items-center rounded-full text-text-muted hover:bg-border hover:text-text"
            aria-label={tr("Quitar filtro {filtro}", { filtro: tr(p.etiqueta).toLowerCase() })}
          >
            <Icono nombre="cerrar" clase="h-3.5 w-3.5" />
          </button>
        </span>
      ))}

      {abierto && (
        <div
          id={idPanel}
          role="dialog"
          aria-label={tr("Filtros")}
          className="animar-entrada absolute left-0 top-full z-30 mt-2 flex w-[min(20rem,calc(100vw-3rem))] flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-2xl"
        >
          <p className="font-condensed text-xs font-bold uppercase tracking-wider text-text">{tr("Filtros")}</p>
          {conEstado && (
            <label className="flex flex-col gap-1.5">
              <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr("Estado")}</span>
              <select value={estado} onChange={(e) => onCambiar({ estado: e.target.value })} className={`${claseEntrada} cursor-pointer`}>
                <option value="">{tr("Todos los estados")}</option>
                {estados.map((o) => <option key={o.valor} value={o.valor}>{tr(o.etiqueta)}</option>)}
              </select>
            </label>
          )}
          {filtros.map((filtro) => (
            <label key={filtro.clave} className="flex flex-col gap-1.5">
              <span className="font-condensed text-xs font-semibold uppercase tracking-wider text-text-soft">{tr(filtro.etiqueta)}</span>
              <select
                value={valores[filtro.clave] ?? ""}
                onChange={(e) => onCambiar({ filtros: { ...valores, [filtro.clave]: e.target.value } })}
                className={`${claseEntrada} cursor-pointer`}
              >
                <option value="">{tr("Todas")}</option>
                {(opciones[filtro.fuente] ?? []).map((o) => <option key={o.valor} value={o.valor}>{tr(o.etiqueta)}</option>)}
              </select>
            </label>
          ))}
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            <button
              type="button"
              onClick={() => onCambiar({ estado: "", filtros: {} })}
              disabled={puestos.length === 0}
              className="font-condensed text-sm font-semibold uppercase tracking-wider text-accent underline-offset-4 hover:underline disabled:opacity-40 disabled:hover:no-underline"
            >
              {tr("Quitar todos")}
            </button>
            <button type="button" onClick={() => setAbierto(false)} className={claseBotonPrincipal}>{tr("Listo")}</button>
          </div>
        </div>
      )}
    </div>
  )
}
