import { recursoApi } from "@/compartido/api/recursos"
import { clienteHttp } from "@/nucleo/http/clienteHttp"
import type { DefinicionRecurso, Opcion, Valores } from "@/compartido/ui/PantallaRecurso"
import StatusBadge from "@/compartido/ui/StatusBadge"

/*
 * Definición de cada módulo conectado a la API. Los campos, límites y reglas
 * siguen los DTO del backend (backend/app/aplicacion/dtos) y las tablas de Neon.
 */

/* ─── Tipos de respuesta de la API ─── */

interface ConEstado {
  idEstado: number
  estado: string
}
export interface Sede extends ConEstado { idSede: number; nombre: string; direccion: string | null; gruposActivos: number; estudiantesActivos: number }
export interface Estilo extends ConEstado { idEstilo: number; nombre: string; gruposActivos: number }
export interface Nivel extends ConEstado { idNivel: number; nombre: string; orden: number; edadMin: number | null; edadMax: number | null; gruposActivos: number }
export interface SesionTaller {
  idSesion?: number
  fecha: string
  hora_inicio: string
  hora_fin: string
}
export interface Taller extends ConEstado {
  idTaller: number
  descripcion: string
  valor: string
  // Vacíos solo en talleres creados antes de bd/09 que aún no se han editado
  idSede: number | null
  sede: string | null
  idAula: number | null
  idInstructor: number | null
  instructor: string | null
  idEstilo: number | null
  estilo: string | null
  cupos: number | null
  inscritos: number
  sesiones: SesionTaller[]
}
interface PersonaApi {
  idPersona: number
  nombre: string
  idTipoDocumento: number
  tipoDocumento: string
  documento: string | null
  telefono: string | null
  email: string | null
  fecha_nacimiento: string | null
}
export interface Instructor extends PersonaApi, ConEstado {
  idInstructor: number
  descripcion: string | null
  sedes: { idSede: number; nombre: string }[]
  gruposActivos: number
  tieneCuenta: boolean
}
export interface Estudiante extends PersonaApi, ConEstado {
  idEstudiante: number
  idSede: number
  sede: string
  grupos: { idGrupo: number; nombre: string }[]
  // Nivel que asignó su último casting (solo sugerencia)
  nivelSugerido?: string | null
}
export interface Grupo extends ConEstado {
  idGrupo: number
  nombre: string
  idNivel: number
  nivel: string
  idEstilo: number
  estilo: string
  idInstructor: number
  instructor: string
  idSede: number
  sede: string
  idAula: number
  idTipoGrupo: number
  tipoGrupo: string
  capacidad: number
  matriculados: number
  idGrupoCompetencia: number | null
  idConvocatoria: number | null
  convocatoria: string | null
  integrantes: { idEstudiante: number; nombre: string; documento: string }[]
}
export interface Aula extends ConEstado { idAula: number; capacidad: number; idSede: number; sede: string; gruposActivos: number }
export interface MetodoPago { idMetodo: number; nombre: string; registrosAsociados: number }

/* ─── Utilidades ─── */

const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 })
export const formatoPesos = (valor: string | number) => pesos.format(Number(valor))

const texto = (v: Valores, clave: string) => String(v[clave] ?? "").trim()
const numero = (v: Valores, clave: string) => Number(texto(v, clave))
// Solo envía los campos opcionales que tienen valor
const opcional = (v: Valores, clave: string) => (texto(v, clave) ? texto(v, clave) : undefined)
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

const opcionesDe = async <T,>(ruta: string, valor: keyof T, etiqueta: (item: T) => string): Promise<Opcion[]> =>
  (await recursoApi.opciones<T>(ruta)).map((item) => ({ valor: String(item[valor]), etiqueta: etiqueta(item) }))

// Versión vigente de los términos (backend: TERMINOS_VERSION)
export const TERMINOS_VERSION = "2026-11"

// Catálogos de la base (tipo_documento y parentesco), en orden de la API
export const opcionesCatalogo = async (ruta: string): Promise<Opcion[]> =>
  (await recursoApi.opciones<{ id: number; nombre: string }>(ruta)).map((c) => ({
    valor: String(c.id),
    etiqueta: c.nombre,
  }))

const fuentesComunes = {
  sedes: () => opcionesDe<{ idSede: number; nombre: string }>("/sedes/disponibles", "idSede", (s) => s.nombre),
  niveles: () => opcionesDe<{ idNivel: number; nombre: string }>("/niveles/disponibles", "idNivel", (n) => n.nombre),
  estilos: () => opcionesDe<{ idEstilo: number; nombre: string }>("/estilos/disponibles", "idEstilo", (e) => e.nombre),
  tiposDocumento: () => opcionesCatalogo("/catalogos/tipos-documento"),
}

/* ─── Datos personales compartidos por instructores y estudiantes ─── */

const camposPersona = [
  { clave: "nombre", etiqueta: "Nombre completo", requerido: true, min: 2, max: 100, seccion: "Datos personales", nombrePersona: true },
  { clave: "idTipoDocumento", etiqueta: "Tipo de documento", tipo: "seleccion", fuente: "tiposDocumento", requerido: true, ancho: "mitad" },
  { clave: "documento", etiqueta: "Número de documento", requerido: true, min: 5, max: 20, ancho: "mitad" },
  { clave: "telefono", etiqueta: "Teléfono", tipo: "tel", max: 10, ancho: "mitad", placeholder: "3001234567", ayuda: "10 dígitos, sin espacios." },
  { clave: "email", etiqueta: "Correo electrónico", tipo: "email", max: 100, ancho: "mitad" },
  { clave: "fecha_nacimiento", etiqueta: "Fecha de nacimiento", tipo: "fecha", ancho: "mitad" },
] as const

const personaAFormulario = (p: PersonaApi): Valores => ({
  nombre: p.nombre,
  idTipoDocumento: String(p.idTipoDocumento),
  documento: p.documento ?? "",
  telefono: p.telefono ?? "",
  email: p.email ?? "",
  fecha_nacimiento: p.fecha_nacimiento ?? "",
})

const personaASolicitud = (v: Valores) => ({
  nombre: texto(v, "nombre"),
  idTipoDocumento: numero(v, "idTipoDocumento"),
  documento: texto(v, "documento"),
  telefono: opcional(v, "telefono"),
  email: opcional(v, "email"),
  fecha_nacimiento: opcional(v, "fecha_nacimiento"),
})

// Documento repetido (en tiempo real, solo al crear): el backend vuelve a validarlo al guardar
const documentoRepetido = async (v: Valores, modo: "crear" | "editar"): Promise<Record<string, string>> => {
  const documento = texto(v, "documento").replace(/[\s.-]/g, "")
  if (modo !== "crear" || documento.length < 5) return {}
  const r = await clienteHttp.get<{ disponible: boolean }>(`/catalogos/documento-disponible?documento=${encodeURIComponent(documento)}`)
  return r.disponible ? {} : { documento: "Ya hay una persona registrada con este documento." }
}

const validarFecha = (v: Valores): Record<string, string> =>
  texto(v, "fecha_nacimiento") && new Date(texto(v, "fecha_nacimiento")) > new Date()
    ? { fecha_nacimiento: "La fecha de nacimiento no puede ser futura." }
    : {}

// Teléfono colombiano: exactamente 10 dígitos (el backend aplica la misma regla)
// Se cuentan dígitos: si pasa de 10 el mensaje lo dice
export const errorTelefono = (valor: string): string | undefined => {
  const digitos = valor.replace(/\D/g, "")
  if (!valor) return undefined
  if (digitos.length > 10) return `El teléfono admite máximo 10 dígitos (tiene ${digitos.length}).`
  return /^\d{10}$/.test(valor.replace(/[\s-]/g, "")) ? undefined : "El teléfono debe tener exactamente 10 dígitos."
}

// Cédula, tarjeta de identidad y registro civil: solo números (el pasaporte admite letras)
export const errorDocumento = (valor: string, tipo: string | undefined): string | undefined => {
  const limpio = valor.replace(/[\s.-]/g, "")
  if (!limpio) return undefined
  if (!/^[A-Za-z0-9]+$/.test(limpio)) return "Usa solo letras y números."
  if (!/pasaporte/i.test(tipo ?? "") && !/^\d+$/.test(limpio)) return "Este tipo de documento solo admite números."
  if (limpio.length < 5 || limpio.length > 20) return "El documento debe tener entre 5 y 20 caracteres."
  return undefined
}

const validarNacimiento = (v: Valores, opciones: Record<string, Opcion[]> = {}): Record<string, string> => {
  const errores: Record<string, string> = { ...validarFecha(v) }
  const telefono = errorTelefono(texto(v, "telefono"))
  if (telefono) errores.telefono = telefono
  const tipo = opciones.tiposDocumento?.find((o) => o.valor === texto(v, "idTipoDocumento"))?.etiqueta
  const documento = errorDocumento(texto(v, "documento"), tipo)
  if (documento) errores.documento = documento
  return errores
}

const avisoGrupos = (n: number) => (n > 0 ? `Tiene ${plural(n, "grupo activo", "grupos activos")}; revisa esos grupos antes de continuar.` : undefined)

/* ─── Definiciones ─── */

export const sedes: DefinicionRecurso<Sede> = {
  id: "sedes",
  titulo: "Sedes",
  singular: "sede",
  genero: "f",
  grupo: "Catálogos",
  descripcion: "Lugares donde la academia dicta clases. Se usan en estudiantes, instructores, aulas y grupos.",
  ruta: "/sedes",
  idClave: "idSede",
  nombreFila: (s) => s.nombre,
  conEstado: true,
  buscarPlaceholder: "Buscar por nombre o dirección…",
  columnas: [
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "direccion", etiqueta: "Dirección", render: (s) => s.direccion ?? "—" },
    { clave: "gruposActivos", etiqueta: "Grupos activos", alinear: "derecha" },
    { clave: "estudiantesActivos", etiqueta: "Estudiantes activos", alinear: "derecha" },
  ],
  campos: [
    { clave: "nombre", etiqueta: "Nombre", requerido: true, max: 30, placeholder: "Ej. Bello" },
    { clave: "direccion", etiqueta: "Dirección", max: 50, placeholder: "Ej. Cra 45 #12-30" },
  ],
  aFormulario: (s) => ({ nombre: s.nombre, direccion: s.direccion ?? "" }),
  aSolicitud: (v) => ({ nombre: texto(v, "nombre"), direccion: opcional(v, "direccion") }),
  avisoInactivar: (s) => avisoGrupos(s.gruposActivos),
}

export const estilos: DefinicionRecurso<Estilo> = {
  id: "estilos",
  titulo: "Estilos",
  singular: "estilo",
  genero: "m",
  grupo: "Catálogos",
  descripcion: "Estilos de baile que se ofrecen en los grupos.",
  ruta: "/estilos",
  idClave: "idEstilo",
  nombreFila: (e) => e.nombre,
  conEstado: true,
  columnas: [
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "gruposActivos", etiqueta: "Grupos activos", alinear: "derecha" },
  ],
  campos: [{ clave: "nombre", etiqueta: "Nombre", requerido: true, max: 50, placeholder: "Ej. Hip Hop" }],
  aFormulario: (e) => ({ nombre: e.nombre }),
  aSolicitud: (v) => ({ nombre: texto(v, "nombre") }),
  avisoInactivar: (e) => avisoGrupos(e.gruposActivos),
}

export const niveles: DefinicionRecurso<Nivel> = {
  id: "niveles",
  titulo: "Niveles",
  singular: "nivel",
  genero: "m",
  grupo: "Catálogos",
  descripcion: "Secuencia de aprendizaje y rango de edad que acepta cada nivel al matricular.",
  ruta: "/niveles",
  idClave: "idNivel",
  nombreFila: (n) => n.nombre,
  conEstado: true,
  columnas: [
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "orden", etiqueta: "Orden", alinear: "derecha" },
    { clave: "edades", etiqueta: "Edades", render: (n) => (n.edadMin !== null && n.edadMax !== null ? `${n.edadMin} a ${n.edadMax} años` : "—") },
    { clave: "gruposActivos", etiqueta: "Grupos activos", alinear: "derecha" },
  ],
  campos: [
    { clave: "nombre", etiqueta: "Nombre", requerido: true, max: 30, placeholder: "Ej. Básico" },
    { clave: "orden", etiqueta: "Orden", tipo: "numero", requerido: true, min: 1, ancho: "mitad", ayuda: "1 es el nivel más básico. No se puede repetir." },
    { clave: "edadMin", etiqueta: "Edad mínima", tipo: "numero", requerido: true, min: 0, max: 99, ancho: "mitad" },
    { clave: "edadMax", etiqueta: "Edad máxima", tipo: "numero", requerido: true, min: 0, max: 99, ancho: "mitad" },
  ],
  aFormulario: (n) => ({ nombre: n.nombre, orden: String(n.orden), edadMin: String(n.edadMin ?? ""), edadMax: String(n.edadMax ?? "") }),
  aSolicitud: (v) => ({ nombre: texto(v, "nombre"), orden: numero(v, "orden"), edadMin: numero(v, "edadMin"), edadMax: numero(v, "edadMax") }),
  validar: (v): Record<string, string> =>
    numero(v, "edadMax") <= numero(v, "edadMin") ? { edadMax: "La edad máxima debe ser mayor que la mínima." } : {},
  avisoInactivar: (n) => avisoGrupos(n.gruposActivos),
}

// Sesiones del taller en el formulario: "YYYY-MM-DD|HH:MM|HH:MM"
const sesionesDe = (v: Valores) =>
  ((v.sesiones as string[]) ?? []).map((fila) => {
    const [fecha = "", hora_inicio = "", hora_fin = ""] = fila.split("|")
    return { fecha, hora_inicio, hora_fin }
  })
