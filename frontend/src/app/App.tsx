import { lazy, Suspense, useState } from "react"
import Navbar from "@/modulos/landing/componentes/Navbar"
import Hero from "@/modulos/landing/componentes/Hero"
import ValueProposition from "@/modulos/landing/componentes/Nosotros"
import Estilos from "@/modulos/landing/componentes/Estilos"
import Instructors from "@/modulos/landing/componentes/Instructores"
import DanceWellness from "@/modulos/landing/componentes/Bienestar"
import Plans from "@/modulos/landing/componentes/Planes"
import Locations from "@/modulos/landing/componentes/Sedes"
import RentalForm from "@/modulos/landing/componentes/Alquiler"
import PantallaHorarios from "@/modulos/landing/componentes/PantallaHorarios"
import PantallasApiladas, { Pantalla } from "@/compartido/ui/PantallasApiladas"
import Footer from "@/modulos/landing/componentes/Footer"
import Preinscripcion from "@/modulos/landing/componentes/Preinscripcion"
import ConfirmarPreinscripcion from "@/modulos/landing/paginas/ConfirmarPreinscripcion"
import Login from "@/modulos/autenticacion/paginas/Login"
import Button from "@/compartido/ui/Button"
import RutaProtegida from "@/app/guardas/RutaProtegida"
import { useAuth } from "@/nucleo/auth/useAuth"
import type { RutaAplicacion } from "@/app/rutas/rutas"
import { ROL_ESTUDIANTE } from "@/modulos/portal_estudiante"
import type { UsuarioSesion } from "@/modulos/autenticacion/dtos/autenticacionDto"
import RestablecerClave from "@/modulos/autenticacion/paginas/RestablecerClave"
import AceptarTerminos from "@/modulos/autenticacion/legal/AceptarTerminos"
import AvisoCookies from "@/modulos/autenticacion/legal/AvisoCookies"
import BotonVolverArriba from "@/compartido/ui/BotonVolverArriba"
import { useIdioma } from "@/nucleo/i18n/useIdioma"
import { useTema } from "@/nucleo/tema/TemaContext"
import BotonWhatsApp from "@/compartido/ui/BotonWhatsApp"
import { PaginaLegal, PaginaLicencias, PaginaNoEncontrada } from "@/modulos/landing/paginas/PaginaPublica"
import { AVISO_LEGAL, POLITICA_DATOS } from "@/modulos/autenticacion/legal/textosPublicos"

// Paneles internos en archivos aparte: quien visita la landing no descarga el panel de administración
const AdminPanel = lazy(() => import("@/app/paginas/AdminPanel"))
const PortalInstructor = lazy(() => import("@/app/instructores").then((m) => ({ default: m.PortalInstructor })))
const PortalEstudiante = lazy(() => import("@/modulos/portal_estudiante").then((m) => ({ default: m.PortalEstudiante })))

// Mientras llega el código de un panel
const cargandoPanel = <div className="esqueleto min-h-screen" aria-busy="true" />

// Rutas que existen además de "/". Cualquier otra muestra "página no encontrada".
const RUTAS_PUBLICAS = ["/", "/index.html", "/restablecer", "/confirmar-preinscripcion", "/aviso-legal", "/politica-de-privacidad", "/licencias"]
const rutaActual = () => window.location.pathname.replace(/\/+$/, "") || "/"

// Enlace del correo: /restablecer?token=...
const tokenDelEnlace = () =>
  window.location.pathname === "/restablecer" ? new URLSearchParams(window.location.search).get("token") : null

// Enlace del correo de preinscripción: /confirmar-preinscripcion?token=...
const tokenPreinscripcion = () =>
  window.location.pathname === "/confirmar-preinscripcion" ? new URLSearchParams(window.location.search).get("token") : null

// Tras iniciar sesión, cada rol entra directo a su dashboard:
// instructor -> portal del instructor; estudiante y administración -> "admin"
// (App muestra el portal del estudiante a la cuenta Estudiante y el panel al resto)
function destinoSegunRol(usuario: UsuarioSesion): RutaAplicacion {
  const esInstructor = usuario.roles.includes("instructor")
  const esAdministrador = usuario.roles.includes("administrador")
  return esInstructor && !esAdministrador ? "instructor" : "admin"
}

// Cuenta válida pero sin una vista asignada (por ahora, el rol Acudiente)
function SinVistaAsignada({ nombre, onSalir }: { nombre: string; onSalir: () => void }) {
  const { t } = useIdioma()
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
        <h1 className="font-display text-3xl uppercase text-text">{t("Hola, {nombre}", { nombre })}</h1>
        <p className="mt-3 font-body text-sm text-text-soft">
          {t("Tu cuenta está activa, pero todavía no tiene una vista asignada. Pide a la administración de la academia que revise tus roles.")}
        </p>
        <Button size="md" className="mt-6" onClick={onSalir}>
          {t("Cerrar sesión")}
        </Button>
      </div>
    </main>
  )
}

