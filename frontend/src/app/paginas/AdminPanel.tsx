import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react"
import Sidebar from "@/app/admin/Sidebar"
import SelectorIdioma from "@/compartido/ui/SelectorIdioma"
import ThemeToggle from "@/compartido/ui/ThemeToggle"
import Dashboard from "@/app/admin/Dashboard"
import AvisoDemo from "@/app/admin/AvisoDemo"
import { buscarModulo, navegacion } from "@/app/admin/navegacion"
import * as recursos from "@/app/admin/recursos"
import PantallaRecurso, { Icono, claseBotonIcono, hoverNeutro, type DefinicionRecurso } from "@/compartido/ui/PantallaRecurso"
import ConfirmDialog from "@/compartido/ui/ConfirmDialog"
import { useAuth } from "@/nucleo/auth/useAuth"
import { puede } from "@/nucleo/auth/requierePermiso"
import { recursoApi, mensajeError } from "@/compartido/api/recursos"
import { EdicionEstudiante, FichaEstudiante, InscripcionEstudiante, type EstudianteFicha } from "@/modulos/estudiantes"
import AgendaProgramasScreen from "@/modulos/agenda/AgendaProgramasScreen"
import AgendaInstructoresScreen from "@/modulos/agenda/AgendaInstructoresScreen"
import NoticiasScreen from "@/modulos/landing/paginas/NoticiasScreen"
import { AdministrationProvider } from "@/modulos/pagos"
import EstadoCuenta from "@/modulos/matriculas/componentes/EstadoCuenta"
import CambiarEstadoCobro from "@/modulos/pagos/componentes/CambiarEstadoCobro"
import CambiarEstadoPostulacion from "@/modulos/convocatorias/CambiarEstadoPostulacion"
import PrecioMatricula from "@/modulos/pagos/componentes/PrecioMatricula"
import ResumenCartera from "@/modulos/pagos/componentes/ResumenCartera"
import TarjetaMetodo from "@/modulos/pagos/componentes/TarjetaMetodo"
import type { PreinscripcionOrigen } from "@/modulos/estudiantes/componentes/InscripcionEstudiante"
import RolesPrivilegiosScreen from "@/modulos/seguridad/paginas/RolesPrivilegiosScreen"
import UsuariosScreen from "@/modulos/seguridad/paginas/UsuariosScreen"
import CitadosCasting from "@/modulos/castings/CitadosCasting"

// Pantallas conectadas a la API con el componente común
const PANTALLAS_API: Record<string, DefinicionRecurso<any>> = {
  estudiantes: recursos.estudiantes,
  instructores: recursos.instructores,
  grupos: recursos.grupos,
  "adm-aulas": recursos.aulas,
  sedes: recursos.sedes,
  niveles: recursos.niveles,
  estilos: recursos.estilos,
  talleres: recursos.talleres,
  "adm-metodos-pago": recursos.metodosPago,
  "adm-matriculas": recursos.matriculas,
  "adm-convocatorias": recursos.convocatorias,
  "adm-postulaciones": recursos.postulaciones,
  "adm-mensualidades": recursos.mensualidades,
  "adm-pagos": recursos.pagos,
  "seg-personas": recursos.personas,
  "seg-estados": recursos.estados,
  "adm-planes": recursos.planes,
  "adm-periodos": recursos.periodos,
  "adm-preinscripciones": recursos.preinscripciones,
  "adm-solicitudes-espacio": recursos.solicitudesEspacio,
  "adm-castings": recursos.castings,
  "adm-inscripciones-taller": recursos.inscripcionesTaller,
}

// Módulos que solo reciben registros (del sitio público o de otros módulos): no se crean aquí
const SIN_CREAR = ["seg-personas", "seg-estados", "adm-preinscripciones", "adm-solicitudes-espacio"]