const fechaSesion = (s: SesionTaller) =>
  `${new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${s.fecha}T00:00:00Z`))} ${s.hora_inicio.slice(0, 5)}`

export const talleres: DefinicionRecurso<Taller> = {
  id: "talleres",
  titulo: "Talleres",
  singular: "taller",
  genero: "m",
  grupo: "Catálogos",
  descripcion: "Talleres con costo propio, sede, aula, instructor, cupos y una o varias sesiones. Cada sesión se revisa contra la agenda.",
  ruta: "/talleres",
  idClave: "idTaller",
  nombreFila: (t) => t.descripcion,
  conEstado: true,
  buscarPlaceholder: "Buscar por nombre, sede, instructor, estilo o fecha…",
  filtros: [{ clave: "sede", etiqueta: "Sede", fuente: "sedes" }],
  fuentes: {
    ...fuentesComunes,
    // grupos se declara más abajo: se resuelve al momento de usarla
    aulasSede: (v) => grupos.fuentes!.aulasSede(v),
    instructoresSede: (v) => grupos.fuentes!.instructoresSede(v),
  },
  valoresIniciales: { sesiones: [] },
  columnas: [
    { clave: "descripcion", etiqueta: "Taller", render: (t) => <span>{t.descripcion}<span className="block font-body text-xs font-normal text-text-muted">{t.estilo ?? "Sin estilo"}</span></span> },
    { clave: "sesiones", etiqueta: "Sesiones", render: (t) => (t.sesiones.length ? `${fechaSesion(t.sesiones[0])}${t.sesiones.length > 1 ? ` (+${t.sesiones.length - 1})` : ""}` : "Sin sesiones") },
    { clave: "sede", etiqueta: "Sede y aula", render: (t) => (t.sede ? `${t.sede} · Aula ${t.idAula}` : "Por completar") },
    { clave: "instructor", etiqueta: "Instructor", render: (t) => t.instructor ?? "—" },
    { clave: "cupos", etiqueta: "Inscritos", alinear: "derecha", render: (t) => (t.cupos ? `${t.inscritos} / ${t.cupos}` : String(t.inscritos)) },
    { clave: "valor", etiqueta: "Valor", alinear: "derecha", render: (t) => formatoPesos(t.valor) },
  ],
  detalle: [
    { clave: "sesiones", etiqueta: "Todas las sesiones", render: (t) => t.sesiones.map((s) => `${fechaSesion(s)}–${s.hora_fin.slice(0, 5)}`).join(" · ") || "—" },
  ],
  campos: [
    { clave: "descripcion", etiqueta: "Nombre del taller", requerido: true, min: 3, max: 50, placeholder: "Ej. Taller de maquillaje escénico" },
    { clave: "idEstilo", etiqueta: "Estilo", tipo: "seleccion", fuente: "estilos", requerido: true, ancho: "mitad" },
    { clave: "valor", etiqueta: "Valor (COP)", tipo: "numero", requerido: true, min: 0, ancho: "mitad", ayuda: "Precio del taller completo, sin puntos. 0 = gratis." },
    { clave: "idSede", etiqueta: "Sede", tipo: "seleccion", fuente: "sedes", requerido: true, ancho: "mitad", seccion: "Dónde y con quién" },
    { clave: "idAula", etiqueta: "Aula", tipo: "seleccion", fuente: "aulasSede", dependeDe: "idSede", requerido: true, ancho: "mitad" },
    { clave: "idInstructor", etiqueta: "Instructor", tipo: "seleccion", fuente: "instructoresSede", dependeDe: "idSede", requerido: true, ancho: "mitad" },
    { clave: "cupos", etiqueta: "Cupos", tipo: "numero", requerido: true, min: 1, max: 200, ancho: "mitad", ayuda: "No puede pasar la capacidad del aula." },
    { clave: "sesiones", etiqueta: "Sesiones", tipo: "sesiones", requerido: true, seccion: "Cuándo", ayuda: "Una fila por cada día del taller. Las sesiones ya dictadas no se pueden cambiar." },
  ],
  aFormulario: (t) => ({
    idTaller: String(t.idTaller),
    descripcion: t.descripcion,
    valor: String(Number(t.valor)),
    idSede: t.idSede ? String(t.idSede) : "",
    idAula: t.idAula ? String(t.idAula) : "",
    idInstructor: t.idInstructor ? String(t.idInstructor) : "",
    idEstilo: t.idEstilo ? String(t.idEstilo) : "",
    cupos: t.cupos ? String(t.cupos) : "",
    sesiones: t.sesiones.map((s) => `${s.fecha}|${s.hora_inicio.slice(0, 5)}|${s.hora_fin.slice(0, 5)}`),
    sesionesGuardadas: t.sesiones.map((s) => `${s.fecha}|${s.hora_inicio.slice(0, 5)}|${s.hora_fin.slice(0, 5)}`),
  }),
  aSolicitud: (v) => ({
    descripcion: texto(v, "descripcion"),
    valor: numero(v, "valor"),
    idSede: numero(v, "idSede"),
    idAula: numero(v, "idAula"),
    idInstructor: numero(v, "idInstructor"),
    idEstilo: numero(v, "idEstilo"),
    cupos: numero(v, "cupos"),
    sesiones: sesionesDe(v),
  }),
  // Mismas reglas del backend, mientras se escribe
  validar: (v, opciones) => {
    const errores: Record<string, string> = {}
    const aula = opciones.aulasSede?.find((a) => a.valor === texto(v, "idAula"))
    const capacidad = Number(aula?.extra?.capacidad)
    if (capacidad && numero(v, "cupos") > capacidad) errores.cupos = `El aula tiene ${capacidad} cupos.`
    const hoy = hoyColombia()
    const guardadas = new Set((v.sesionesGuardadas as string[]) ?? [])
    const sesiones = sesionesDe(v)
    for (const [i, s] of sesiones.entries()) {
      const n = i + 1
      if (!s.fecha || !s.hora_inicio || !s.hora_fin) { errores.sesiones = `Completa la fecha y las horas de la sesión ${n}.`; break }
      if (s.hora_fin <= s.hora_inicio) { errores.sesiones = `Sesión ${n}: la hora de fin debe ser posterior a la de inicio.`; break }
      if (s.fecha < hoy && !guardadas.has(`${s.fecha}|${s.hora_inicio}|${s.hora_fin}`)) { errores.sesiones = `Sesión ${n}: no se programan sesiones en fechas pasadas.`; break }
      const cruce = sesiones.findIndex((o, j) => j !== i && o.fecha === s.fecha && o.hora_inicio < s.hora_fin && s.hora_inicio < o.hora_fin)
      if (cruce >= 0) { errores.sesiones = `Las sesiones ${n} y ${cruce + 1} se cruzan.`; break }
    }
    for (const pasada of guardadas) {
      if (pasada.split("|")[0] < hoy && !(v.sesiones as string[] ?? []).includes(pasada)) {
        errores.sesiones = `La sesión del ${pasada.split("|")[0]} ya se dictó: no se puede cambiar ni quitar.`
      }
    }
    return errores
  },
  // Cada sesión futura contra la agenda (aula e instructor), mientras se escribe
  validarRemoto: async (v): Promise<Record<string, string>> => {
    const hoy = hoyColombia()
    for (const s of sesionesDe(v)) {
      if (!s.fecha || s.fecha < hoy || !s.hora_inicio || !s.hora_fin) continue
      const cruce = await cruceEnAgenda(
        { ...v, fechaSesion: s.fecha, inicioSesion: s.hora_inicio, finSesion: s.hora_fin },
        { fecha: "fechaSesion", inicio: "inicioSesion", fin: "finSesion" },
        { tipo: "Taller", id: texto(v, "idTaller") },
      )
      if (cruce.inicioSesion) return { sesiones: `${s.fecha}: ${cruce.inicioSesion}` }
    }
    return {}
  },
}

export const instructores: DefinicionRecurso<Instructor> = {
  id: "instructores",
  titulo: "Instructores",
  singular: "instructor",
  genero: "m",
  grupo: "Gestión humana",
  descripcion: "Registra al instructor y sus sedes. Su cuenta se crea después con «Invitar».",
  ruta: "/instructores",
  idClave: "idInstructor",
  nombreFila: (i) => i.nombre,
  conEstado: true,
  buscarPlaceholder: "Buscar por nombre o documento…",
  filtros: [{ clave: "sede", etiqueta: "Sede", fuente: "sedes" }],
  fuentes: fuentesComunes,
  valoresIniciales: { idTipoDocumento: "1", sedes: [] },
  columnas: [
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "documento", etiqueta: "Documento", render: (i) => i.documento ?? "—" },
    { clave: "sedes", etiqueta: "Sedes", render: (i) => i.sedes.map((s) => s.nombre).join(", ") || "—" },
    { clave: "gruposActivos", etiqueta: "Grupos activos", alinear: "derecha" },
    { clave: "tieneCuenta", etiqueta: "Acceso al portal", render: (i) => (i.tieneCuenta ? "Sí" : "No") },
  ],
  campos: [
    ...camposPersona,
    { clave: "descripcion", etiqueta: "Descripción / especialidad", tipo: "area", max: 100, seccion: "Datos del instructor" },
    { clave: "sedes", etiqueta: "Sedes asignadas", tipo: "multiple", fuente: "sedes", requerido: true },
  ],
  aFormulario: (i) => ({ ...personaAFormulario(i), descripcion: i.descripcion ?? "", sedes: i.sedes.map((s) => String(s.idSede)) }),
  aSolicitud: (v) => ({
    ...personaASolicitud(v),
    descripcion: opcional(v, "descripcion"),
    sedes: (v.sedes as string[]).map(Number),
  }),
  validar: validarNacimiento,
  validarRemoto: documentoRepetido,
  avisoInactivar: (i) => avisoGrupos(i.gruposActivos),
}

export const estudiantes: DefinicionRecurso<Estudiante> = {
  id: "estudiantes",
  titulo: "Estudiantes",
  singular: "estudiante",
  genero: "m",
  grupo: "Matrícula y pagos",
  descripcion: "Los estudiantes se registran con la inscripción presencial. Aquí se editan sus datos, acudientes y sede.",
  ruta: "/estudiantes",
  idClave: "idEstudiante",
  nombreFila: (e) => e.nombre,
  conEstado: true,
  // Tiene su propia ficha de solo lectura (con grupos y acudientes)
  sinVer: true,
  buscarPlaceholder: "Buscar por nombre o documento…",
  filtros: [{ clave: "sede", etiqueta: "Sede", fuente: "sedes" }],
  fuentes: fuentesComunes,
  valoresIniciales: { idTipoDocumento: "2" },
  columnas: [
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "documento", etiqueta: "Documento", render: (e) => e.documento ?? "—" },
    { clave: "tipoDocumento", etiqueta: "Tipo" },
    { clave: "sede", etiqueta: "Sede" },
    { clave: "grupos", etiqueta: "Grupos", render: (e) => e.grupos.map((g) => g.nombre).join(", ") || "Sin matrícula" },
  ],
  detalle: [{ clave: "nivelSugerido", etiqueta: "Nivel sugerido por casting", render: (e) => e.nivelSugerido ?? "Sin casting" }],
  // Teléfono y fecha de nacimiento son obligatorios para el estudiante (el backend también lo exige).
  // Orden: tipo y número de documento, fecha de nacimiento, nombre completo y luego contacto
  campos: [
    ...["idTipoDocumento", "documento", "fecha_nacimiento", "nombre", "telefono", "email"].map((clave, i) => {
      const c = camposPersona.find((campo) => campo.clave === clave)!
      return {
        ...c,
        ...(clave === "telefono" || clave === "fecha_nacimiento" ? { requerido: true } : {}),
        // La sección va en el primer campo
        ...(i === 0 ? { seccion: "Datos personales" } : { seccion: undefined }),
        ...(clave === "nombre" ? { ancho: "mitad" as const } : {}),
      }
    }),
    {
      clave: "idSede", etiqueta: "Sede", tipo: "seleccion", fuente: "sedes", requerido: true,
      seccion: "Datos del estudiante", ancho: "mitad",
      ayuda: "Cambiarla es un traslado: primero inactiva su matrícula activa.",
    },
  ],
  permiteCambiarSede: true,
  aFormulario: (e) => ({ ...personaAFormulario(e), idSede: String(e.idSede) }),
  aSolicitud: (v) => ({ ...personaASolicitud(v), idSede: numero(v, "idSede") }),
  validar: validarNacimiento,
}

export const grupos: DefinicionRecurso<Grupo> = {
  id: "grupos",
  titulo: "Grupos",
  singular: "grupo",
  genero: "m",
  grupo: "Clases",
  descripcion: "Cada grupo une nivel, estilo, instructor, sede y aula. Solo acepta registros activos.",
  ruta: "/grupos",
  idClave: "idGrupo",
  nombreFila: (g) => g.nombre,
  conEstado: true,
  buscarPlaceholder: "Buscar por nombre del grupo…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "nivel", etiqueta: "Nivel", fuente: "niveles" },
    { clave: "estilo", etiqueta: "Estilo", fuente: "estilos" },
    { clave: "instructor", etiqueta: "Instructor", fuente: "instructores" },
  ],
  fuentes: {
    ...fuentesComunes,
    instructores: () => opcionesDe<{ idInstructor: number; nombre: string }>("/instructores/disponibles", "idInstructor", (i) => i.nombre),
    tiposGrupo: () => opcionesDe<{ idTipoGrupo: number; nombre: string }>("/grupos/tipos", "idTipoGrupo", (t) => t.nombre),
    aulasSede: async (v) =>
      (await recursoApi.opciones<{ idAula: number; capacidad: number }>("/grupos/aulas", { sede: texto(v, "idSede") })).map((a) => ({
        valor: String(a.idAula),
        etiqueta: `Aula ${a.idAula} · ${a.capacidad} cupos`,
        extra: { capacidad: a.capacidad },
      })),
    // Solo instructores activos asignados a la sede elegida (regla del backend)
    instructoresSede: async (v) =>
      (await recursoApi.listar<Instructor>("/instructores", { sede: texto(v, "idSede"), estado: 1, tamano: 100 })).datos.map((i) => ({
        valor: String(i.idInstructor),
        etiqueta: i.nombre,
      })),
    convocatoriasConAceptados: async () =>
      (await recursoApi.listar<{ idConvocatoria: number; nombre: string; aceptados: number }>("/convocatorias", { tamano: 100 })).datos
        .filter((c) => c.aceptados > 0)
        .map((c) => ({ valor: String(c.idConvocatoria), etiqueta: `${c.nombre} · ${plural(c.aceptados, "aceptado", "aceptados")}` })),
    aceptadosGrupo: async (v) =>
      (
        await recursoApi.opciones<{ idEstudiante: number; nombre: string; edad: number | null }>("/grupos/candidatos", {
          convocatoria: texto(v, "idConvocatoria"),
          sede: texto(v, "idSede"),
        })
      ).map((e) => ({ valor: String(e.idEstudiante), etiqueta: e.edad !== null ? `${e.nombre} · ${e.edad} años` : e.nombre })),
  },
  columnas: [
    { clave: "nombre", etiqueta: "Grupo" },
    { clave: "nivel", etiqueta: "Nivel / estilo", render: (g) => `${g.nivel} · ${g.estilo}` },
    { clave: "instructor", etiqueta: "Instructor" },
    { clave: "sede", etiqueta: "Sede y aula", render: (g) => `${g.sede} · Aula ${g.idAula}` },
    { clave: "cupos", etiqueta: "Cupos", alinear: "derecha", render: (g) => (g.idGrupoCompetencia ? plural(g.integrantes.length, "integrante", "integrantes") : `${g.matriculados} / ${g.capacidad}`) },
    { clave: "tipoGrupo", etiqueta: "Tipo", render: (g) => (g.convocatoria ? `${g.tipoGrupo} · ${g.convocatoria}` : g.tipoGrupo) },
  ],
  detalle: [
    { clave: "integrantes", etiqueta: "Integrantes", render: (g) => (g.integrantes.length ? g.integrantes.map((e) => e.nombre).join(", ") : "—") },
  ],
  campos: [
    { clave: "nombre", etiqueta: "Nombre del grupo", requerido: true, max: 50, placeholder: "Ej. Hip Hop Básico (Lun-Mié)" },
    { clave: "idNivel", etiqueta: "Nivel", tipo: "seleccion", fuente: "niveles", requerido: true, ancho: "mitad" },
    { clave: "idEstilo", etiqueta: "Estilo", tipo: "seleccion", fuente: "estilos", requerido: true, ancho: "mitad" },
    { clave: "idTipoGrupo", etiqueta: "Tipo de grupo", tipo: "seleccion", fuente: "tiposGrupo", requerido: true, ancho: "mitad" },
    { clave: "idSede", etiqueta: "Sede", tipo: "seleccion", fuente: "sedes", requerido: true, ancho: "mitad", seccion: "Lugar y responsable" },
    { clave: "idAula", etiqueta: "Aula", tipo: "seleccion", fuente: "aulasSede", dependeDe: "idSede", requerido: true, ancho: "mitad" },
    { clave: "idInstructor", etiqueta: "Instructor", tipo: "seleccion", fuente: "instructoresSede", dependeDe: "idSede", requerido: true, ancho: "mitad", ayuda: "Solo aparecen instructores asignados a la sede." },
    { clave: "capacidad", etiqueta: "Capacidad", tipo: "numero", requerido: true, min: 1, max: 200, ancho: "mitad", ayuda: "No puede superar la capacidad del aula." },
  ],
  aFormulario: (g) => ({
    nombre: g.nombre,
    idNivel: String(g.idNivel),
    idEstilo: String(g.idEstilo),
    idTipoGrupo: String(g.idTipoGrupo),
    idSede: String(g.idSede),
    idAula: String(g.idAula),
    idInstructor: String(g.idInstructor),
    capacidad: String(g.capacidad),
  }),
  aSolicitud: (v) => ({
    nombre: texto(v, "nombre"),
    idNivel: numero(v, "idNivel"),
    idEstilo: numero(v, "idEstilo"),
    idTipoGrupo: numero(v, "idTipoGrupo"),
    idSede: numero(v, "idSede"),
    idAula: numero(v, "idAula"),
    idInstructor: numero(v, "idInstructor"),
    capacidad: numero(v, "capacidad"),
  }),
  validar: (v, opciones): Record<string, string> => {
    const errores: Record<string, string> = {}
    const aula = opciones.aulasSede?.find((a) => a.valor === texto(v, "idAula"))
    const maximo = Number(aula?.extra?.capacidad)
    if (maximo && numero(v, "capacidad") > maximo) errores.capacidad = `El aula tiene ${maximo} cupos.`
    return errores
  },
}

/*
 * Grupo de competencia: se crea y edita desde Grupos (ya no es un módulo aparte).
 * Nivel Avanzado por defecto; integrantes = aceptados de la convocatoria en la sede.
 */
export function definicionGrupoCompetencia(idNivelAvanzado: string | undefined): DefinicionRecurso<Grupo> {
  const campos = grupos.campos.filter((c) => c.clave !== "idTipoGrupo")
  return {
    ...grupos,
    id: "grupos-competencia",
    singular: "grupo de competencia",
    ruta: "/grupos/competencia",
    valoresIniciales: { idNivel: idNivelAvanzado ?? "", estudiantes: [] },
    campos: [
      ...campos.map((c) => (c.clave === "idNivel" ? { ...c, ayuda: "Por defecto, Avanzado." } : c)),
      { clave: "idConvocatoria", etiqueta: "Convocatoria", tipo: "seleccion", fuente: "convocatoriasConAceptados", requerido: true, seccion: "Competencia" },
      {
        clave: "estudiantes", etiqueta: "Integrantes", tipo: "multiple", fuente: "aceptadosGrupo", dependeDe: "idConvocatoria,idSede",
        ayuda: "Estudiantes de la sede seleccionados (aceptados) en la convocatoria.",
      },
    ],
    aFormulario: (g) => ({
      ...grupos.aFormulario(g),
      idConvocatoria: String(g.idConvocatoria ?? ""),
      estudiantes: g.integrantes.map((e) => String(e.idEstudiante)),
    }),
    aSolicitud: (v) => ({
      nombre: texto(v, "nombre"),
      idNivel: numero(v, "idNivel"),
      idEstilo: numero(v, "idEstilo"),
      idSede: numero(v, "idSede"),
      idAula: numero(v, "idAula"),
      idInstructor: numero(v, "idInstructor"),
      capacidad: numero(v, "capacidad"),
      idConvocatoria: numero(v, "idConvocatoria"),
      estudiantes: ((v.estudiantes as string[]) ?? []).map(Number),
    }),
    validar: (v, opciones): Record<string, string> => {
      const aula = opciones.aulasSede?.find((a) => a.valor === texto(v, "idAula"))
      const maximo = Number(aula?.extra?.capacidad)
      return maximo && numero(v, "capacidad") > maximo ? { capacidad: `El aula tiene ${maximo} cupos.` } : {}
    },
  }
}

export const aulas: DefinicionRecurso<Aula> = {
  id: "aulas",
  titulo: "Aulas",
  singular: "aula",
  genero: "f",
  grupo: "Clases",
  descripcion: "Salones de cada sede. La capacidad limita los cupos de los grupos que la usan.",
  ruta: "/aulas",
  idClave: "idAula",
  nombreFila: (a) => `Aula ${a.idAula} (${a.sede})`,
  conEstado: true,
  buscarPlaceholder: "Buscar por sede…",
  filtros: [{ clave: "sede", etiqueta: "Sede", fuente: "sedes" }],
  fuentes: fuentesComunes,
  columnas: [
    { clave: "idAula", etiqueta: "Aula", render: (a) => `Aula ${a.idAula}` },
    { clave: "sede", etiqueta: "Sede" },
    { clave: "capacidad", etiqueta: "Capacidad", alinear: "derecha", render: (a) => plural(a.capacidad, "cupo", "cupos") },
    { clave: "gruposActivos", etiqueta: "Grupos activos", alinear: "derecha" },
  ],
  campos: [
    { clave: "idSede", etiqueta: "Sede", tipo: "seleccion", fuente: "sedes", requerido: true, ancho: "mitad" },
    { clave: "capacidad", etiqueta: "Capacidad", tipo: "numero", requerido: true, min: 1, max: 200, ancho: "mitad", ayuda: "Personas que caben en el aula." },
  ],
  aFormulario: (a) => ({ idSede: String(a.idSede), capacidad: String(a.capacidad) }),
  aSolicitud: (v) => ({ idSede: numero(v, "idSede"), capacidad: numero(v, "capacidad") }),
  avisoInactivar: (a) => avisoGrupos(a.gruposActivos),
}

export const metodosPago: DefinicionRecurso<MetodoPago> = {
  id: "metodos-pago",
  titulo: "Métodos de pago",
  singular: "método de pago",
  genero: "m",
  grupo: "Catálogos",
  descripcion: "Formas de pago disponibles al registrar pagos. Solo se pueden eliminar si no tienen pagos.",
  ruta: "/metodos-pago",
  idClave: "idMetodo",
  nombreFila: (m) => m.nombre,
  eliminable: true,
  columnas: [
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "registrosAsociados", etiqueta: "Pagos registrados", alinear: "derecha" },
  ],
  campos: [{ clave: "nombre", etiqueta: "Nombre", requerido: true, max: 30, placeholder: "Ej. Nequi" }],
  aFormulario: (m) => ({ nombre: m.nombre }),
  aSolicitud: (v) => ({ nombre: texto(v, "nombre") }),
  bloqueoEliminar: (m) =>
    m.registrosAsociados > 0 ? `No se puede eliminar: tiene ${plural(m.registrosAsociados, "pago registrado", "pagos registrados")}.` : undefined,
}


/* ─── Matrículas, convocatorias, postulaciones y grupos de competencia ─── */

export interface Matricula extends ConEstado {
  idMatricula: number
  idEstudiante: number
  estudiante: string
  documento: string
  idGrupo: number
  grupo: string
  idSede: number
  sede: string
  nivel: string
  estilo: string
  fecha_matricula: string
  valor_matricula: string | number
  valorPagado: string | number
  saldo: string | number
  mensualidades: number
  idPlan: number | null
  plan: string | null
  cuotas: number | null
  terminosVersion: string | null
  saldoTotal: string | number
}

export interface Convocatoria {
  idConvocatoria: number
  nombre: string
  fecha_inicio: string
  fecha_fin: string | null
  descripcion: string | null
  idTipoConvocatoria: number
  tipoConvocatoria: string
  vigencia: string
  postulados: number
  aceptados: number
  idPeriodo: number | null
  periodo: string | null
  idSede: number | null
  sede: string
  cupos: number | null
  idTipoPublico: number | null
  tipoPublico: string | null
  preinscritos: number
  enEspera: number
}

export interface Postulacion {
  idPostulacion: number
  idConvocatoria: number
  convocatoria: string
  vigencia: string
  idEstudiante: number
  estudiante: string
  documento: string
  sede: string
  idEstado: number
  estado: string
  beneficio: string | null
}

export interface GrupoCompetencia {
  idGrupoCompetencia: number
  idGrupo: number
  grupo: string
  idSede: number
  sede: string
  idConvocatoria: number
  convocatoria: string
  vigencia: string
  integrantes: number
  estudiantes: { idEstudiante: number; nombre: string; documento: string }[]
}

export interface PersonaSeguridad {
  idPersona: number
  nombre: string
  idTipoDocumento: number | null
  documento: string
  telefono: string | null
  email: string | null
  fecha_nacimiento: string | null
  idEstado: number
}

export interface EstadoCatalogo {
  idEstado: number
  nombre: string
  categoria: string
  descripcion: string | null
  orden: number | null
}

// Estados de una postulación (tabla estados, categoría postulacion)
export const POSTULACION = { postulado: 7, aceptado: 8, rechazado: 9 } as const

const fecha = (valor: string | null) =>
  valor ? new Date(`${valor}T00:00:00`).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }) : "—"

const fuentesAcademicas = {
  ...fuentesComunes,
  estudiantesActivos: () =>
    opcionesDe<{ idEstudiante: number; nombre: string; documento: string | null }>(
      "/estudiantes/disponibles", "idEstudiante", (e) => `${e.nombre}${e.documento ? ` · ${e.documento}` : ""}`,
    ),
  gruposActivos: () =>
    opcionesDe<{ idGrupo: number; nombre: string; sede: string }>("/grupos/disponibles", "idGrupo", (g) => `${g.nombre} · ${g.sede}`),
  convocatoriasAbiertas: () =>
    opcionesDe<{ idConvocatoria: number; nombre: string; tipoConvocatoria: string }>(
      "/convocatorias/disponibles", "idConvocatoria", (c) => `${c.nombre} (${c.tipoConvocatoria})`,
    ),
  // Todas las convocatorias, para filtrar listas (incluye cerradas)
  convocatorias: async () =>
    (await recursoApi.listar<Convocatoria>("/convocatorias", { tamano: 100 })).datos.map((c) => ({
      valor: String(c.idConvocatoria),
      etiqueta: c.nombre,
    })),
  tiposConvocatoria: () =>
    opcionesDe<{ idTipoConvocatoria: number; nombre: string }>("/tipos-convocatoria/disponibles", "idTipoConvocatoria", (t) => t.nombre),
  vigencias: async () => [
    { valor: "proxima", etiqueta: "Próximas" },
    { valor: "abierta", etiqueta: "Abiertas" },
    { valor: "cerrada", etiqueta: "Cerradas" },
  ],
  estadosPostulacion: async () => [
    { valor: String(POSTULACION.postulado), etiqueta: "Postulado" },
    { valor: String(POSTULACION.aceptado), etiqueta: "Aceptado" },
    { valor: String(POSTULACION.rechazado), etiqueta: "Rechazado" },
  ],
}

export const matriculas: DefinicionRecurso<Matricula> = {
  id: "matriculas",
  titulo: "Matrículas",
  singular: "matrícula",
  genero: "f",
  grupo: "Matrícula y pagos",
  descripcion: "Une a un estudiante con un grupo de su sede, con su plan de pago y los términos aceptados. Al guardar se generan sus cuentas de cobro.",
  ruta: "/matriculas",
  idClave: "idMatricula",
  nombreFila: (m) => `${m.estudiante} en ${m.grupo}`,
  conEstado: true,
  buscarPlaceholder: "Buscar por estudiante, documento o grupo…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "grupo", etiqueta: "Grupo", fuente: "gruposActivos" },
  ],
  fuentes: {
    ...fuentesAcademicas,
    planesCuotas: async () =>
      (await recursoApi.opciones<{ idPlan: number; nombre: string; valor: string; meses: number; cuotas: number }>("/publico/planes")).map((p) => ({
        valor: String(p.idPlan),
        etiqueta: `${p.nombre} · ${formatoPesos(p.valor)}`,
        extra: { meses: p.meses, cuotas: p.cuotas, valor: Number(p.valor) },
      })),
    cuotasPlan: async (v) => {
      const plan = (await recursoApi.opciones<{ idPlan: number; meses: number; cuotas: number; valor: string }>("/publico/planes")).find((p) => String(p.idPlan) === texto(v, "idPlan"))
      if (!plan) return []
      return Array.from({ length: plan.cuotas }, (_, i) => i + 1)
        .filter((n) => plan.meses % n === 0)
        .map((n) => ({
          valor: String(n),
          etiqueta: n === 1 ? `1 pago de ${formatoPesos(plan.valor)}` : `${n} cuotas de ${formatoPesos(Number(plan.valor) / n)} (cada ${plan.meses / n} meses)`,
        }))
    },
  },
  valoresIniciales: { fecha_matricula: new Date().toISOString().slice(0, 10), cuotas: "1" },
  columnas: [
    { clave: "estudiante", etiqueta: "Estudiante", render: (m) => `${m.estudiante} · ${m.documento}` },
    { clave: "grupo", etiqueta: "Grupo", render: (m) => `${m.grupo} (${m.nivel} · ${m.estilo})` },
    { clave: "sede", etiqueta: "Sede" },
    { clave: "plan", etiqueta: "Plan", render: (m) => (m.plan ? `${m.plan}${m.cuotas && m.cuotas > 1 ? ` · ${m.cuotas} cuotas` : ""}` : "—") },
    { clave: "fecha_matricula", etiqueta: "Fecha", render: (m) => fecha(m.fecha_matricula) },
    { clave: "saldoTotal", etiqueta: "Saldo total", alinear: "derecha", render: (m) => formatoPesos(m.saldoTotal) },
  ],
  detalle: [
    { clave: "valor_matricula", etiqueta: "Valor de la matrícula", render: (m) => formatoPesos(m.valor_matricula) },
    { clave: "saldo", etiqueta: "Saldo de la matrícula", render: (m) => formatoPesos(m.saldo) },
    { clave: "terminosVersion", etiqueta: "Términos aceptados", render: (m) => (m.terminosVersion ? `Versión ${m.terminosVersion}` : "Pendiente") },
  ],
  campos: [
    { clave: "idEstudiante", etiqueta: "Estudiante", tipo: "seleccion", fuente: "estudiantesActivos", requerido: true, ayuda: "Solo estudiantes activos." },
    { clave: "idGrupo", etiqueta: "Grupo", tipo: "seleccion", fuente: "gruposActivos", requerido: true, ayuda: "Debe ser de la misma sede del estudiante y tener cupo." },
    { clave: "fecha_matricula", etiqueta: "Fecha de matrícula", tipo: "fecha", requerido: true, ancho: "mitad" },
    { clave: "valor_matricula", etiqueta: "Valor de la matrícula (COP)", tipo: "numero", min: 0, max: 99999999, ancho: "mitad", ayuda: "Vacío = precio único de la academia." },
    { clave: "idPlan", etiqueta: "Plan", tipo: "seleccion", fuente: "planesCuotas", requerido: true, soloCrear: true, ancho: "mitad", seccion: "Plan de pago" },
    { clave: "cuotas", etiqueta: "Forma de pago", tipo: "seleccion", fuente: "cuotasPlan", dependeDe: "idPlan", requerido: true, soloCrear: true, ancho: "mitad" },
    {
      clave: "aceptaTerminos", etiqueta: "Términos y condiciones", tipo: "casilla", requerido: true, soloCrear: true,
      textoCasilla: "El estudiante (o su acudiente) leyó y aceptó en la sede los términos y condiciones vigentes, el plan y las fechas de pago.",
    },
  ],
  aFormulario: (m) => ({
    idEstudiante: String(m.idEstudiante),
    idGrupo: String(m.idGrupo),
    fecha_matricula: m.fecha_matricula,
    valor_matricula: String(Number(m.valor_matricula)),
  }),
  aSolicitud: (v, modo) => ({
    idEstudiante: numero(v, "idEstudiante"),
    idGrupo: numero(v, "idGrupo"),
    fecha_matricula: texto(v, "fecha_matricula"),
    valor_matricula: texto(v, "valor_matricula") ? numero(v, "valor_matricula") : undefined,
    ...(modo === "crear"
      ? { idPlan: numero(v, "idPlan"), cuotas: numero(v, "cuotas") || 1, aceptaTerminos: texto(v, "aceptaTerminos") === "si", terminosVersion: TERMINOS_VERSION }
      : {}),
  }),
  validar: (v): Record<string, string> =>
    texto(v, "fecha_matricula") && new Date(texto(v, "fecha_matricula")) > new Date(Date.now() + 366 * 864e5)
      ? { fecha_matricula: "La fecha no puede ser de más de un año en el futuro." }
      : {},
  avisoInactivar: (m) => (m.mensualidades > 0 ? `Tiene ${plural(m.mensualidades, "cuenta de cobro", "cuentas de cobro")}.` : undefined),
}

export const convocatorias: DefinicionRecurso<Convocatoria> = {
  id: "convocatorias",
  titulo: "Convocatorias",
  singular: "convocatoria",
  genero: "f",
  grupo: "Comunicación",
  descripcion: "Las de matrícula pertenecen a un periodo y reciben pre-matrículas del sitio; las demás son becas, audiciones o competencias. Con cupos, se reciben hasta el doble y luego hay lista de espera.",
  ruta: "/convocatorias",
  idClave: "idConvocatoria",
  nombreFila: (c) => c.nombre,
  eliminable: true,
  buscarPlaceholder: "Buscar por nombre…",
  filtros: [
    { clave: "periodo", etiqueta: "Periodo", fuente: "periodosOpciones" },
    { clave: "tipo", etiqueta: "Tipo", fuente: "tiposConvocatoria" },
    { clave: "vigencia", etiqueta: "Vigencia", fuente: "vigencias" },
  ],
  fuentes: {
    ...fuentesAcademicas,
    periodosOpciones: () => opcionesDe<{ idPeriodo: number; nombre: string }>("/periodos-matricula/disponibles", "idPeriodo", (p) => p.nombre),
    sedesConTodas: async () => [{ valor: "", etiqueta: "Todas las sedes" }, ...(await fuentesComunes.sedes())],
    tiposPublico: async () =>
      (await recursoApi.opciones<{ idTipoPublico: number; nombre: string; edadMin: number; edadMax: number }>("/publico/tipos-publico")).map((t) => ({
        valor: String(t.idTipoPublico),
        etiqueta: `${t.nombre} (${t.edadMin}${t.edadMax >= 99 ? "+" : ` a ${t.edadMax}`} años)`,
      })),
  },
  columnas: [
    { clave: "nombre", etiqueta: "Convocatoria" },
    { clave: "periodo", etiqueta: "Periodo / tipo", render: (c) => (c.periodo ? `${c.periodo}` : c.tipoConvocatoria) },
    { clave: "sede", etiqueta: "Sede" },
    { clave: "tipoPublico", etiqueta: "Público", render: (c) => c.tipoPublico ?? "Todas las edades" },
    {
      clave: "cupos", etiqueta: "Cupos", alinear: "derecha",
      render: (c) => (c.cupos ? `${c.preinscritos} / ${c.cupos * 2}${c.enEspera ? ` · ${c.enEspera} en espera` : ""}` : c.idPeriodo ? `${c.preinscritos} · sin límite` : "—"),
    },
    { clave: "vigencia", etiqueta: "Vigencia" },
  ],
  detalle: [
    { clave: "fechas", etiqueta: "Fechas", render: (c) => `${fecha(c.fecha_inicio)} – ${c.fecha_fin ? fecha(c.fecha_fin) : "sin cierre"}` },
    { clave: "postulados", etiqueta: "Postulados / aceptados", render: (c) => `${c.postulados} / ${c.aceptados}` },
    { clave: "descripcion", etiqueta: "Descripción", render: (c) => c.descripcion ?? "—" },
  ],
  campos: [
    { clave: "nombre", etiqueta: "Nombre", requerido: true, min: 3, max: 50, placeholder: "Ej. Hip Hop Kids 2027-1" },
    { clave: "idTipoConvocatoria", etiqueta: "Tipo", tipo: "seleccion", fuente: "tiposConvocatoria", requerido: true, ancho: "mitad" },
    { clave: "idPeriodo", etiqueta: "Periodo de matrícula", tipo: "seleccion", fuente: "periodosOpciones", ancho: "mitad", ayuda: "Vacío = no recibe pre-matrículas (competencia, beca)." },
    { clave: "fecha_inicio", etiqueta: "Fecha de inicio", tipo: "fecha", requerido: true, ancho: "mitad" },
    { clave: "fecha_fin", etiqueta: "Fecha de cierre", tipo: "fecha", ancho: "mitad", ayuda: "Vacía = hasta que cierre el periodo." },
    { clave: "idSede", etiqueta: "Se ofrece en", tipo: "seleccion", fuente: "sedesConTodas", ancho: "mitad", seccion: "Para quién es" },
    { clave: "idTipoPublico", etiqueta: "Público", tipo: "seleccion", fuente: "tiposPublico", ancho: "mitad", ayuda: "Vacío = todas las edades." },
    { clave: "cupos", etiqueta: "Cupos", tipo: "numero", min: 1, max: 1000, ancho: "mitad", ayuda: "Vacío = sin límite. Se reciben hasta el doble de pre-matrículas." },
    { clave: "descripcion", etiqueta: "Descripción", tipo: "area", max: 300 },
  ],
  aFormulario: (c) => ({
    nombre: c.nombre,
    idTipoConvocatoria: String(c.idTipoConvocatoria),
    idPeriodo: c.idPeriodo ? String(c.idPeriodo) : "",
    fecha_inicio: c.fecha_inicio,
    fecha_fin: c.fecha_fin ?? "",
    idSede: c.idSede ? String(c.idSede) : "",
    idTipoPublico: c.idTipoPublico ? String(c.idTipoPublico) : "",
    cupos: c.cupos ? String(c.cupos) : "",
    descripcion: c.descripcion ?? "",
  }),
  aSolicitud: (v) => ({
    nombre: texto(v, "nombre"),
    idTipoConvocatoria: numero(v, "idTipoConvocatoria"),
    idPeriodo: texto(v, "idPeriodo") ? numero(v, "idPeriodo") : null,
    fecha_inicio: texto(v, "fecha_inicio"),
    fecha_fin: opcional(v, "fecha_fin") ?? null,
    idSede: texto(v, "idSede") ? numero(v, "idSede") : null,
    idTipoPublico: texto(v, "idTipoPublico") ? numero(v, "idTipoPublico") : null,
    cupos: texto(v, "cupos") ? numero(v, "cupos") : null,
    descripcion: opcional(v, "descripcion") ?? null,
  }),
  validar: (v): Record<string, string> =>
    texto(v, "fecha_fin") && texto(v, "fecha_fin") < texto(v, "fecha_inicio")
      ? { fecha_fin: "El cierre no puede ser antes del inicio." }
      : {},
  bloqueoEliminar: (c) =>
    c.preinscritos > 0
      ? `Tiene ${plural(c.preinscritos, "pre-matrícula", "pre-matrículas")}: no se puede eliminar.`
      : c.postulados > 0 ? `Tiene ${plural(c.postulados, "postulado", "postulados")}: no se puede eliminar.` : undefined,
}

export const postulaciones: DefinicionRecurso<Postulacion> = {
  id: "postulaciones",
  titulo: "Postulaciones",
  singular: "postulación",
  genero: "f",
  grupo: "Comunicación",
  descripcion: "Estudiantes postulados a una convocatoria abierta. Se aceptan o rechazan en un clic, el estado se cambia con «Estado» y todo se puede editar.",
  ruta: "/postulaciones",
  idClave: "idPostulacion",
  nombreFila: (p) => `${p.estudiante} en ${p.convocatoria}`,
  eliminable: true,
  buscarPlaceholder: "Buscar por estudiante o documento…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "convocatoria", etiqueta: "Convocatoria", fuente: "convocatorias" },
    { clave: "estado", etiqueta: "Estado", fuente: "estadosPostulacion" },
  ],
  fuentes: {
    ...fuentesAcademicas,
    // Al editar se ve también la convocatoria actual aunque ya esté cerrada
    convocatoriasPostulacion: async () =>
      (await recursoApi.listar<Convocatoria>("/convocatorias", { tamano: 100 })).datos.map((c) => ({ valor: String(c.idConvocatoria), etiqueta: `${c.nombre} (${c.vigencia.toLowerCase()})` })),
  },
  columnas: [
    { clave: "estudiante", etiqueta: "Estudiante", render: (p) => `${p.estudiante} · ${p.documento}` },
    { clave: "convocatoria", etiqueta: "Convocatoria", render: (p) => `${p.convocatoria} (${p.vigencia.toLowerCase()})` },
    { clave: "sede", etiqueta: "Sede" },
    { clave: "estado", etiqueta: "Estado" },
    { clave: "beneficio", etiqueta: "Beneficio", render: (p) => p.beneficio ?? "—" },
  ],
  campos: [
    { clave: "idConvocatoria", etiqueta: "Convocatoria", tipo: "seleccion", fuente: "convocatoriasAbiertas", requerido: true, soloCrear: true, ayuda: "Solo convocatorias abiertas hoy." },
    { clave: "idConvocatoria", etiqueta: "Convocatoria", tipo: "seleccion", fuente: "convocatoriasPostulacion", requerido: true, soloEditar: true, ayuda: "Solo se puede pasar a una convocatoria abierta." },
    { clave: "idEstudiante", etiqueta: "Estudiante", tipo: "seleccion", fuente: "estudiantesActivos", requerido: true },
    { clave: "beneficio", etiqueta: "Beneficio", max: 50, placeholder: "Ej. Beca del 50 %", ancho: "mitad" },
    { clave: "idEstado", etiqueta: "Estado", tipo: "seleccion", fuente: "estadosPostulacion", requerido: true, soloEditar: true, ancho: "mitad" },
  ],
  aFormulario: (p) => ({
    idConvocatoria: String(p.idConvocatoria),
    idEstudiante: String(p.idEstudiante),
    beneficio: p.beneficio ?? "",
    idEstado: String(p.idEstado),
  }),
  aSolicitud: (v, modo) =>
    modo === "crear"
      ? { idConvocatoria: numero(v, "idConvocatoria"), idEstudiante: numero(v, "idEstudiante"), beneficio: opcional(v, "beneficio") }
      : {
          idConvocatoria: numero(v, "idConvocatoria"),
          idEstudiante: numero(v, "idEstudiante"),
          beneficio: opcional(v, "beneficio") ?? null,
          idEstado: numero(v, "idEstado"),
        },
  bloqueoEliminar: (p) =>
    p.idEstado !== POSTULACION.postulado ? "Solo se puede retirar una postulación que todavía no se ha decidido." : undefined,
}

export const personas: DefinicionRecurso<PersonaSeguridad> = {
  id: "personas",
  titulo: "Datos personales",
  singular: "registro",
  genero: "m",
  grupo: "Seguridad",
  descripcion: "Corrige nombre, documento y contacto. Los registros nacen en la inscripción o en Gestión humana.",
  ruta: "/personas",
  idClave: "idPersona",
  nombreFila: (p) => p.nombre,
  buscarPlaceholder: "Buscar por nombre o documento…",
  fuentes: fuentesComunes,
  textoVacio: "Las personas aparecen al inscribir estudiantes o registrar instructores.",
  columnas: [
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "documento", etiqueta: "Documento" },
    { clave: "telefono", etiqueta: "Teléfono", render: (p) => p.telefono ?? "—" },
    { clave: "email", etiqueta: "Correo", render: (p) => p.email ?? "—" },
    { clave: "fecha_nacimiento", etiqueta: "Nacimiento", render: (p) => fecha(p.fecha_nacimiento) },
  ],
  campos: [...camposPersona],
  aFormulario: (p) => ({
    nombre: p.nombre,
    idTipoDocumento: String(p.idTipoDocumento ?? 1),
    documento: p.documento,
    telefono: p.telefono ?? "",
    email: p.email ?? "",
    fecha_nacimiento: p.fecha_nacimiento ?? "",
    // Se conserva el estado al guardar (no se edita desde aquí)
    idEstado: String(p.idEstado),
  }),
  aSolicitud: (v) => ({ ...personaASolicitud(v), idEstado: numero(v, "idEstado") || 1 }),
  validar: validarNacimiento,
}

export const estados: DefinicionRecurso<EstadoCatalogo> = {
  id: "estados",
  titulo: "Estados",
  singular: "estado",
  genero: "m",
  grupo: "Seguridad",
  descripcion: "Catálogo de estados que usa el sistema (activo, mensualidades, postulaciones, noticias). Es de solo lectura: las reglas del backend dependen de estos valores.",
  ruta: "/estados",
  idClave: "idEstado",
  nombreFila: (e) => e.nombre,
  sinBusqueda: true,
  columnas: [
    { clave: "nombre", etiqueta: "Estado" },
    { clave: "categoria", etiqueta: "Categoría" },
    { clave: "descripcion", etiqueta: "Descripción", render: (e) => e.descripcion ?? "—" },
  ],
  campos: [],
  aFormulario: () => ({}),
  aSolicitud: () => ({}),
}


/* ─── Usuarios (cuentas de acceso) ─── */

export interface UsuarioCuenta {
  documento: string
  nombre: string | null
  email: string | null
  idTipoDocumento: number | null
  tipoDocumento: string | null
  idEstado: number
  estado: string
  idSede: number | null
  sede: string | null
  roles: number[]
}

export interface RolApi { idRol: number; nombre: string; idEstado: number }

let cacheRoles: Promise<RolApi[]> | null = null
export const rolesApi = (refrescar = false) => {
  if (!cacheRoles || refrescar) {
    cacheRoles = recursoApi.listar<RolApi>("/roles", { tamano: 100 }).then((r) => r.datos).catch((e) => {
      cacheRoles = null
      throw e
    })
  }
  return cacheRoles
}

const etiquetasRoles = (ids: number[], roles: RolApi[]) =>
  ids.map((id) => roles.find((r) => r.idRol === id)?.nombre ?? `#${id}`).join(", ") || "Sin roles"