export default function App() {
  const { t } = useIdioma()
  // Tema global: se cambia desde la landing, el login y cada vista interna
  const { isDark, alternarTema } = useTema()
  const [page, setPage] = useState<RutaAplicacion>("home")
  const [token, setToken] = useState(tokenDelEnlace)
  const [tokenPre, setTokenPre] = useState(tokenPreinscripcion)
  const { usuario, cerrarSesion, marcarTerminosAceptados } = useAuth()
  const salir = () => {
    cerrarSesion().finally(() => setPage("home"))
  }
  const loginConRedireccion = (
    <Login
      onBack={() => setPage("home")}
      onLogin={(usuario) => setPage(destinoSegunRol(usuario))}
    />
  )

  const rootClass = ["font-body min-h-full bg-page", isDark ? "dark" : ""].join(
    " ",
  )

  if (tokenPre) {
    return (
      <div className={rootClass}>
        <ConfirmarPreinscripcion
          token={tokenPre}
          onVolver={() => {
            window.history.replaceState(null, "", "/")
            setTokenPre(null)
            setPage("home")
          }}
        />
      </div>
    )
  }

  if (token) {
    return (
      <div className={rootClass}>
        <RestablecerClave
          token={token}
          onIrALogin={() => {
            window.history.replaceState(null, "", "/")
            setToken(null)
            setPage("login")
          }}
        />
      </div>
    )
  }

  const ruta = rutaActual()
  if (ruta === "/aviso-legal" || ruta === "/politica-de-privacidad" || ruta === "/licencias" || !RUTAS_PUBLICAS.includes(ruta)) {
    return (
      <div className={rootClass}>
        {ruta === "/aviso-legal" ? (
          <PaginaLegal titulo={t("Aviso legal")} secciones={AVISO_LEGAL} />
        ) : ruta === "/politica-de-privacidad" ? (
          <PaginaLegal titulo={t("Política de tratamiento de datos personales")} secciones={POLITICA_DATOS} />
        ) : ruta === "/licencias" ? (
          <PaginaLicencias />
        ) : (
          <PaginaNoEncontrada />
        )}
        <AvisoCookies />
      </div>
    )
  }

  // Antes de entrar a cualquier portal, la cuenta acepta los términos vigentes
  if (usuario?.terminosPendientes && page !== "home" && page !== "login") {
    return (
      <div className={rootClass}>
        <AceptarTerminos nombre={usuario.nombre} onAceptado={marcarTerminosAceptados} onSalir={salir} />
      </div>
    )
  }

  if (page === "login") {
    return (
      <div className={rootClass}>
        {loginConRedireccion}
        <AvisoCookies />
      </div>
    )
  }

  if (page === "instructor") {
    return (
      <div className={rootClass}>
        <RutaProtegida alNoAutorizado={loginConRedireccion}>
          <Suspense fallback={cargandoPanel}>
            <PortalInstructor onSalir={salir} />
          </Suspense>
        </RutaProtegida>
      </div>
    )
  }

  // Un estudiante que inicia sesión ve su portal, no el panel de administración
  if (page === "admin" && usuario?.roles.includes(ROL_ESTUDIANTE)) {
    return (
      <div className={rootClass}>
        <Suspense fallback={cargandoPanel}>
          <PortalEstudiante nombre={usuario.nombre} onSalir={salir} />
        </Suspense>
      </div>
    )
  }

  if (page === "admin") {
    return (
      <div className={rootClass}>
        <RutaProtegida
          conModulos
          alNoAutorizado={
            usuario ? (
              <SinVistaAsignada nombre={usuario.nombre} onSalir={salir} />
            ) : (
              loginConRedireccion
            )
          }
        >
          <Suspense fallback={cargandoPanel}>
            <AdminPanel onExit={salir} />
          </Suspense>
        </RutaProtegida>
      </div>
    )
  }

  return (
    <div className={rootClass}>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-5 focus:py-3 focus:font-condensed focus:text-sm focus:font-bold focus:uppercase focus:tracking-wider focus:text-on-accent"
      >
        {t("Saltar al contenido")}
      </a>
      <Navbar
        isDark={isDark}
        onToggleTheme={alternarTema}
        onLoginClick={() => setPage("login")}
      />
      <main id="contenido" className="landing-secciones">
        {/* Pantallas apiladas en escritorio: cada sección tapa a la anterior. Los formularios van libres. */}
        <PantallasApiladas>
          <Pantalla><Hero /></Pantalla>
          <Pantalla><ValueProposition /></Pantalla>
          <Pantalla><Estilos /></Pantalla>
          <Pantalla><PantallaHorarios /></Pantalla>
          <Pantalla><Instructors /></Pantalla>
          <Pantalla><DanceWellness /></Pantalla>
          <Pantalla><Plans /></Pantalla>
          <Pantalla libre><Preinscripcion /></Pantalla>
          <Pantalla><Locations /></Pantalla>
          <Pantalla libre><RentalForm /></Pantalla>
        </PantallasApiladas>
      </main>
      <Footer />
      <AvisoCookies />

      {/* Volver arriba encima del botón de WhatsApp (CTA principal) */}
      <BotonVolverArriba className="bottom-24 right-6 lg:bottom-28 lg:right-8" />
      <BotonWhatsApp className="bottom-6 right-6 lg:bottom-8 lg:right-8" />
    </div>
  )
}