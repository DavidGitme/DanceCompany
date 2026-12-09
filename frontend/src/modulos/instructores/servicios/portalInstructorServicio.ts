import { clienteHttp } from "@/nucleo/http/clienteHttp"
import { env } from "@/nucleo/config/env"
import {
  estudiantesInstructorMock,
  gruposInstructorMock,
  instructorMock,
  type EstudianteInstructor,
  type GrupoInstructor,
  type PerfilInstructor,
} from "../datos/instructorMock"

export interface DatosPortalInstructor {
  instructor: PerfilInstructor
  grupos: GrupoInstructor[]
  estudiantes: EstudianteInstructor[]
}

// El backend identifica al instructor por el token; no se envía ningún id
export const portalInstructorServicio = {
  async cargar(): Promise<DatosPortalInstructor> {
    if (env.usarMock) {
      return {
        instructor: instructorMock,
        grupos: gruposInstructorMock,
        estudiantes: estudiantesInstructorMock,
      }
    }
    const [instructor, grupos, estudiantes] = await Promise.all([
      clienteHttp.get<PerfilInstructor>("/portal-instructor/perfil"),
      clienteHttp.get<GrupoInstructor[]>("/portal-instructor/grupos"),
      clienteHttp.get<EstudianteInstructor[]>("/portal-instructor/estudiantes"),
    ])
    return { instructor, grupos, estudiantes }
  },

  /** Guarda el correo y el teléfono del instructor que inició sesión (persona.email y persona.telefono). */
  async actualizarContacto(correo: string, telefono: string): Promise<PerfilInstructor> {
    if (env.usarMock) {
      return { ...instructorMock, correo, telefono }
    }
    return clienteHttp.put<PerfilInstructor>("/portal-instructor/perfil", { correo, telefono })
  },

  /** Cambia la contraseña; el backend verifica la actual antes de guardar la nueva. */
  async cambiarClave(actual: string, nueva: string): Promise<void> {
    if (env.usarMock) return
    await clienteHttp.put<void>("/portal-instructor/clave", { actual, nueva })
  },
}

/* ─── Castings y agenda del instructor ─── */

export interface ParticipanteCastingInstructor {
  idParticipante: number
  nombre: string
  documento: string
  origen: string
  edad: number | null
  calificacion: string | null
  idNivelAsignado: number | null
  nivelAsignado: string | null
  observacion: string | null
  estado: string
}

export interface CastingInstructor {
  idCasting: number
  tipo: string
  fecha: string
  hora_inicio: string
  hora_fin: string
  sede: string
  idAula: number
  estilo: string
  cupos: number
  observacion: string | null
  estado: string
  citados: number
  evaluados: number
  participantes: ParticipanteCastingInstructor[]
}

export interface EvaluacionCasting {
  resultado: "Evaluado" | "No asistio"
  calificacion?: number
  idNivelAsignado?: number
  observacion?: string
}

export const castingsInstructorServicio = {
  castings: () => clienteHttp.get<CastingInstructor[]>("/portal-instructor/castings"),
  niveles: () => clienteHttp.get<{ idNivel: number; nombre: string }[]>("/portal-instructor/niveles"),
  evaluar: (idCasting: number, idParticipante: number, datos: EvaluacionCasting) =>
    clienteHttp.put<ParticipanteCastingInstructor>(`/portal-instructor/castings/${idCasting}/participantes/${idParticipante}`, datos),
  agenda: (desde: string) => clienteHttp.get<import("@/compartido/ui/AgendaSemanal").EventoAgenda[]>(`/portal-instructor/agenda?desde=${desde}&dias=7`),
}