// Roles que un administrador de sede puede asignar (el backend aplica la misma regla)
const ROLES_DE_SEDE = ["instructor", "estudiante", "acudiente"]

/*
 * Cuentas de acceso. «Ver» es de solo lectura; el estado (activa / inactiva) y los roles
 * se cambian en «Editar». Las cuentas de instructores no se crean aquí: se crean con la
 * invitación de Gestión humana > Instructores.
 */
export function definicionUsuarios(roles: RolApi[], sedeFija: number | null): DefinicionRecurso<UsuarioCuenta> {
  const asignable = (r: RolApi) => r.idEstado === 1 && (!sedeFija || ROLES_DE_SEDE.includes(r.nombre.trim().toLowerCase()))
  const sinInstructor = (r: RolApi) => asignable(r) && !["instructor", "administrador"].includes(r.nombre.trim().toLowerCase())
  return {
    id: "usuarios",
    titulo: "Usuarios",
    singular: "usuario",
    genero: "m",
    grupo: "Seguridad",
    descripcion: "Cuentas de acceso. El usuario inicia sesión con su número de documento.",
    ruta: "/usuarios",
    idClave: "documento",
    nombreFila: (u) => u.nombre ?? u.documento,
    buscarPlaceholder: "Buscar por nombre, documento, correo, tipo, rol, estado o sede…",
    filtros: [
      { clave: "estado", etiqueta: "Estado", fuente: "estadosCuenta" },
      { clave: "rol", etiqueta: "Rol", fuente: "roles" },
    ],
    fuentes: {
      estadosCuenta: async () => [
        { valor: "1", etiqueta: "Activo" },
        { valor: "2", etiqueta: "Inactivo" },
      ],
      roles: async () => roles.map((r) => ({ valor: String(r.idRol), etiqueta: r.nombre })),
      rolesAsignables: async () => roles.filter(asignable).map((r) => ({ valor: String(r.idRol), etiqueta: r.nombre })),
      rolesNuevaCuenta: async () => roles.filter(sinInstructor).map((r) => ({ valor: String(r.idRol), etiqueta: r.nombre })),
      candidatos: async () =>
        (await recursoApi.opciones<{ nombre: string; documento: string; tipoDocumento: string | null }>("/usuarios/candidatos")).map(
          (p) => ({ valor: p.documento, etiqueta: `${p.nombre} · ${p.tipoDocumento ?? "Documento"} ${p.documento}` }),
        ),
    },
    textoVacio: "Las cuentas se crean al inscribir estudiantes o al invitar instructores.",
    columnas: [
      { clave: "nombre", etiqueta: "Persona", render: (u) => u.nombre ?? "—" },
      { clave: "documento", etiqueta: "Documento", render: (u) => `${u.tipoDocumento ?? ""} ${u.documento}`.trim() },
      { clave: "email", etiqueta: "Correo", render: (u) => u.email ?? "—" },
      { clave: "roles", etiqueta: "Roles", render: (u) => etiquetasRoles(u.roles, roles) },
      ...(sedeFija ? [] : [{ clave: "sede", etiqueta: "Sede", render: (u: UsuarioCuenta) => u.sede ?? "Todas" }]),
      { clave: "estado", etiqueta: "Estado", render: (u) => <StatusBadge status={u.estado} /> },
    ],
    campos: [
      { clave: "documento", etiqueta: "Persona", tipo: "seleccion", fuente: "candidatos", requerido: true, soloCrear: true, ayuda: "Personas activas sin cuenta. Los instructores reciben su cuenta con «Invitar» en Gestión humana." },
      { clave: "nombre", etiqueta: "Persona", soloLectura: true, soloEditar: true, ancho: "mitad" },
      { clave: "tipoDocumento", etiqueta: "Tipo de documento", soloLectura: true, soloEditar: true, ancho: "mitad" },
      { clave: "documentoVista", etiqueta: "Número de documento (usuario)", soloLectura: true, soloEditar: true, ancho: "mitad" },
      { clave: "idEstado", etiqueta: "Estado de la cuenta", tipo: "seleccion", fuente: "estadosCuenta", requerido: true, soloEditar: true, ancho: "mitad", ayuda: "Inactiva: la persona no puede iniciar sesión." },
      { clave: "clave", etiqueta: "Contraseña inicial", tipo: "clave", requerido: true, min: 8, max: 128, soloCrear: true, ancho: "mitad", ayuda: "Mínimo 8 caracteres, con letras y números." },
      { clave: "rolesNuevos", etiqueta: "Roles", tipo: "multiple", fuente: "rolesNuevaCuenta", requerido: true, soloCrear: true },
      { clave: "roles", etiqueta: "Roles", tipo: "multiple", fuente: "rolesAsignables", requerido: true, soloEditar: true },
    ],
    valoresIniciales: { rolesNuevos: [] },
    aFormulario: (u) => ({
      nombre: u.nombre ?? "",
      tipoDocumento: u.tipoDocumento ?? "Sin tipo registrado",
      documentoVista: u.documento,
      idEstado: String(u.idEstado),
      roles: u.roles.map(String),
    }),
    aSolicitud: (v, modo) =>
      modo === "crear"
        ? { documento: texto(v, "documento"), clave: String(v.clave ?? ""), idEstado: 1, roles: (v.rolesNuevos as string[]).map(Number) }
        : { idEstado: numero(v, "idEstado"), roles: (v.roles as string[]).map(Number) },
    validar: (v): Record<string, string> => {
      const clave = String(v.clave ?? "")
      return clave && (!/[A-Za-z]/.test(clave) || !/\d/.test(clave)) ? { clave: "Usa al menos una letra y un número." } : {}
    },
  }
}

