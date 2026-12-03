import { clienteHttp } from "@/nucleo/http/clienteHttp"

// Rutas sin sesión del sitio público (backend/app/presentacion/rutas/publico.py)

export interface PlanPublico { idPlan: number; nombre: string; meses: number; valor: string; descripcion: string | null }
export interface SedePublica { idSede: number; nombre: string; direccion: string | null; horaApertura: string | null; horaCierre: string | null }
export interface FranjaOcupada { horaInicio: string; horaFin: string; motivo: string }
export interface AulaDisponible { idAula: number; nombre: string; capacidad: number; ocupado: FranjaOcupada[] }
export interface Disponibilidad {
  idSede: number
  sede: string
  fecha: string
  dia: string
  abierta: boolean
  horaApertura: string | null
  horaCierre: string | null
  aulas: AulaDisponible[]
}
/** Clase del día para el tablero de horarios (sin datos de personas) */
export interface ClasePublica {
  idSede: number
  sede: string
  aula: string
  estilo: string
  nivel: string
  edadMin: number | null
  edadMax: number | null
  horaInicio: string
  horaFin: string
  cuposLibres: number | null
}
export interface ConvocatoriaPublica {
  idConvocatoria: number
  nombre: string
  descripcion: string | null
  idSede: number | null
  sede: string
  idTipoPublico: number | null
  tipoPublico: string | null
  edadMin: number | null
  edadMax: number | null
  cupos: number | null
  // Preinscripciones que se reciben antes de la lista de espera (el doble de los cupos)
  limitePreinscripcion: number | null
  disponibles: number | null
  listaEspera: boolean
}
export interface PeriodoPublico {
  idPeriodo: number
  nombre: string
  fecha_inicio: string
  fecha_fin: string
  fotoUrl: string | null
  inscripcionAbierta: boolean
  sedes: string[]
  convocatorias: ConvocatoriaPublica[]
}
export interface EstadoPreinscripcion {
  abierta: boolean
  periodos: PeriodoPublico[]
  terminosVersion: string
}
export interface PreinscripcionCreada {
  idPreinscripcion: number
  estado: string
  correoEnviado: boolean
  email: string
  convocatoria: string
  listaEspera: boolean
  posicionEspera: number | null
}

export const sitioPublico = {
  planes: () => clienteHttp.get<PlanPublico[]>("/publico/planes"),
  sedes: () => clienteHttp.get<SedePublica[]>("/publico/sedes"),
  estilos: () => clienteHttp.get<{ idEstilo: number; nombre: string }[]>("/publico/estilos"),
  tiposDocumento: () => clienteHttp.get<{ id: number; nombre: string }[]>("/publico/tipos-documento"),
  clases: (fecha: string) => clienteHttp.get<ClasePublica[]>(`/publico/clases?fecha=${fecha}`),
  disponibilidad: (sede: number, fecha: string) =>
    clienteHttp.get<Disponibilidad>(`/publico/disponibilidad?sede=${sede}&fecha=${fecha}`),
  solicitarEspacio: (cuerpo: unknown) =>
    clienteHttp.post<{ idSolicitud: number; estado: string; correoEnviado: boolean }>("/publico/solicitudes-espacio", cuerpo),
  estadoPreinscripcion: () => clienteHttp.get<EstadoPreinscripcion>("/publico/preinscripcion"),
  preinscribir: (cuerpo: unknown) =>
    clienteHttp.post<PreinscripcionCreada>("/publico/preinscripciones", cuerpo),
  confirmarPreinscripcion: (token: string) =>
    clienteHttp.post<{ mensaje: string }>("/publico/preinscripciones/confirmar", { token }),
}

// Minutos desde medianoche ("18:30" -> 1110) y de vuelta
export const aMinutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number)
  return h * 60 + m
}
export const aHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`

// "2027-01-10T18:00:00" → "10 de enero, 6:00 p. m."
export const fechaHoraLegible = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })

export const pesosCop = (valor: number | string) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(valor))