// Pantallas con API propia
const PANTALLAS_PROPIAS: Record<string, (privilegios?: string[], sedeFija?: number | null) => ReactElement> = {
  "seg-usuarios": (privilegios) => <UsuariosScreen privilegios={privilegios} />,
  "adm-agenda-programas": (privilegios, sedeFija) => <AgendaProgramasScreen sedeFija={sedeFija ?? null} privilegios={privilegios} />,
  "adm-agenda-instructores": (_privilegios, sedeFija) => <AgendaInstructoresScreen sedeFija={sedeFija ?? null} />,
  "seg-roles-permisos": () => <RolesPrivilegiosScreen />,
}

type EstadosPorNombre = Record<string, number>

// Pantallas que todavía usan datos simulados: se muestran con aviso
const PANTALLAS_DEMO: Record<string, ReactElement> = {
  "adm-contenidos": <NoticiasScreen />,
}

interface AdminPanelProps {
  onExit: () => void
}

export default function AdminPanel({ onExit }: AdminPanelProps) {
  const { usuario } = useAuth()
  // Administrador de sede: todo el panel trabaja sobre su sede
  const sedeFija = usuario?.idSede ?? null
  // Primer módulo que el rol puede ver (el administrador entra al Inicio)
  const [activeModule, setActiveModule] = useState(() => {
    if (puede(usuario, "dashboard", "ver")) return "dashboard"
    for (const nodo of navegacion) {
      const hijo = nodo.hijos?.find((h) => puede(usuario, h.permiso, "ver"))
      if (hijo) return hijo.id
    }
    return "dashboard"
  })
  const [recargarLista, setRecargarLista] = useState(0)
  const [inscribiendo, setInscribiendo] = useState(false)
  // Inscripción que sale de una pre-matrícula del sitio (datos llenos)
  const [desdePreinscripcion, setDesdePreinscripcion] = useState<PreinscripcionOrigen | null>(null)
  const [estadoCuenta, setEstadoCuenta] = useState<number | null>(null)
  const [cambiandoCobro, setCambiandoCobro] = useState<recursos.Cobro | null>(null)
  const [cambiandoPostulacion, setCambiandoPostulacion] = useState<recursos.Postulacion | null>(null)
  // Id del nivel Avanzado: valor por defecto del grupo de competencia
  const [nivelAvanzado, setNivelAvanzado] = useState<string | undefined>()
  const [ficha, setFicha] = useState<EstudianteFicha | null>(null)
  // Fila del estudiante en edición (datos + acudiente); la ficha "Ver" es solo lectura
  const [editando, setEditando] = useState<recursos.Estudiante | null>(null)
  const [recargarEstudiantes, setRecargarEstudiantes] = useState(0)
  const [aviso, setAviso] = useState<string | null>(null)
  const [crearAlEntrar, setCrearAlEntrar] = useState(false)
  const [invitando, setInvitando] = useState<recursos.Instructor | null>(null)
  const [procesandoInvitacion, setProcesandoInvitacion] = useState(false)
  const [errorInvitacion, setErrorInvitacion] = useState<string | undefined>()
  // Ids de estados de pre-matrícula y de solicitud de espacio (se buscan por nombre)
  const [estadosSitio, setEstadosSitio] = useState<{ pre: EstadosPorNombre; sol: EstadosPorNombre }>({ pre: {}, sol: {} })
  // Castings: personas citadas del casting abierto y estados (Programado, Cancelado…) por nombre
  const [citados, setCitados] = useState<recursos.Casting | null>(null)
  const [estadosCasting, setEstadosCasting] = useState<EstadosPorNombre>({})
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [menuMovil, setMenuMovil] = useState(false)
  const contenidoRef = useRef<HTMLElement>(null)

  const handleModuleChange = useCallback((id: string, crear = false) => {
    setActiveModule(id)
    setCrearAlEntrar(crear)
  }, [])

  // Al cambiar de módulo: arriba de la página y foco en el contenido
  useEffect(() => {
    contenidoRef.current?.scrollTo({ top: 0 })
    contenidoRef.current?.focus({ preventScroll: true })
  }, [activeModule])

  const cerrarMenuMovil = useCallback(() => setMenuMovil(false), [])
  const abrirInscripcion = useCallback(() => setInscribiendo(true), [])

  useEffect(() => {
    if (!aviso) return
    const espera = window.setTimeout(() => setAviso(null), 5000)
    return () => window.clearTimeout(espera)
  }, [aviso])
  const terminarCrear = useCallback(() => setCrearAlEntrar(false), [])
  const actual = buscarModulo(activeModule)
  // Privilegios del rol en el módulo abierto (nivel 3)
  const privilegiosModulo = actual?.permiso
    ? (["ver", "crear", "editar", "eliminar"] as const).filter((a) => puede(usuario, actual.permiso!, a))
    : undefined

  useEffect(() => {
    if (activeModule !== "grupos" || nivelAvanzado) return
    recursoApi
      .opciones<{ idNivel: number; nombre: string }>("/niveles/disponibles")
      .then((lista) => setNivelAvanzado(String(lista.find((n) => n.nombre.toLowerCase() === "avanzado")?.idNivel ?? "")))
      .catch(() => undefined)
  }, [activeModule, nivelAvanzado])

  useEffect(() => {
    const ruta =
      activeModule === "adm-preinscripciones" ? "/preinscripciones/estados"
      : activeModule === "adm-solicitudes-espacio" ? "/solicitudes-espacio/estados"
      : activeModule === "adm-castings" ? "/castings/estados"
      : null
    if (!ruta) return
    if (activeModule === "adm-castings") {
      recursoApi
        .opciones<{ idEstado: number; nombre: string; categoria: string }>(ruta)
        .then((lista) => setEstadosCasting(Object.fromEntries(lista.filter((e) => e.categoria === "casting").map((e) => [e.nombre, e.idEstado]))))
        .catch(() => undefined)
      return
    }
    recursoApi
      .opciones<{ idEstado: number; nombre: string }>(ruta)
      .then((lista) => {
        const mapa = Object.fromEntries(lista.map((e) => [e.nombre, e.idEstado]))
        setEstadosSitio((prev) => (activeModule === "adm-preinscripciones" ? { ...prev, pre: mapa } : { ...prev, sol: mapa }))
      })
      .catch(() => undefined)
  }, [activeModule])

  // Cambia el estado de un registro desde un botón de la fila
  const decidir = async (ruta: string, id: number, idEstado: number, mensaje: string) => {
    try {
      await recursoApi.cambiarEstado(ruta, id, idEstado)
      setAviso(mensaje)
      setRecargarLista((n) => n + 1)
    } catch (e) {
      setAviso(mensajeError(e))
    }
  }

  // Contratación: crea la cuenta del instructor y le envía el enlace para su contraseña
  const confirmarInvitacion = async () => {
    if (!invitando) return
    setProcesandoInvitacion(true)
    setErrorInvitacion(undefined)
    try {
      const r = await recursoApi.crear<{ invitacionEnviada: boolean; aviso: string | null }>(
        `/instructores/${invitando.idInstructor}/invitacion`, {},
      )
      setAviso(r.invitacionEnviada
        ? tr("Enviamos la invitación a {correo}. El enlace vence en 48 horas.", { correo: invitando.email ?? "" })
        : tr(r.aviso ?? "La cuenta quedó creada, pero el correo no salió."))
      setInvitando(null)
      setRecargarLista((n) => n + 1)
    } catch (e) {
      setErrorInvitacion(mensajeError(e))
    } finally {
      setProcesandoInvitacion(false)
    }
  }

  const botonFila = (etiqueta: string, nombre: string, icono: "check" | "cerrar" | "mas", tono: string, alPulsar: () => void) => (
    <button type="button" onClick={alPulsar} className={`${claseBotonIcono} ${tono}`} aria-label={`${tr(etiqueta)}: ${nombre}`} title={tr(etiqueta)}>
      <Icono nombre={icono} />
    </button>
  )
  const exito = "hover:bg-emerald-500/10 hover:text-emerald-500"
  const peligro = "hover:bg-red-500/10 hover:text-red-500"

  // Acciones propias de algunas filas (siempre según el privilegio de editar del módulo)
  const accionesPropias = (modulo: string): ((fila: any) => ReactElement | null) | undefined => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const editar = !privilegiosModulo || privilegiosModulo.includes("editar")
    if (modulo === "adm-postulaciones" && editar) {
      // Aceptar y rechazar en un clic mientras está sin decidir; "Estado" cambia a cualquiera
      return (fila: recursos.Postulacion) => (
        <>
          {fila.idEstado === recursos.POSTULACION.postulado && (
            <>
              {botonFila("Aceptar", fila.estudiante, "check", exito, () => decidirPostulacion(fila, recursos.POSTULACION.aceptado))}
              {botonFila("Rechazar", fila.estudiante, "cerrar", peligro, () => decidirPostulacion(fila, recursos.POSTULACION.rechazado))}
            </>
          )}
          <button
            type="button"
            onClick={() => setCambiandoPostulacion(fila)}
            className="inline-flex h-9 items-center rounded-full border border-border px-3.5 font-condensed text-xs font-bold uppercase tracking-wider text-text-soft transition-colors hover:border-accent hover:text-text"
            aria-label={`${tr("Cambiar estado")}: ${fila.estudiante}`}
          >
            {tr("Estado")}
          </button>
        </>
      )
    }
    if (modulo === "adm-castings") {
      const { Cancelado } = estadosCasting
      return (fila: recursos.Casting) => (
        <>
          <button
            type="button"
            onClick={() => setCitados(fila)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 font-condensed text-xs font-bold uppercase tracking-wider text-text-soft transition-colors hover:border-accent hover:text-text"
            aria-label={`${tr("Citados")}: ${recursos.castings.nombreFila(fila)}`}
          >
            {tr("Citados")} {fila.citados}/{fila.cupos}
          </button>
          {editar && fila.estado === recursos.ESTADO_CASTING.programado && Cancelado &&
            botonFila("Cancelar casting", recursos.castings.nombreFila(fila), "cerrar", peligro, () =>
              decidir("/castings", fila.idCasting, Cancelado, tr("El casting quedó cancelado.")))}
        </>
      )
    }
    if (modulo === "adm-solicitudes-espacio" && editar) {
      const { Aprobada, Rechazada } = estadosSitio.sol
      return (fila: recursos.SolicitudEspacio) =>
        fila.estado === "Pendiente" && Aprobada && Rechazada ? (
          <>
            {botonFila("Aprobar", fila.nombre, "check", exito, () => decidir("/solicitudes-espacio", fila.idSolicitud, Aprobada, tr("La solicitud de {nombre} quedó aprobada.", { nombre: fila.nombre })))}
            {botonFila("Rechazar", fila.nombre, "cerrar", peligro, () => decidir("/solicitudes-espacio", fila.idSolicitud, Rechazada, tr("La solicitud de {nombre} quedó rechazada.", { nombre: fila.nombre })))}
          </>
        ) : null
    }
    if (modulo === "adm-preinscripciones" && editar) {
      const { Confirmada, Descartada } = estadosSitio.pre
      const puedeInscribir = puede(usuario, "estudiantes", "crear")
      return (fila: recursos.Preinscripcion) =>
        fila.idEstudiante === null && fila.estado !== "Descartada" ? (
          <>
            {puedeInscribir && (
              <button
                type="button"
                onClick={() => setDesdePreinscripcion(fila)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 font-condensed text-xs font-bold uppercase tracking-wider text-on-accent transition-colors hover:bg-accent-strong"
                aria-label={`${tr("Inscribir")}: ${fila.nombre}`}
              >
                <Icono nombre="mas" />
                {tr("Inscribir")}
              </button>
            )}
            {fila.estado === "En lista de espera" && Confirmada &&
              botonFila("Se liberó un cupo: confirmar", fila.nombre, "check", exito, () => decidir("/preinscripciones", fila.idPreinscripcion, Confirmada, tr("{nombre} salió de la lista de espera. Le avisamos por correo.", { nombre: fila.nombre })))}
            {Descartada && botonFila("Descartar", fila.nombre, "cerrar", peligro, () => decidir("/preinscripciones", fila.idPreinscripcion, Descartada, tr("La pre-matrícula de {nombre} quedó descartada. Le avisamos por correo.", { nombre: fila.nombre })))}
          </>
        ) : null
    }
    if (modulo === "adm-matriculas") {
      return (fila: recursos.Matricula) => (
        <button type="button" onClick={() => setEstadoCuenta(fila.idMatricula)} className={`${claseBotonIcono} ${hoverNeutro}`} aria-label={`${tr("Estado de cuenta")}: ${fila.estudiante}`} title={tr("Estado de cuenta")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-4 w-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z" />
          </svg>
        </button>
      )
    }
    if (modulo === "adm-mensualidades" && editar) {
      return (fila: recursos.Cobro) => (
        <button type="button" onClick={() => setCambiandoCobro(fila)} className={`${claseBotonIcono} ${hoverNeutro}`} aria-label={`${tr("Cambiar estado")}: ${fila.numero}`} title={tr("Cambiar estado")}>
          {/* Heroicons arrows-right-left: pasar de un estado a otro */}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-4 w-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
          </svg>
        </button>
      )
    }
    if (modulo === "instructores" && (!privilegiosModulo || privilegiosModulo.includes("crear"))) {
      return (fila: recursos.Instructor) =>
        !fila.tieneCuenta && fila.idEstado === 1
          ? botonFila("Invitar a crear su cuenta", fila.nombre, "mas", "hover:bg-accent/10 hover:text-accent", () => { setErrorInvitacion(undefined); setInvitando(fila) })
          : null
    }
    return undefined
  }

  // Aceptar o rechazar una postulación sin abrir el formulario
  const decidirPostulacion = async (fila: recursos.Postulacion, idEstado: number) => {
    try {
      await recursoApi.cambiarEstado("/postulaciones", fila.idPostulacion, idEstado)
      setAviso(`La postulación de ${fila.estudiante} quedó ${idEstado === recursos.POSTULACION.aceptado ? "aceptada" : "rechazada"}.`)
      setRecargarLista((n) => n + 1)
    } catch (e) {
      setAviso(mensajeError(e))
    }
  }

  let contenido: ReactElement
  if (activeModule === "dashboard") {
    contenido = <Dashboard onNavigate={handleModuleChange} />
  } else if (activeModule === "estudiantes") {
    // Estudiantes: "Nuevo" abre la inscripción, "Ver" la ficha (solo lectura) y "Editar" la edición con acudiente
    contenido = (
      <PantallaRecurso
        key={activeModule}
        definicion={recursos.estudiantes}
        privilegios={privilegiosModulo}
        abrirCrear={crearAlEntrar}
        onCrearAbierto={terminarCrear}
        sedeFija={sedeFija}
        alCrear={abrirInscripcion}
        alEditar={(fila: recursos.Estudiante) => setEditando(fila)}
        recargar={recargarEstudiantes}
        accionesFila={(fila: recursos.Estudiante) => (
          <button
            type="button"
            onClick={() => setFicha(fila as unknown as EstudianteFicha)}
            className={`${claseBotonIcono} ${hoverNeutro}`}
            aria-label={`Ver ficha de ${fila.nombre}`}
            title={tr("Ver ficha")}
          >
            <Icono nombre="ojo" />
          </button>
        )}
      />
    )
  } else if (PANTALLAS_API[activeModule]) {
    contenido = (
      <PantallaRecurso
        key={activeModule}
        definicion={PANTALLAS_API[activeModule]}
        abrirCrear={crearAlEntrar}
        onCrearAbierto={terminarCrear}
        sedeFija={sedeFija}
        privilegios={privilegiosModulo}
        recargar={recargarLista}
        // Sedes: el administrador de sede consulta todas, pero solo gestiona la suya y no crea sedes.
        // Personas y estados no se crean desde aquí.
        permiteCrear={!(activeModule === "sedes" && sedeFija) && !SIN_CREAR.includes(activeModule)}
        puedeGestionar={
          activeModule === "seg-estados"
            ? () => false
            : activeModule === "sedes" && sedeFija
              ? (fila: any) => (fila as recursos.Sede).idSede === sedeFija // eslint-disable-line @typescript-eslint/no-explicit-any
              : activeModule === "instructores" && sedeFija
                // Los instructores se ven en las dos sedes, pero cada administrador solo gestiona los de la suya
                ? (fila: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
                    const sedes = (fila as recursos.Instructor).sedes ?? []
                    return sedes.length === 0 || sedes.some((s) => s.idSede === sedeFija)
                  }
                : undefined
        }
        accionesFila={accionesPropias(activeModule)}
        creacionesExtra={
          activeModule === "grupos" ? [{ etiqueta: "Nuevo grupo de competencia", definicion: recursos.definicionGrupoCompetencia(nivelAvanzado) }] : undefined
        }
        definicionEdicion={
          activeModule === "grupos"
            ? (fila: any) => ((fila as recursos.Grupo).idGrupoCompetencia ? recursos.definicionGrupoCompetencia(nivelAvanzado) : undefined) // eslint-disable-line @typescript-eslint/no-explicit-any
            : undefined
        }
        antesDeLista={
          activeModule === "adm-planes" ? <PrecioMatricula editable={!sedeFija && puede(usuario, "matriculas", "editar")} />
            : activeModule === "adm-mensualidades" ? <ResumenCartera tipo="mensualidades" />
              : activeModule === "adm-pagos" ? <ResumenCartera tipo="pagos" />
                : undefined
        }
        vistaTarjeta={activeModule === "adm-metodos-pago" ? (fila: any, acciones) => <TarjetaMetodo metodo={fila as recursos.MetodoPago} acciones={acciones} /> : undefined} // eslint-disable-line @typescript-eslint/no-explicit-any
      />
    )
  } else if (PANTALLAS_PROPIAS[activeModule]) {
    contenido = PANTALLAS_PROPIAS[activeModule](privilegiosModulo, sedeFija)
  } else if (PANTALLAS_DEMO[activeModule]) {
    contenido = (
      <div className="flex flex-col gap-6">
        <AvisoDemo />
        {PANTALLAS_DEMO[activeModule]}
      </div>
    )
  } else {
    contenido = (
      <div className="flex h-64 items-center justify-center font-body text-text-muted">{tr("Módulo no encontrado")}</div>
    )
  }

  return (
    <AdministrationProvider>
      <div className="flex h-dvh overflow-hidden bg-surface-alt">
        <a
          href="#contenido-admin"
          className="sr-only z-[80] rounded-full bg-accent px-4 py-2 font-condensed text-sm uppercase tracking-wider text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          {tr("Saltar al contenido")}
        </a>

        <Sidebar
          activeModule={activeModule}
          onModuleChange={handleModuleChange}
          onExit={onExit}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          mobileOpen={menuMovil}
          onCloseMobile={cerrarMenuMovil}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Barra superior: menú (móvil), ruta del módulo e idioma */}
          <header className="flex h-14 flex-shrink-0 items-center gap-3 border-b border-border bg-surface px-4 sm:px-6 xl:px-10">
            <button
              type="button"
              onClick={() => setMenuMovil(true)}
              aria-expanded={menuMovil}
              aria-controls="menu-admin"
              className="-ml-1 grid h-10 w-10 place-items-center rounded-full text-text hover:bg-accent/10 lg:hidden"
              aria-label={tr("Abrir menú")}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-6 w-6" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
            <nav aria-label={tr("Ubicación")} className="min-w-0 flex-1">
              <ol className="flex min-w-0 items-center gap-2 font-condensed text-sm font-semibold uppercase tracking-wider">
                {actual?.grupo && (
                  <li className="hidden shrink-0 items-center gap-2 text-text-muted sm:flex">
                    {tr(actual.grupo)}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-3.5 w-3.5" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                    </svg>
                  </li>
                )}
                <li className="truncate text-text" aria-current="page">{actual?.etiqueta ? tr(actual.etiqueta) : tr("Panel")}</li>
              </ol>
            </nav>
            <SelectorIdioma className="h-8 text-text-soft" />
            <ThemeToggle className="text-text-soft" />
          </header>

          <main
            id="contenido-admin"
            ref={contenidoRef}
            tabIndex={-1}
            className="flex-1 overflow-y-auto outline-none"
          >
            {/* Usa el ancho disponible; el tope solo evita líneas ilegibles en monitores muy anchos */}
            <div className="mx-auto w-full max-w-[120rem] px-4 py-6 sm:px-6 sm:py-8 xl:px-10">{contenido}</div>
          </main>
          {aviso && (
            <p role="status" className="fixed right-6 top-4 z-[70] rounded-2xl border border-emerald-500/30 bg-surface px-5 py-4 font-body text-sm font-semibold text-emerald-700 shadow-2xl dark:text-emerald-300">
              {aviso}
            </p>
          )}
        </div>
      </div>
      {(inscribiendo || desdePreinscripcion) && (
        <InscripcionEstudiante
          sedeFija={sedeFija}
          nombreSede={usuario?.sede}
          cargarCatalogo={recursos.opcionesCatalogo}
          preinscripcion={desdePreinscripcion}
          onCerrar={() => { setInscribiendo(false); setDesdePreinscripcion(null) }}
          onInscrito={(r) => {
            setInscribiendo(false)
            setDesdePreinscripcion(null)
            setRecargarEstudiantes((n) => n + 1)
            setRecargarLista((n) => n + 1)
            const extras = [r.idMatricula ? tr("matriculado") : "", r.cuentaCreada ? tr("con cuenta del portal") : ""].filter(Boolean)
            const correo = r.correoEnviado ? ` ${tr("Le enviamos un correo con su acceso.")}` : r.aviso ? ` ${tr(r.aviso)}` : ""
            setAviso(`${tr("{nombre} quedó inscrito", { nombre: r.estudiante.nombre })}${extras.length ? ` (${extras.join(tr(" y "))})` : ""}.${correo}`)
          }}
        />
      )}
      {estadoCuenta !== null && <EstadoCuenta idMatricula={estadoCuenta} onCerrar={() => setEstadoCuenta(null)} />}
      {cambiandoPostulacion && (
        <CambiarEstadoPostulacion
          postulacion={cambiandoPostulacion}
          onCerrar={() => setCambiandoPostulacion(null)}
          onCambiado={(mensaje) => { setCambiandoPostulacion(null); setAviso(mensaje); setRecargarLista((n) => n + 1) }}
        />
      )}
      {cambiandoCobro && (
        <CambiarEstadoCobro
          cobro={cambiandoCobro}
          onCerrar={() => setCambiandoCobro(null)}
          onCambiado={(mensaje) => { setCambiandoCobro(null); setAviso(mensaje); setRecargarLista((n) => n + 1) }}
        />
      )}
      {ficha && (
        <FichaEstudiante
          estudiante={ficha}
          onCerrar={() => setFicha(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(invitando)}
        title={tr("Invitar a crear su cuenta")}
        message={
          invitando
            ? invitando.email
              ? tr("Se creará la cuenta de {nombre} con el rol Instructor y le enviaremos a {correo} un enlace para crear su contraseña (vence en 48 horas). Iniciará sesión con su documento.", { nombre: invitando.nombre, correo: invitando.email })
              : tr("{nombre} no tiene correo registrado. Edita al instructor y agrega su correo para poder invitarlo.", { nombre: invitando.nombre })
            : ""
        }
        confirmLabel={tr("Enviar invitación")}
        blockedMessage={invitando && !invitando.email ? tr("Falta el correo del instructor.") : errorInvitacion}
        loading={procesandoInvitacion}
        onConfirm={confirmarInvitacion}
        onClose={() => setInvitando(null)}
      />
      {editando && (
        <EdicionEstudiante
          estudiante={editando}
          cargarCatalogo={recursos.opcionesCatalogo}
          onCerrar={() => setEditando(null)}
          onGuardado={(nombre) => {
            setEditando(null)
            setRecargarEstudiantes((n) => n + 1)
            setAviso(tr("Los datos de {nombre} se actualizaron.", { nombre }))
          }}
        />
      )}
      {citados && (
        <CitadosCasting
          casting={citados}
          editable={!privilegiosModulo || privilegiosModulo.includes("editar")}
          onCerrar={() => setCitados(null)}
          onCambio={() => setRecargarLista((n) => n + 1)}
        />
      )}
    </AdministrationProvider>
  )
}