/* ─── Sitio público: planes, periodos, pre-matrículas y solicitudes de espacio ─── */

export interface Plan extends ConEstado { idPlan: number; nombre: string; meses: number; valor: string; cuotas: number; descripcion: string | null }

export const planes: DefinicionRecurso<Plan> = {
  id: "planes",
  titulo: "Planes",
  singular: "plan",
  genero: "m",
  grupo: "Catálogos",
  descripcion: "Planes de pago del sitio y de la matrícula. El valor es el total; las cuotas reparten los meses por igual.",
  ruta: "/planes",
  idClave: "idPlan",
  nombreFila: (p) => p.nombre,
  conEstado: true,
  sinBusqueda: true,
  columnas: [
    { clave: "nombre", etiqueta: "Plan" },
    { clave: "meses", etiqueta: "Duración", render: (p) => plural(p.meses, "mes", "meses") },
    { clave: "valor", etiqueta: "Valor total", alinear: "derecha", render: (p) => formatoPesos(p.valor) },
    { clave: "cuotas", etiqueta: "Cuotas", alinear: "derecha", render: (p) => (p.cuotas > 1 ? `Hasta ${p.cuotas} (cada ${p.meses / p.cuotas} meses)` : "Un pago") },
    { clave: "mensual", etiqueta: "Equivale por mes", alinear: "derecha", render: (p) => formatoPesos(Number(p.valor) / p.meses) },
  ],
  detalle: [{ clave: "descripcion", etiqueta: "Descripción", render: (p) => p.descripcion ?? "—" }],
  campos: [
    { clave: "nombre", etiqueta: "Nombre", requerido: true, min: 2, max: 30, ancho: "mitad", placeholder: "Ej. Trimestral" },
    { clave: "meses", etiqueta: "Duración (meses)", tipo: "numero", requerido: true, min: 1, max: 60, ancho: "mitad" },
    { clave: "valor", etiqueta: "Valor total (COP)", tipo: "numero", requerido: true, min: 0, max: 99999999, ancho: "mitad" },
    { clave: "cuotas", etiqueta: "Máximo de cuotas", tipo: "numero", requerido: true, min: 1, max: 12, ancho: "mitad", ayuda: "Deben repartir los meses por igual (semestral: 1, 2, 3 o 6)." },
    { clave: "descripcion", etiqueta: "Descripción corta", max: 150 },
  ],
  valoresIniciales: { cuotas: "1" },
  aFormulario: (p) => ({ nombre: p.nombre, meses: String(p.meses), valor: String(Number(p.valor)), cuotas: String(p.cuotas), descripcion: p.descripcion ?? "" }),
  aSolicitud: (v) => ({ nombre: texto(v, "nombre"), meses: numero(v, "meses"), valor: numero(v, "valor"), cuotas: numero(v, "cuotas"), descripcion: opcional(v, "descripcion") ?? null }),
  validar: (v): Record<string, string> =>
    numero(v, "meses") && numero(v, "cuotas") && numero(v, "meses") % numero(v, "cuotas") !== 0
      ? { cuotas: `Las cuotas deben repartir los ${numero(v, "meses")} meses por igual.` }
      : {},
}

