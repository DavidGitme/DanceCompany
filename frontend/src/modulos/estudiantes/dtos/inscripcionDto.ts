// Contrato de POST /inscripciones y de los acudientes del estudiante (docs/api.md)

export interface PersonaNuevaDto {
  nombre: string
  idTipoDocumento: number
  documento: string
  telefono: string
  email?: string
  fecha_nacimiento?: string
}

// Una persona ya registrada (idPersona) o los datos de una nueva
export interface AcudienteSolicitudDto {
  idPersona?: number
  persona?: PersonaNuevaDto
  idParentesco: number
  // El acudiente también paga (por defecto sí)
  paga?: boolean
}

export interface InscripcionSolicitudDto {
  nombre: string
  idTipoDocumento: number
  documento: string
  telefono: string
  email?: string
  fecha_nacimiento: string
  idSede: number
  acudientes: AcudienteSolicitudDto[]
  // Otras personas que pagan por el estudiante (hasta 2)
  responsablesPago?: AcudienteSolicitudDto[]
  idGrupo?: number
  valor_matricula?: number
  idPlan?: number
  cuotas?: number
  aceptaTerminos?: boolean
  terminosVersion?: string
  // Preinscripción del sitio que se convierte en esta inscripción
  idPreinscripcion?: number
  // Cuenta del portal: el usuario es el documento. Con clave la entrega la sede;
  // sin clave le llega al estudiante un enlace por correo para crearla
  crearCuenta?: boolean
  clave?: string
}

export interface AcudienteDto {
  idAcudiente: number
  idPersona: number
  nombre: string
  tipoDocumento: string
  documento: string
  telefono: string | null
  email: string | null
  idParentesco: number
  parentesco: string
  esAcudiente?: boolean
  paga?: boolean
}

// PUT /estudiantes/{id}/acudientes/{idAcudiente}
export interface AcudienteEdicionDto {
  nombre: string
  telefono: string
  email?: string
  idParentesco: number
}

export interface InscripcionRespuestaDto {
  estudiante: { idEstudiante: number; nombre: string }
  acudientes: AcudienteDto[]
  idMatricula: number | null
  cuentaCreada: boolean
  correoEnviado: boolean | null
  aviso: string | null
}

// La API devuelve lo mínimo para reconocer a la persona (sin contacto)
export interface PersonaEncontradaDto {
  idPersona: number
  nombre: string
  tipoDocumento: string
  documento: string
  esAcudiente: boolean
}
