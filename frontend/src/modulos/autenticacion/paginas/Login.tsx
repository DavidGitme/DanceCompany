import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useState } from "react"
import Button from "@/compartido/ui/Button"
import PosterLogin, { IconoTema } from "../componentes/PosterLogin"
import { useTema } from "@/nucleo/tema/TemaContext"
import { useAuth } from "@/nucleo/auth/useAuth"
import type { UsuarioSesion } from "../dtos/autenticacionDto"
import { autenticacionServicio } from "../servicios/autenticacionServicio"


interface LoginProps {
  onBack: () => void
  onLogin?: (usuario: UsuarioSesion) => void
}

export default function Login({ onBack, onLogin }: LoginProps) {
  const { iniciarSesion } = useAuth()
  const { isDark, alternarTema } = useTema()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState("")
  const [enviando, setEnviando] = useState(false)
  // "¿Olvidaste tu contraseña?" se resuelve en la misma tarjeta
  const [recuperando, setRecuperando] = useState(false)
  const [mensajeRecuperacion, setMensajeRecuperacion] = useState("")
  const [mayusculas, setMayusculas] = useState(false)
  const solicitarRecuperacion = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    const documento = email.replace(/[\s.-]/g, "")
    if (!/^[A-Za-z0-9]{5,20}$/.test(documento)) {
      setError(tr("Escribe tu número de documento (5 a 20 caracteres, sin espacios)."))
      return
    }
    setEnviando(true)
    try {
      setMensajeRecuperacion(await autenticacionServicio.solicitarRecuperacion(documento))
    } catch (err) {
      setError((err as { mensaje?: string })?.mensaje ?? tr("No fue posible enviar la solicitud. Intenta de nuevo."))
    } finally {
      setEnviando(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setEnviando(true)
    try {
      const usuario = await iniciarSesion({ documento: email, clave: password })
      onLogin?.(usuario)
    } catch (err) {
      // La API ya trae un mensaje claro (clave incorrecta, demasiados intentos, cuenta bloqueada)
      const mensaje = (err as { mensaje?: string })?.mensaje
      setError(mensaje ?? tr("Documento o clave incorrectos."))
    } finally {
      setEnviando(false)
    }
  }

  // Estilos del formulario (diseño en Figma: "DanceFlow — Login rediseño")
  const campo =
    "peer h-[3.25rem] w-full rounded-xl border border-border bg-surface pl-12 pr-4 font-body text-[0.9375rem] text-text placeholder:text-text-muted/70 transition-[border-color,box-shadow] duration-200 hover:border-accent/50 focus:outline-none focus:border-accent focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400"
  const etiqueta = "font-body text-sm font-medium text-text"
  const icono = "pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted transition-colors peer-focus:text-accent"
  const enlace =
    "font-body text-[0.8125rem] font-medium text-accent underline-offset-4 hover:underline hover:text-accent-strong transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
  const alerta = "rounded-xl border px-4 py-3 font-body text-sm font-medium leading-relaxed"
  const alertaError = `${alerta} border-red-600/25 bg-red-600/[0.07] text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200`
  // Entrada escalonada: cada bloque sube con un retardo un poco mayor
  const entrada = (paso: number) => ({ style: { "--d": `${paso * 60}ms` } as React.CSSProperties })
  const hayError = error ? true : undefined
  const anio = new Date().getFullYear()

  const IconoDocumento = (
    <svg className={icono} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Zm6-10.125a1.875 1.875 0 1 1-3.75 0 1.875 1.875 0 0 1 3.75 0Zm1.294 6.336a6.721 6.721 0 0 1-3.17.789 6.721 6.721 0 0 1-3.168-.789 3.376 3.376 0 0 1 6.338 0Z" />
    </svg>
  )
  const IconoVolver = (
    <svg className="h-[18px] w-[18px] transition-transform group-hover:-translate-x-0.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
    </svg>
  )
  const volverAlSitio = (
    <button
      type="button"
      onClick={onBack}
      className="group inline-flex min-h-11 items-center gap-2 rounded-lg font-condensed text-[0.9375rem] font-semibold uppercase tracking-wider text-text-soft transition-colors hover:text-text cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {IconoVolver}
      {tr("Volver al sitio")}
    </button>
  )

  return (
    <div className="min-h-dvh bg-page text-text lg:grid lg:grid-cols-2">
      {/* Póster de marca: cabecera en móvil, columna fija en escritorio */}
      <div className="p-3 sm:p-4 lg:sticky lg:top-0 lg:h-dvh">
        <PosterLogin onBack={onBack} isDark={isDark} onAlternarTema={alternarTema} />
      </div>

      <main className="flex flex-col px-6 pb-8 pt-8 sm:px-12 lg:min-h-dvh lg:px-14 lg:py-10">
        {/* Barra superior (escritorio) */}
        <div className="hidden items-center justify-between lg:flex">
          {volverAlSitio}
          <button
            type="button"
            onClick={alternarTema}
            aria-label={isDark ? tr("Cambiar a modo claro") : tr("Cambiar a modo oscuro")}
            className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface text-text transition-colors hover:border-accent/50 hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <IconoTema isDark={isDark} />
          </button>
        </div>

        {/* Formulario */}
        <div className="flex flex-1 items-center justify-center lg:py-12">
          <div className="w-full max-w-[25rem]">
            <p {...entrada(0)} className="login-entrada">
              <span className="flex items-center gap-2.5 font-condensed text-[0.8125rem] font-bold uppercase tracking-[0.22em] text-accent">
                <span aria-hidden="true" className="h-0.5 w-6 bg-accent" />
                {tr("Portal de la academia")}
              </span>
            </p>
            <h1 {...entrada(1)} className="login-entrada mt-4 font-display text-[2.75rem] uppercase leading-[0.95] text-text sm:text-[3.5rem]">
              {recuperando ? tr("Recupera tu clave") : tr("Inicia sesión")}
            </h1>
            <p {...entrada(2)} className="login-entrada mt-3 font-body text-base leading-relaxed text-text-soft">
              {recuperando
                ? tr("Escribe tu documento y te enviaremos un enlace al correo registrado.")
                : tr("Entra con tu número de documento y tu contraseña.")}
            </p>

            {recuperando ? (
              <form onSubmit={solicitarRecuperacion} className="mt-9 flex flex-col gap-5" noValidate>
                {mensajeRecuperacion ? (
                  <p role="status" className={`${alerta} border-emerald-600/30 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200`}>
                    {mensajeRecuperacion}
                  </p>
                ) : (
                  <>
                    <div className="flex flex-col gap-2">
                      <label htmlFor="recuperar-documento" className={etiqueta}>{tr("Número de documento")}</label>
                      <div className="relative">
                        <input
                          id="recuperar-documento"
                          type="text"
                          inputMode="numeric"
                          autoComplete="username"
                          className={campo}
                          placeholder={tr("Ej. 1036 123 456")}
                          value={email}
                          maxLength={20}
                          onChange={(e) => setEmail(e.target.value)}
                          aria-invalid={hayError}
                          aria-describedby={error ? "login-error" : undefined}
                        />
                        {IconoDocumento}
                      </div>
                    </div>
                    {error && <p id="login-error" role="alert" className={alertaError}>{error}</p>}
                    <Button type="submit" size="lg" fullWidth className="mt-2" disabled={enviando}>
                      {enviando ? tr("Enviando...") : tr("Enviar enlace")}
                    </Button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => { setRecuperando(false); setMensajeRecuperacion(""); setError("") }}
                  className={`${enlace} self-start text-sm`}
                >
                  ← {tr("Volver a iniciar sesión")}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="mt-9 flex flex-col gap-5">
                {/* Documento: es el usuario de todas las cuentas */}
                <div {...entrada(3)} className="login-entrada flex flex-col gap-2">
                  <label htmlFor="login-documento" className={etiqueta}>{tr("Número de documento")}</label>
                  <div className="relative">
                    <input
                      id="login-documento"
                      type="text"
                      inputMode="numeric"
                      autoComplete="username"
                      className={campo}
                      placeholder={tr("Ej. 1036 123 456")}
                      value={email}
                      maxLength={30}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-invalid={hayError}
                      aria-describedby={error ? "login-error" : undefined}
                      required
                    />
                    {IconoDocumento}
                  </div>
                </div>

                {/* Contraseña, con el enlace de recuperación en la misma fila de la etiqueta */}
                <div {...entrada(4)} className="login-entrada flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="login-clave" className={etiqueta}>{tr("Contraseña")}</label>
                    <button type="button" onClick={() => { setRecuperando(true); setError("") }} className={enlace}>
                      {tr("¿La olvidaste?")}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-clave"
                      type={showPass ? "text" : "password"}
                      autoComplete="current-password"
                      className={campo + " pr-14"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setMayusculas(e.getModifierState("CapsLock"))}
                      onBlur={() => setMayusculas(false)}
                      aria-invalid={hayError}
                      aria-describedby={[mayusculas ? "aviso-mayusculas" : "", error ? "login-error" : ""].filter(Boolean).join(" ") || undefined}
                      required
                    />
                    <svg className={icono} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                    </svg>
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      aria-label={showPass ? tr("Ocultar contraseña") : tr("Mostrar contraseña")}
                      aria-pressed={showPass}
                      className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-text-muted transition-colors hover:bg-surface-alt hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                        {showPass ? (
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                        ) : (
                          <>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          </>
                        )}
                      </svg>
                    </button>
                  </div>
                  {mayusculas && (
                    <p id="aviso-mayusculas" className="flex items-center gap-2 font-body text-xs text-amber-700 dark:text-amber-300">
                      <span aria-hidden="true">⇪</span> {tr("Bloq Mayús está activado.")}
                    </p>
                  )}
                </div>

                {error && <p id="login-error" role="alert" className={alertaError}>{error}</p>}

                <div {...entrada(5)} className="login-entrada mt-2">
                  <Button type="submit" size="lg" fullWidth className="group" disabled={enviando}>
                    <span className="inline-flex items-center gap-3">
                      {enviando ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" aria-hidden="true" />
                          {tr("Ingresando...")}
                        </>
                      ) : (
                        <>
                          {tr("Iniciar sesión")}
                          <svg className="h-[18px] w-[18px] transition-transform duration-300 group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                          </svg>
                        </>
                      )}
                    </span>
                  </Button>
                </div>
              </form>
            )}

            {/* Ayuda: no hay autorregistro, la cuenta la crea la sede */}
            <div {...entrada(6)} className="login-entrada mt-6 flex gap-3 rounded-2xl bg-surface-alt p-4">
              <svg className="mt-0.5 h-5 w-5 shrink-0 text-accent" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
              </svg>
              <p className="font-body text-sm leading-relaxed text-text-soft">
                {recuperando
                  ? tr("¿Ya no usas ese correo? Pide a la administración de tu sede que lo actualice.")
                  : tr("¿Aún no tienes cuenta? La crea la administración de tu sede cuando te matriculas.")}
              </p>
            </div>
          </div>
        </div>

        {/* Volver (móvil) y pie */}
        <div className="mt-8 lg:hidden">{volverAlSitio}</div>
        <footer className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-body text-[0.8125rem] text-text-muted lg:mt-0">
          <span>© {anio} F&amp;A Dance Company</span>
          <a href="/aviso-legal" className="rounded hover:text-text transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{tr("Aviso legal")}</a>
          <a href="/politica-de-privacidad" className="rounded hover:text-text transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{tr("Privacidad")}</a>
        </footer>
      </main>
    </div>
  )
}