export interface Periodo extends ConEstado {
  idPeriodo: number
  nombre: string
  fecha_inicio: string
  fecha_fin: string
  fotoUrl: string | null
  vigencia: string
  inscripcionAbierta: boolean
  sedes: string[]
  convocatorias: number
  preinscripciones: number
}

// "2026-12-01T21:12:44" → "2026-12-01T21:12" (lo que pide <input type="datetime-local">)
const aFechaHora = (valor: string) => valor.slice(0, 16)
export const fechaHoraLarga = (valor: string | null) =>
  valor ? new Date(valor).toLocaleString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—"

export const periodos: DefinicionRecurso<Periodo> = {
  id: "periodos",
  titulo: "Periodos de matrícula",
  singular: "periodo",
  genero: "m",
  grupo: "Matrícula y pagos",
  descripcion: "Ventana de matrícula con fecha y hora de apertura y cierre. Sus convocatorias definen las sedes y los cupos; la foto se muestra en el sitio.",
  ruta: "/periodos-matricula",
  idClave: "idPeriodo",
  nombreFila: (p) => p.nombre,
  conEstado: true,
  buscarPlaceholder: "Buscar por nombre…",
  columnas: [
    {
      clave: "nombre", etiqueta: "Periodo",
      render: (p) => (
        <span className="flex items-center gap-3">
          {p.fotoUrl ? <img src={p.fotoUrl} alt="" className="h-9 w-12 shrink-0 rounded-lg object-cover" /> : <span className="h-9 w-12 shrink-0 rounded-lg bg-surface-alt" aria-hidden="true" />}
          {p.nombre}
        </span>
      ),
    },
    { clave: "fecha_inicio", etiqueta: "Abre", render: (p) => fechaHoraLarga(p.fecha_inicio) },
    { clave: "fecha_fin", etiqueta: "Cierra", render: (p) => fechaHoraLarga(p.fecha_fin) },
    { clave: "sedes", etiqueta: "Sedes", render: (p) => (p.sedes.length ? p.sedes.join(", ") : "Sin convocatorias") },
    { clave: "inscripcionAbierta", etiqueta: "Inscripción", render: (p) => <StatusBadge status={p.inscripcionAbierta ? "Abierta" : p.vigencia === "Próximo" ? "Próxima" : "Cerrada"} /> },
    { clave: "preinscripciones", etiqueta: "Pre-matrículas", alinear: "derecha" },
  ],
  detalle: [{ clave: "convocatorias", etiqueta: "Convocatorias", render: (p) => String(p.convocatorias) }],
  campos: [
    { clave: "nombre", etiqueta: "Nombre", requerido: true, min: 3, max: 50, placeholder: "Ej. Matrícula 2027-1" },
    { clave: "fecha_inicio", etiqueta: "Abre (fecha y hora)", tipo: "fechaHora", requerido: true, ancho: "mitad" },
    { clave: "fecha_fin", etiqueta: "Cierra (fecha y hora)", tipo: "fechaHora", requerido: true, ancho: "mitad" },
    { clave: "foto_url", etiqueta: "Foto para el sitio", tipo: "imagen", ayuda: "Se guarda en Vercel Blob y se muestra en la sección de matrículas del sitio." },
  ],
  aFormulario: (p) => ({ nombre: p.nombre, fecha_inicio: aFechaHora(p.fecha_inicio), fecha_fin: aFechaHora(p.fecha_fin), foto_url: p.fotoUrl ?? "" }),
  aSolicitud: (v) => ({
    nombre: texto(v, "nombre"),
    fecha_inicio: texto(v, "fecha_inicio"),
    fecha_fin: texto(v, "fecha_fin"),
    foto_url: opcional(v, "foto_url") ?? null,
  }),
  validar: (v): Record<string, string> =>
    texto(v, "fecha_inicio") && texto(v, "fecha_fin") && texto(v, "fecha_fin") <= texto(v, "fecha_inicio")
      ? { fecha_fin: "El cierre debe ser posterior a la apertura." }
      : {},
}

export interface Preinscripcion {
  idPreinscripcion: number
  idConvocatoria: number
  convocatoria: string
  periodo: string | null
  nombre: string
  idTipoDocumento: number
  tipoDocumento: string
  documento: string
  fecha_nacimiento: string
  edad: number
  telefono: string
  email: string
  idSede: number
  sede: string
  estilo: string | null
  idPlan: number | null
  plan: string | null
  experiencia: string | null
  nombreAcudiente: string | null
  idTipoDocAcudiente: number | null
  tipoDocAcudiente: string | null
  documentoAcudiente: string | null
  telefonoAcudiente: string | null
  emailAcudiente: string | null
  autorizaDatos: boolean
  fechaConfirmacion: string | null
  creado: string
  fechaEstado: string
  idEstudiante: number | null
  idEstado: number
  estado: string
  // Nivel que asignó el último casting (sugerencia al inscribir)
  idNivelSugerido: number | null
  nivelSugerido: string | null
}

const estadosDe = (ruta: string) => async () =>
  (await recursoApi.opciones<{ idEstado: number; nombre: string }>(ruta)).map((e) => ({ valor: String(e.idEstado), etiqueta: e.nombre }))
const fechaHora = (valor: string | null) =>
  valor ? new Date(valor).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"

export const preinscripciones: DefinicionRecurso<Preinscripcion> = {
  id: "preinscripciones",
  titulo: "Pre-matrículas",
  singular: "pre-matrícula",
  genero: "f",
  grupo: "Matrícula y pagos",
  descripcion: "Solicitudes del sitio a cada convocatoria. «Inscribir» abre la inscripción presencial con los datos llenos; cada cambio de estado avisa por correo.",
  ruta: "/preinscripciones",
  idClave: "idPreinscripcion",
  nombreFila: (p) => p.nombre,
  buscarPlaceholder: "Buscar por nombre, documento, correo o teléfono…",
  filtros: [
    { clave: "convocatoria", etiqueta: "Convocatoria", fuente: "convocatoriasMatricula" },
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "publico", etiqueta: "Edad", fuente: "rangosEdad" },
    { clave: "estado", etiqueta: "Estado", fuente: "estadosPreinscripcion" },
  ],
  fuentes: {
    ...fuentesComunes,
    estadosPreinscripcion: estadosDe("/preinscripciones/estados"),
    convocatoriasMatricula: async () =>
      (await recursoApi.listar<Convocatoria>("/convocatorias", { tamano: 100 })).datos
        .filter((c) => c.idPeriodo)
        .map((c) => ({ valor: String(c.idConvocatoria), etiqueta: c.nombre })),
    rangosEdad: async () =>
      (await recursoApi.opciones<{ idTipoPublico: number; nombre: string; edadMin: number; edadMax: number }>("/publico/tipos-publico")).map((t) => ({
        valor: String(t.idTipoPublico),
        etiqueta: `${t.nombre} (${t.edadMin}${t.edadMax >= 99 ? "+" : `–${t.edadMax}`})`,
      })),
  },
  textoVacio: "Aparecen cuando alguien se preinscribe en el sitio a una convocatoria abierta.",
  columnas: [
    { clave: "nombre", etiqueta: "Aspirante", render: (p) => <span>{p.nombre}<span className="block font-body text-xs font-normal text-text-muted">{p.tipoDocumento} {p.documento}</span></span> },
    { clave: "edad", etiqueta: "Edad", alinear: "derecha", render: (p) => `${p.edad} años` },
    { clave: "convocatoria", etiqueta: "Convocatoria", render: (p) => <span>{p.convocatoria}<span className="block font-body text-xs text-text-muted">{p.sede}</span></span> },
    { clave: "creado", etiqueta: "Inscrita", render: (p) => fechaHora(p.creado) },
    { clave: "fechaEstado", etiqueta: "Cambio de estado", render: (p) => fechaHora(p.fechaEstado) },
    { clave: "nivelSugerido", etiqueta: "Nivel (casting)", render: (p) => p.nivelSugerido ?? "Sin casting" },
    { clave: "estado", etiqueta: "Estado", render: (p) => <StatusBadge status={p.estado} /> },
  ],
  detalle: [
    { clave: "periodo", etiqueta: "Periodo", render: (p) => p.periodo ?? "—" },
    { clave: "fecha_nacimiento", etiqueta: "Nacimiento", render: (p) => fecha(p.fecha_nacimiento) },
    { clave: "email", etiqueta: "Correo" },
    { clave: "telefono", etiqueta: "Teléfono" },
    { clave: "estilo", etiqueta: "Estilo de interés", render: (p) => p.estilo ?? "—" },
    { clave: "plan", etiqueta: "Plan de interés", render: (p) => p.plan ?? "—" },
    { clave: "experiencia", etiqueta: "Experiencia", render: (p) => p.experiencia ?? "Sin experiencia registrada" },
    // Desde el plan de mejora el acudiente se registra en la sede; las pre-matrículas viejas pueden traerlo
    {
      clave: "nombreAcudiente", etiqueta: "Acudiente",
      render: (p) => (p.nombreAcudiente ? `${p.nombreAcudiente} · ${p.tipoDocAcudiente ?? ""} ${p.documentoAcudiente ?? ""} · ${p.telefonoAcudiente ?? ""} · ${p.emailAcudiente ?? ""}` : p.edad < 18 ? "Se registra en la sede al inscribir" : "No aplica (mayor de edad)"),
    },
    { clave: "autorizaDatos", etiqueta: "Autorización de datos del menor", render: (p) => (p.edad < 18 ? (p.autorizaDatos ? "Sí, la dio su acudiente" : "No") : "No aplica") },
    { clave: "fechaConfirmacion", etiqueta: "Correo confirmado", render: (p) => fechaHora(p.fechaConfirmacion) },
  ],
  campos: [],
  aFormulario: () => ({}),
  aSolicitud: () => ({}),
}

/* ─── Cuentas de cobro (mensualidades) y pagos ─── */

export interface Cobro {
  idMensualidad: number
  numero: string
  idMatricula: number
  idEstudiante: number
  estudiante: string
  documento: string
  grupo: string
  fecha_pago: string
  valor_pagar: string
  fecha_limite: string
  valorPagado: string
  saldo: string
  idEstado: number
  estado: string
  fechaEstado: string | null
}

export const mensualidades: DefinicionRecurso<Cobro> = {
  id: "mensualidades",
  titulo: "Mensualidades",
  singular: "cuenta de cobro",
  genero: "f",
  grupo: "Matrícula y pagos",
  descripcion: "Cada matrícula genera sus cuentas de cobro según el plan. Quedan Pagadas solas cuando los pagos cubren el valor; el estado también se puede cambiar a mano.",
  ruta: "/mensualidades",
  idClave: "idMensualidad",
  nombreFila: (c) => `${c.numero} · ${c.estudiante}`,
  sinEditar: true,
  etiquetaCrear: "Nueva cuenta de cobro",
  buscarPlaceholder: "Buscar por número de cobro, estudiante o documento…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "estado", etiqueta: "Estado", fuente: "estadosCobro" },
  ],
  fuentes: {
    ...fuentesComunes,
    estadosCobro: async () => [
      { valor: "3", etiqueta: "Pendiente" }, { valor: "4", etiqueta: "Pagada" }, { valor: "5", etiqueta: "Vencida" }, { valor: "6", etiqueta: "Mora" },
    ],
    matriculasActivas: () =>
      opcionesDe<{ idMatricula: number; estudiante: string; grupo: string }>("/matriculas/disponibles", "idMatricula", (m) => `${m.estudiante} · ${m.grupo}`),
  },
  columnas: [
    { clave: "numero", etiqueta: "Cuenta de cobro", render: (c) => <span className="whitespace-nowrap font-condensed text-base tracking-wider">{c.numero}</span> },
    { clave: "estudiante", etiqueta: "Estudiante", render: (c) => <span>{c.estudiante}<span className="block font-body text-xs text-text-muted">{c.grupo}</span></span> },
    { clave: "fecha_limite", etiqueta: "Vence", render: (c) => <span className="whitespace-nowrap">{fecha(c.fecha_limite)}</span> },
    { clave: "valor_pagar", etiqueta: "Valor", alinear: "derecha", render: (c) => formatoPesos(c.valor_pagar) },
    { clave: "saldo", etiqueta: "Saldo", alinear: "derecha", render: (c) => formatoPesos(c.saldo) },
    { clave: "estado", etiqueta: "Estado", render: (c) => <span className="flex flex-col items-start gap-1"><StatusBadge status={c.estado} /><span className="font-body text-[11px] text-text-muted">{c.fechaEstado ? fechaHora(c.fechaEstado) : ""}</span></span> },
  ],
  detalle: [
    { clave: "fecha_pago", etiqueta: "Fecha de cobro", render: (c) => fecha(c.fecha_pago) },
    { clave: "valorPagado", etiqueta: "Pagado", render: (c) => formatoPesos(c.valorPagado) },
    { clave: "documento", etiqueta: "Documento" },
  ],
  campos: [
    { clave: "idMatricula", etiqueta: "Matrícula", tipo: "seleccion", fuente: "matriculasActivas", requerido: true, ayuda: "Úsalo para las matrículas sin plan y para cobros extra; los del plan se crean solos al matricular." },
    { clave: "fecha_pago", etiqueta: "Fecha de cobro", tipo: "fecha", requerido: true, ancho: "mitad" },
    { clave: "fecha_limite", etiqueta: "Fecha límite", tipo: "fecha", requerido: true, ancho: "mitad" },
    { clave: "valor_pagar", etiqueta: "Valor (COP)", tipo: "numero", requerido: true, min: 1, max: 99999999, ancho: "mitad" },
  ],
  aFormulario: () => ({}),
  aSolicitud: (v) => ({
    idMatricula: numero(v, "idMatricula"),
    fecha_pago: texto(v, "fecha_pago"),
    fecha_limite: texto(v, "fecha_limite"),
    valor_pagar: numero(v, "valor_pagar"),
  }),
  validar: (v): Record<string, string> =>
    texto(v, "fecha_limite") && texto(v, "fecha_limite") < texto(v, "fecha_pago") ? { fecha_limite: "No puede ser antes de la fecha de cobro." } : {},
}

export interface Pago {
  idPago: number
  tipo: "mensualidad" | "matricula" | "taller"
  concepto: string
  monto: string
  fecha_pago: string
  idPagador: number
  pagador: string
  metodo: string
  idEstudiante: number | null
  estudiante: string | null
}

// Lo que se paga: "me-ID-ESTUDIANTE" (cuenta de cobro) o "ma-ID-ESTUDIANTE" (matrícula)
const partesObligacion = (valor: string) => {
  const [tipo, id, estudiante] = valor.split("-")
  return { tipo, id: Number(id), estudiante }
}

export const pagos: DefinicionRecurso<Pago> = {
  id: "pagos",
  titulo: "Pagos y abonos",
  singular: "pago",
  genero: "m",
  grupo: "Matrícula y pagos",
  descripcion: "Un solo registro para pagos completos y abonos: si el monto es menor que el saldo, queda como abono y el cobro sigue pendiente.",
  ruta: "/pagos",
  idClave: "idPago",
  nombreFila: (p) => `${p.concepto} · ${formatoPesos(p.monto)}`,
  eliminable: true,
  etiquetaCrear: "Registrar pago o abono",
  buscarPlaceholder: "Buscar por estudiante o quien pagó…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "tipo", etiqueta: "Concepto", fuente: "tiposPago" },
  ],
  fuentes: {
    ...fuentesComunes,
    tiposPago: async () => [
      { valor: "mensualidad", etiqueta: "Cuentas de cobro" }, { valor: "matricula", etiqueta: "Matrículas" }, { valor: "taller", etiqueta: "Talleres" },
    ],
    metodos: () => opcionesDe<{ idMetodo: number; nombre: string }>("/metodos-pago/disponibles", "idMetodo", (m) => m.nombre),
    obligaciones: async () => {
      const [cobros, matriculasPendientes] = await Promise.all([
        recursoApi.opciones<{ idMensualidad: number; numero: string; idEstudiante: number; estudiante: string; saldo: string }>("/mensualidades/disponibles"),
        recursoApi.opciones<{ idMatricula: number; idEstudiante: number; estudiante: string; grupo: string; saldo: string }>("/matriculas/disponibles"),
      ])
      return [
        ...cobros.map((c) => ({ valor: `me-${c.idMensualidad}-${c.idEstudiante}`, etiqueta: `${c.numero} · ${c.estudiante} · saldo ${formatoPesos(c.saldo)}`, extra: { saldo: Number(c.saldo) } })),
        ...matriculasPendientes.filter((m) => Number(m.saldo) > 0).map((m) => ({
          valor: `ma-${m.idMatricula}-${m.idEstudiante}`, etiqueta: `Matrícula · ${m.estudiante} (${m.grupo}) · saldo ${formatoPesos(m.saldo)}`, extra: { saldo: Number(m.saldo) },
        })),
      ]
    },
    pagadores: async (v) =>
      (await recursoApi.opciones<{ idPersona: number; nombre: string; parentesco: string }>("/pagos/pagadores", { estudiante: partesObligacion(texto(v, "obligacion")).estudiante }))
        .map((p) => ({ valor: String(p.idPersona), etiqueta: `${p.nombre} · ${p.parentesco}` })),
  },
  valoresIniciales: { fecha_pago: new Date().toISOString().slice(0, 10) },
  columnas: [
    { clave: "fecha_pago", etiqueta: "Fecha", render: (p) => fecha(p.fecha_pago) },
    { clave: "estudiante", etiqueta: "Estudiante", render: (p) => p.estudiante ?? "—" },
    { clave: "concepto", etiqueta: "Concepto" },
    { clave: "pagador", etiqueta: "Pagó", render: (p) => <span>{p.pagador}<span className="block font-body text-xs text-text-muted">{p.metodo}</span></span> },
    { clave: "monto", etiqueta: "Monto", alinear: "derecha", render: (p) => formatoPesos(p.monto) },
  ],
  campos: [
    { clave: "obligacion", etiqueta: "Qué se paga", tipo: "seleccion", fuente: "obligaciones", requerido: true, soloCrear: true, ayuda: "Cuentas de cobro y matrículas con saldo pendiente." },
    { clave: "idPagador", etiqueta: "Quién paga", tipo: "seleccion", fuente: "pagadores", dependeDe: "obligacion", soloCrear: true, ancho: "mitad", ayuda: "Vacío = el propio estudiante (si es mayor de edad)." },
    { clave: "monto", etiqueta: "Monto (COP)", tipo: "numero", min: 1, max: 99999999, soloCrear: true, ancho: "mitad", ayuda: "Vacío = todo el saldo. Menos que el saldo = abono." },
    { clave: "idMetodo", etiqueta: "Método de pago", tipo: "seleccion", fuente: "metodos", requerido: true, ancho: "mitad" },
    { clave: "fecha_pago", etiqueta: "Fecha del pago", tipo: "fecha", requerido: true, ancho: "mitad" },
  ],
  aFormulario: (p) => ({ fecha_pago: p.fecha_pago, idMetodo: "" }),
  aSolicitud: (v, modo) => {
    if (modo === "editar") return { fecha_pago: texto(v, "fecha_pago"), idMetodo: numero(v, "idMetodo") }
    const { tipo, id } = partesObligacion(texto(v, "obligacion"))
    return {
      ...(tipo === "me" ? { idMensualidad: id } : { idMatricula: id }),
      idPagador: texto(v, "idPagador") ? numero(v, "idPagador") : undefined,
      monto: texto(v, "monto") ? numero(v, "monto") : undefined,
      idMetodo: numero(v, "idMetodo"),
      fecha_pago: texto(v, "fecha_pago"),
    }
  },
  validar: (v, opciones): Record<string, string> => {
    const saldo = Number(opciones.obligaciones?.find((o) => o.valor === texto(v, "obligacion"))?.extra?.saldo)
    if (texto(v, "fecha_pago") > new Date().toISOString().slice(0, 10)) return { fecha_pago: "La fecha no puede ser futura." }
    return saldo && numero(v, "monto") > saldo ? { monto: `El saldo es ${formatoPesos(saldo)}.` } : {}
  },
  bloqueoEliminar: (p) => (p.tipo === "taller" ? "Este pago es de un taller: anúlalo desde Inscripciones." : undefined),
}

export interface SolicitudEspacio {
  idSolicitud: number
  nombre: string
  email: string
  telefono: string
  idAula: number
  idSede: number
  sede: string
  capacidad: number
  fecha: string
  horaInicio: string
  horaFin: string
  personas: number
  mensaje: string | null
  creado: string
  idEstado: number
  estado: string
}

export const solicitudesEspacio: DefinicionRecurso<SolicitudEspacio> = {
  id: "solicitudes-espacio",
  titulo: "Solicitudes de espacio",
  singular: "solicitud",
  genero: "f",
  grupo: "Clases",
  descripcion: "Alquiler de aulas pedido desde el sitio. Al aprobar se revisa de nuevo que la franja siga libre.",
  ruta: "/solicitudes-espacio",
  idClave: "idSolicitud",
  nombreFila: (s) => `${s.nombre} · ${fecha(s.fecha)}`,
  buscarPlaceholder: "Buscar por nombre, correo o teléfono…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "estado", etiqueta: "Estado", fuente: "estadosSolicitud" },
  ],
  fuentes: { ...fuentesComunes, estadosSolicitud: estadosDe("/solicitudes-espacio/estados") },
  textoVacio: "Aparecen cuando alguien pide un espacio desde el sitio público.",
  columnas: [
    { clave: "nombre", etiqueta: "Solicitante" },
    { clave: "fecha", etiqueta: "Fecha", render: (s) => fecha(s.fecha) },
    { clave: "horario", etiqueta: "Horario", render: (s) => `${s.horaInicio} – ${s.horaFin}` },
    { clave: "aula", etiqueta: "Aula", render: (s) => `Aula ${s.idAula} · ${s.sede}` },
    { clave: "personas", etiqueta: "Personas", alinear: "derecha" },
    { clave: "estado", etiqueta: "Estado", render: (s) => <StatusBadge status={s.estado} /> },
  ],
  detalle: [
    { clave: "email", etiqueta: "Correo" },
    { clave: "telefono", etiqueta: "Teléfono" },
    { clave: "mensaje", etiqueta: "Mensaje", render: (s) => s.mensaje ?? "—" },
    { clave: "creado", etiqueta: "Recibida", render: (s) => fechaHora(s.creado) },
  ],
  campos: [],
  aFormulario: () => ({}),
  aSolicitud: () => ({}),
}

/* ─── Castings (examen de nivelación) ─── */

export interface Casting {
  idCasting: number
  tipo: "Individual" | "Grupal"
  fecha: string
  hora_inicio: string
  hora_fin: string
  idSede: number
  sede: string
  idAula: number
  idInstructor: number
  instructor: string
  idEstilo: number
  estilo: string
  cupos: number
  observacion: string | null
  idEstado: number
  estado: string
  citados: number
  evaluados: number
}

export interface ParticipanteCasting {
  idParticipante: number
  idCasting: number
  idPreinscripcion: number | null
  idEstudiante: number | null
  nombre: string
  documento: string
  origen: string
  edad: number | null
  calificacion: string | null
  idNivelAsignado: number | null
  nivelAsignado: string | null
  observacion: string | null
  idEstado: number
  estado: string
}

const hora = (valor: string) => valor.slice(0, 5)
export const fechaCorta = (valor: string) =>
  new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${valor}T00:00:00Z`))
// Fecha de hoy en Colombia (YYYY-MM-DD), igual que el backend
export const hoyColombia = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10)

// Cruce de horario mientras se escribe (aula o instructor ocupados ese día)
export const cruceEnAgenda = async (
  v: Valores,
  campos: { fecha: string; inicio: string; fin: string },
  excluir?: { tipo: "Casting" | "Taller"; id: string },
): Promise<Record<string, string>> => {
  const fecha = texto(v, campos.fecha), inicio = texto(v, campos.inicio), fin = texto(v, campos.fin)
  if (!fecha || !inicio || !fin || fin <= inicio || (!texto(v, "idAula") && !texto(v, "idInstructor"))) return {}
  const r = await clienteHttp.get<{ cruce: string | null }>(
    `/agenda/cruces?fecha=${fecha}&inicio=${inicio}&fin=${fin}` +
      (texto(v, "idAula") ? `&aula=${texto(v, "idAula")}` : "") +
      (texto(v, "idInstructor") ? `&instructor=${texto(v, "idInstructor")}` : "") +
      (excluir?.id ? `&excluir_tipo=${excluir.tipo}&excluir_id=${excluir.id}` : ""),
  )
  return r.cruce ? { [campos.inicio]: r.cruce } : {}
}

export const castings: DefinicionRecurso<Casting> = {
  id: "castings",
  titulo: "Castings",
  singular: "casting",
  genero: "m",
  grupo: "Clases",
  descripcion: "Examen de nivelación. Se programa con sede, aula e instructor; el instructor registra la calificación y el nivel desde su portal.",
  ruta: "/castings",
  idClave: "idCasting",
  nombreFila: (c) => `Casting ${c.tipo.toLowerCase()} · ${fechaCorta(c.fecha)} ${hora(c.hora_inicio)}`,
  buscarPlaceholder: "Buscar por fecha, sede, instructor, estilo o persona citada…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "estado", etiqueta: "Estado", fuente: "estadosCasting" },
    { clave: "instructor", etiqueta: "Instructor", fuente: "instructores" },
  ],
  fuentes: {
    ...fuentesComunes,
    aulasSede: grupos.fuentes!.aulasSede,
    instructoresSede: grupos.fuentes!.instructoresSede,
    instructores: grupos.fuentes!.instructores,
    tiposCasting: async () => [
      { valor: "Grupal", etiqueta: "Grupal" },
      { valor: "Individual", etiqueta: "Individual (1 cupo)" },
    ],
    estadosCasting: async () =>
      (await recursoApi.opciones<{ idEstado: number; nombre: string; categoria: string }>("/castings/estados"))
        .filter((e) => e.categoria === "casting")
        .map((e) => ({ valor: String(e.idEstado), etiqueta: e.nombre })),
  },
  columnas: [
    { clave: "fecha", etiqueta: "Fecha y hora", render: (c) => `${fechaCorta(c.fecha)} · ${hora(c.hora_inicio)}–${hora(c.hora_fin)}` },
    { clave: "tipo", etiqueta: "Tipo" },
    { clave: "sede", etiqueta: "Sede y aula", render: (c) => `${c.sede} · Aula ${c.idAula}` },
    { clave: "instructor", etiqueta: "Instructor" },
    { clave: "estilo", etiqueta: "Estilo" },
    { clave: "citados", etiqueta: "Citados", alinear: "derecha", render: (c) => `${c.citados} / ${c.cupos}` },
    { clave: "estado", etiqueta: "Estado", render: (c) => <StatusBadge status={c.estado} /> },
  ],
  detalle: [
    { clave: "evaluados", etiqueta: "Evaluados", render: (c) => `${c.evaluados} de ${c.citados}` },
    { clave: "observacion", etiqueta: "Observación", render: (c) => c.observacion || "—" },
  ],
  valoresIniciales: { tipo: "Grupal", cupos: "10", fecha: hoyColombia() },
  campos: [
    { clave: "tipo", etiqueta: "Tipo", tipo: "seleccion", fuente: "tiposCasting", requerido: true, ancho: "mitad", ayuda: "Individual: una sola persona." },
    { clave: "idEstilo", etiqueta: "Estilo", tipo: "seleccion", fuente: "estilos", requerido: true, ancho: "mitad" },
    { clave: "fecha", etiqueta: "Fecha", tipo: "fecha", requerido: true, ancho: "mitad", seccion: "Cuándo" },
    { clave: "hora_inicio", etiqueta: "Hora de inicio", tipo: "hora", requerido: true, ancho: "mitad" },
    { clave: "hora_fin", etiqueta: "Hora de fin", tipo: "hora", requerido: true, ancho: "mitad" },
    { clave: "cupos", etiqueta: "Cupos", tipo: "numero", requerido: true, min: 1, max: 60, ancho: "mitad" },
    { clave: "idSede", etiqueta: "Sede", tipo: "seleccion", fuente: "sedes", requerido: true, ancho: "mitad", seccion: "Dónde y con quién" },
    { clave: "idAula", etiqueta: "Aula", tipo: "seleccion", fuente: "aulasSede", dependeDe: "idSede", requerido: true, ancho: "mitad" },
    { clave: "idInstructor", etiqueta: "Instructor que evalúa", tipo: "seleccion", fuente: "instructoresSede", dependeDe: "idSede", requerido: true, ancho: "mitad", ayuda: "Solo aparecen instructores asignados a la sede." },
    { clave: "idEstado", etiqueta: "Estado", tipo: "seleccion", fuente: "estadosCasting", requerido: true, soloEditar: true, seccion: "Estado", ayuda: "Realizado: desde el día del casting y con todos los citados evaluados. Un cancelado se puede volver a programar." },
    { clave: "observacion", etiqueta: "Observación", tipo: "area", max: 300 },
  ],
  aFormulario: (c) => ({
    idCasting: String(c.idCasting),
    tipo: c.tipo,
    fecha: c.fecha,
    hora_inicio: hora(c.hora_inicio),
    hora_fin: hora(c.hora_fin),
    idSede: String(c.idSede),
    idAula: String(c.idAula),
    idInstructor: String(c.idInstructor),
    idEstilo: String(c.idEstilo),
    cupos: String(c.cupos),
    observacion: c.observacion ?? "",
    idEstado: String(c.idEstado),
  }),
  aSolicitud: (v, modo) => ({
    ...(modo === "editar" ? { idEstado: numero(v, "idEstado") } : {}),
    tipo: texto(v, "tipo"),
    fecha: texto(v, "fecha"),
    hora_inicio: texto(v, "hora_inicio"),
    hora_fin: texto(v, "hora_fin"),
    idSede: numero(v, "idSede"),
    idAula: numero(v, "idAula"),
    idInstructor: numero(v, "idInstructor"),
    idEstilo: numero(v, "idEstilo"),
    cupos: numero(v, "cupos"),
    observacion: texto(v, "observacion") || null,
  }),
  validar: (v, opciones) => {
    const errores: Record<string, string> = {}
    if (texto(v, "tipo") === "Individual" && texto(v, "cupos") && numero(v, "cupos") !== 1) errores.cupos = "Un casting individual tiene un solo cupo."
    if (texto(v, "hora_inicio") && texto(v, "hora_fin") && texto(v, "hora_fin") <= texto(v, "hora_inicio")) errores.hora_fin = "Debe ser posterior a la hora de inicio."
    if (!texto(v, "idCasting") && texto(v, "fecha") && texto(v, "fecha") < hoyColombia()) errores.fecha = "La fecha no puede ser anterior a hoy."
    const aula = opciones.aulasSede?.find((a) => a.valor === texto(v, "idAula"))
    const capacidad = Number(aula?.extra?.capacidad)
    if (capacidad && numero(v, "cupos") > capacidad) errores.cupos = `El aula tiene ${capacidad} cupos.`
    return errores
  },
  validarRemoto: (v) => cruceEnAgenda(v, { fecha: "fecha", inicio: "hora_inicio", fin: "hora_fin" }, { tipo: "Casting", id: texto(v, "idCasting") }),
}

// Estados del casting (se buscan por nombre)
export const ESTADO_CASTING = { programado: "Programado", realizado: "Realizado", cancelado: "Cancelado" } as const

/* ─── Agenda de programas de formación: bloques semanales de cada grupo (tabla horario) ─── */

export interface Horario {
  idEstado?: number
  estado?: string
  idHorario: number
  idGrupo: number
  grupo: string
  idSede: number
  sede: string
  idAula: number
  idInstructor: number
  instructor: string
  dia_semana: string
  hora_inicio: string
  hora_fin: string
}

// Así se guardan en la base (sin tilde); la pantalla los muestra con tilde
const DIAS_HORARIO = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado", "Domingo"]
const DIA_VISIBLE: Record<string, string> = { Miercoles: "Miércoles", Sabado: "Sábado" }
export const diaVisible = (dia: string) => DIA_VISIBLE[dia] ?? dia

export const horarios: DefinicionRecurso<Horario> = {
  id: "horarios",
  titulo: "Bloques semanales",
  singular: "bloque",
  genero: "m",
  grupo: "Agenda de programas de formación",
  descripcion: "Cada bloque se repite todas las semanas mientras el grupo esté activo. No se cruza con otro grupo del aula o del instructor, ni con castings o talleres.",
  ruta: "/horarios",
  idClave: "idHorario",
  nombreFila: (h) => `${h.grupo} · ${diaVisible(h.dia_semana)} ${hora(h.hora_inicio)}`,
  eliminable: true,
  buscarPlaceholder: "Buscar por grupo, día, instructor o sede…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "instructor", etiqueta: "Instructor", fuente: "instructores" },
  ],
  fuentes: {
    ...fuentesComunes,
    instructores: grupos.fuentes!.instructores,
    gruposActivos: () =>
      opcionesDe<{ idGrupo: number; nombre: string; sede: string }>("/grupos/disponibles", "idGrupo", (g) => `${g.nombre} · ${g.sede}`),
    dias: async () => DIAS_HORARIO.map((d) => ({ valor: d, etiqueta: diaVisible(d) })),
  },
  columnas: [
    { clave: "grupo", etiqueta: "Grupo" },
    { clave: "dia_semana", etiqueta: "Día", render: (h) => diaVisible(h.dia_semana) },
    { clave: "hora_inicio", etiqueta: "Horario", render: (h) => `${hora(h.hora_inicio)}–${hora(h.hora_fin)}` },
    { clave: "sede", etiqueta: "Sede y aula", render: (h) => `${h.sede} · Aula ${h.idAula}` },
    { clave: "instructor", etiqueta: "Instructor" },
  ],
  campos: [
    { clave: "idGrupo", etiqueta: "Grupo", tipo: "seleccion", fuente: "gruposActivos", requerido: true },
    { clave: "dia_semana", etiqueta: "Día", tipo: "seleccion", fuente: "dias", requerido: true, ancho: "mitad" },
    { clave: "hora_inicio", etiqueta: "Hora de inicio", tipo: "hora", requerido: true, ancho: "mitad" },
    { clave: "hora_fin", etiqueta: "Hora de fin", tipo: "hora", requerido: true, ancho: "mitad" },
  ],
  aFormulario: (h) => ({ idGrupo: String(h.idGrupo), dia_semana: h.dia_semana, hora_inicio: hora(h.hora_inicio), hora_fin: hora(h.hora_fin) }),
  aSolicitud: (v) => ({ idGrupo: numero(v, "idGrupo"), dia_semana: texto(v, "dia_semana"), hora_inicio: texto(v, "hora_inicio"), hora_fin: texto(v, "hora_fin") }),
  validar: (v): Record<string, string> =>
    texto(v, "hora_inicio") && texto(v, "hora_fin") && texto(v, "hora_fin") <= texto(v, "hora_inicio")
      ? { hora_fin: "Debe ser posterior a la hora de inicio." }
      : {},
}

// ─── Inscripciones a talleres (cada inscripción genera su pago) ───
export interface InscripcionTaller {
  idInscripcion: number
  idEstudiante: number
  estudiante: string
  documento: string
  idTaller: number
  taller: string
  fecha_inscripcion: string
  idPago: number
  monto: string
  idMetodo: number
  metodo: string
  idPagador: number
  pagador: string
}

export const inscripcionesTaller: DefinicionRecurso<InscripcionTaller> = {
  id: "inscripciones-taller",
  titulo: "Inscripciones a talleres",
  singular: "inscripción",
  genero: "f",
  grupo: "Matrícula y pagos",
  descripcion: "Inscribe estudiantes a un taller y registra su pago. No se aceptan inscripciones con el taller lleno o ya terminado.",
  ruta: "/inscripciones-taller",
  idClave: "idInscripcion",
  nombreFila: (i) => `${i.estudiante} · ${i.taller}`,
  eliminable: true,
  buscarPlaceholder: "Buscar por estudiante, documento o taller…",
  filtros: [
    { clave: "sede", etiqueta: "Sede", fuente: "sedes" },
    { clave: "taller", etiqueta: "Taller", fuente: "talleres" },
  ],
  fuentes: {
    ...fuentesAcademicas,
    talleres: () =>
      opcionesDe<{ idTaller: number; descripcion: string; valor: string }>(
        "/talleres/disponibles", "idTaller", (t) => `${t.descripcion} · ${formatoPesos(t.valor)}`,
      ),
    metodos: () => opcionesDe<{ idMetodo: number; nombre: string }>("/metodos-pago/disponibles", "idMetodo", (m) => m.nombre),
    pagadores: async (v) =>
      (await recursoApi.opciones<{ idPersona: number; nombre: string; parentesco: string }>("/inscripciones-taller/pagadores", { estudiante: texto(v, "idEstudiante") }))
        .map((p) => ({ valor: String(p.idPersona), etiqueta: `${p.nombre} · ${p.parentesco}` })),
  },
  valoresIniciales: { fecha_inscripcion: new Date().toISOString().slice(0, 10) },
  columnas: [
    { clave: "estudiante", etiqueta: "Estudiante", render: (i) => <span>{i.estudiante}<span className="block font-body text-xs font-normal text-text-muted">{i.documento}</span></span> },
    { clave: "taller", etiqueta: "Taller" },
    { clave: "fecha_inscripcion", etiqueta: "Fecha", render: (i) => fecha(i.fecha_inscripcion) },
    { clave: "pagador", etiqueta: "Pagó", render: (i) => <span>{i.pagador}<span className="block font-body text-xs text-text-muted">{i.metodo}</span></span> },
    { clave: "monto", etiqueta: "Monto", alinear: "derecha", render: (i) => formatoPesos(i.monto) },
  ],
  campos: [
    { clave: "idTaller", etiqueta: "Taller", tipo: "seleccion", fuente: "talleres", requerido: true, soloCrear: true, ayuda: "El valor del taller se cobra completo al inscribir." },
    { clave: "idEstudiante", etiqueta: "Estudiante", tipo: "seleccion", fuente: "estudiantesActivos", requerido: true, soloCrear: true },
    { clave: "idPagador", etiqueta: "Quién paga", tipo: "seleccion", fuente: "pagadores", dependeDe: "idEstudiante", soloCrear: true, ancho: "mitad", ayuda: "Vacío = el propio estudiante (si es mayor de edad)." },
    { clave: "idMetodo", etiqueta: "Método de pago", tipo: "seleccion", fuente: "metodos", requerido: true, ancho: "mitad" },
    { clave: "fecha_inscripcion", etiqueta: "Fecha de inscripción", tipo: "fecha", requerido: true, ancho: "mitad" },
  ],
  aFormulario: (i) => ({ fecha_inscripcion: i.fecha_inscripcion, idMetodo: String(i.idMetodo) }),
  aSolicitud: (v, modo) =>
    modo === "editar"
      ? { fecha_inscripcion: texto(v, "fecha_inscripcion"), idMetodo: numero(v, "idMetodo") }
      : {
          idTaller: numero(v, "idTaller"),
          idEstudiante: numero(v, "idEstudiante"),
          idPagador: opcional(v, "idPagador") ? numero(v, "idPagador") : null,
          idMetodo: numero(v, "idMetodo"),
          fecha_inscripcion: texto(v, "fecha_inscripcion"),
        },
  validar: (v): Record<string, string> => (texto(v, "fecha_inscripcion") > hoyColombia() ? { fecha_inscripcion: "La fecha no puede ser futura." } : {}),
}
