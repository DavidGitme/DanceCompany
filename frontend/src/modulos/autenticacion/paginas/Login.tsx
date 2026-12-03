import { tr } from "@/nucleo/i18n/IdiomaContext"
import { useRef, useState, type PointerEvent as EventoPuntero } from "react"
import logoFna from "@/recursos/logo-fna.webp"
import Button from "@/compartido/ui/Button"
import { useAuth } from "@/nucleo/auth/useAuth"
import type { UsuarioSesion } from "../dtos/autenticacionDto"
import { autenticacionServicio } from "../servicios/autenticacionServicio"

// Retrato de Unsplash (provisional hasta tener fotos propias de la academia)
const FOTO_LOGIN = "https://images.unsplash.com/photo-1574022597485-46926298c9f9?w=1400&h=1800&fit=crop&auto=format"

interface LoginProps {
  onBack: () => void
  onLogin?: (usuario: UsuarioSesion) => void
}

export default function Login({ onBack, onLogin }: LoginProps) {
  const { iniciarSesion } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState("")
  const [enviando, setEnviando] = useState(false)
  // "¿Olvidaste tu contraseña?" se resuelve en la misma tarjeta
  const [recuperando, setRecuperando] = useState(false)
  const [mensajeRecuperacion, setMensajeRecuperacion] = useState("")
  const [mayusculas, setMayusculas] = useState(false)
  const escena = useRef<HTMLDivElement>(null)

  // Brillo que sigue al cursor sobre la foto (solo mouse)
  const moverBrillo = (e: EventoPuntero<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !escena.current) return
    const r = escena.current.getBoundingClientRect()
    escena.current.style.setProperty("--lx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
    escena.current.style.setProperty("--ly", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
  }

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

  // Campo con ícono a la izquierda y etiqueta que flota al escribir (peer + placeholder-shown)
  const campo = "peer w-full rounded-2xl border border-border bg-surface/70 pl-12 pr-4 pt-6 pb-2.5 font-body text-base text-text placeholder-transparent shadow-sm shadow-purple-950/5 backdrop-blur transition-[border-color,box-shadow] duration-200 hover:border-accent/50 focus:outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
  const etiquetaFlotante = "pointer-events-none absolute left-12 top-1/2 -translate-y-1/2 font-body text-sm text-text-muted transition-all duration-200 peer-focus:top-3.5 peer-focus:translate-y-0 peer-focus:font-condensed peer-focus:text-[0.68rem] peer-focus:uppercase peer-focus:tracking-[0.18em] peer-focus:text-accent peer-[:not(:placeholder-shown)]:top-3.5 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:font-condensed peer-[:not(:placeholder-shown)]:text-[0.68rem] peer-[:not(:placeholder-shown)]:uppercase peer-[:not(:placeholder-shown)]:tracking-[0.18em]"
  const icono = "pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted transition-colors peer-focus:text-accent"
  const enlaceClass =
    "font-body text-sm text-accent underline-offset-4 hover:underline hover:text-accent-strong transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
  const alerta = "rounded-2xl border px-4 py-3 font-body text-sm"

  const IconoDocumento = (
    <svg className={icono} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Zm6-10.125a1.875 1.875 0 1 1-3.75 0 1.875 1.875 0 0 1 3.75 0Zm1.294 6.336a6.721 6.721 0 0 1-3.17.789 6.721 6.721 0 0 1-3.168-.789 3.376 3.376 0 0 1 6.338 0Z" />
    </svg>
  )

  return (
    <div ref={escena} onPointerMove={moverBrillo} className="relative min-h-dvh overflow-hidden bg-page text-text">
      {/* Fondo: foto a pantalla completa con zoom lento, duotono violeta y brillo que sigue al cursor */}
      <div className="login-escena absolute inset-0" aria-hidden="true">
        <img src={FOTO_LOGIN} alt="" className="login-foto absolute inset-0 h-full w-full object-cover object-[60%_25%] grayscale contrast-125" />
        <div className="login-tinte absolute inset-0" />
        <div className="login-sombra absolute inset-0" />
        <div className="login-brillo absolute inset-0" />
        <div className="absolute inset-0 grid-lines opacity-20" />
      </div>

      <div className="relative z-10 grid min-h-dvh gap-10 p-3 sm:p-5 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:p-[clamp(0.5rem,1.5dvh,1rem)]">
      {/* Panel de vidrio con el formulario: es lo prioritario en todos los tamaños */}
      <div className="login-vidrio login-entrada relative flex min-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-[2rem] px-6 py-[clamp(0.5rem,2dvh,1.25rem)] sm:min-h-[calc(100dvh-2.5rem)] sm:px-10 lg:min-h-0">

        <header className="relative flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="group flex min-h-11 items-center gap-3 rounded font-condensed text-sm uppercase tracking-[0.2em] text-text-soft transition-colors hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full border border-border transition-all duration-300 group-hover:-translate-x-1 group-hover:border-accent" aria-hidden="true">←</span>
            <span className="hidden sm:inline">{tr("Volver al inicio")}</span>
            <span className="sm:hidden">{tr("Volver")}</span>
          </button>
          <img
            src={logoFna}
            alt={tr("F&A Dance Company")}
            width={40}
            height={40}
            className="h-10 w-auto object-contain brightness-0 opacity-85 dark:brightness-100 dark:opacity-100"
          />
        </header>

        <div className="relative flex flex-1 items-center justify-center py-[clamp(1rem,3.5dvh,2.5rem)]">
          <div className="w-full max-w-[26rem]">
            <span className="login-entrada inline-flex items-center gap-3 font-condensed text-xs font-semibold uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-8 bg-accent" aria-hidden="true" />
              {recuperando ? tr("Recuperar acceso") : tr("Portal F&A")}
            </span>
            <h1 className="login-entrada mt-5 font-display text-[clamp(2.5rem,min(7vw,8.5dvh),4.75rem)] uppercase leading-[0.9] text-text" style={{ animationDelay: "80ms" }}>
              {recuperando ? tr("¿Olvidaste tu clave?") : (
                <>
                  {tr("Bienvenido")}
                  <br />
                  <span className="text-blush">{tr("de vuelta")}</span>
                </>
              )}
            </h1>
            <p className="login-entrada mt-4 mb-[clamp(1.25rem,4.5dvh,2.5rem)] max-w-sm font-body text-base text-text-soft" style={{ animationDelay: "160ms" }}>
              {recuperando
                ? tr("Te enviaremos un enlace al correo registrado en tu cuenta.")
                : tr("Entra con tu número de documento para ver tus clases, horarios y pagos.")}
            </p>

            {recuperando ? (
              <form onSubmit={solicitarRecuperacion} className="login-entrada flex flex-col gap-4" style={{ animationDelay: "240ms" }} noValidate>
                {mensajeRecuperacion ? (
                  <p role="status" className={`${alerta} border-emerald-600/30 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200`}>
                    {mensajeRecuperacion}
                  </p>
                ) : (
                  <>
                    <div className="relative">
                      <input
                        id="recuperar-documento"
                        type="text"
                        inputMode="numeric"
                        autoComplete="username"
                        className={campo}
                        placeholder={tr("Número de documento")}
                        value={email}
                        maxLength={20}
                        onChange={(e) => setEmail(e.target.value)}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? "login-error" : undefined}
                      />
                      <label htmlFor="recuperar-documento" className={etiquetaFlotante}>{tr("Número de documento")}</label>
                      {IconoDocumento}
                    </div>
                    <Button type="submit" size="lg" fullWidth className="mt-2" disabled={enviando}>
                      {enviando ? tr("Enviando...") : tr("Enviar enlace")}
                    </Button>
                  </>
                )}
                {error && (
                  <p id="login-error" role="alert" className={`${alerta} border-red-600/30 bg-red-600/10 text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200`}>
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => { setRecuperando(false); setMensajeRecuperacion(""); setError("") }}
                  className={`${enlaceClass} self-start`}
                >
                  ← {tr("Volver a iniciar sesión")}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="login-entrada flex flex-col gap-4" style={{ animationDelay: "240ms" }}>
                {/* Documento: es el usuario de todas las cuentas */}
                <div className="relative">
                  <input
                    id="login-documento"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    className={campo}
                    placeholder={tr("Número de documento")}
                    value={email}
                    maxLength={30}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <label htmlFor="login-documento" className={etiquetaFlotante}>{tr("Número de documento")}</label>
                  {IconoDocumento}
                </div>

                {/* Contraseña */}
                <div>
                  <div className="relative">
                    <input
                      id="login-clave"
                      type={showPass ? "text" : "password"}
                      autoComplete="current-password"
                      className={campo + " pr-14"}
                      placeholder={tr("Contraseña")}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setMayusculas(e.getModifierState("CapsLock"))}
                      onBlur={() => setMayusculas(false)}
                      aria-describedby={mayusculas ? "aviso-mayusculas" : undefined}
                      required
                    />
                    <label htmlFor="login-clave" className={etiquetaFlotante}>{tr("Contraseña")}</label>
                    <svg className={icono} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                    </svg>
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      aria-label={showPass ? tr("Ocultar contraseña") : tr("Mostrar contraseña")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full text-text-muted hover:bg-surface-alt hover:text-accent transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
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
                    <p id="aviso-mayusculas" className="mt-2 flex items-center gap-2 font-body text-xs text-amber-700 dark:text-amber-300">
                      <span aria-hidden="true">⇪</span> {tr("Bloq Mayús está activado.")}
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  <button type="button" onClick={() => { setRecuperando(true); setError("") }} className={enlaceClass}>
                    {tr("¿Olvidaste tu contraseña?")}
                  </button>
                </div>

                <Button type="submit" size="lg" fullWidth className="group mt-1" disabled={enviando}>
                  <span className="inline-flex items-center gap-3">
                    {enviando ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" aria-hidden="true" />
                        {tr("Ingresando...")}
                      </>
                    ) : (
                      <>
                        {tr("Iniciar sesión")}
                        <span className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true">→</span>
                      </>
                    )}
                  </span>
                </Button>
                {error && (
                  <p role="alert" className={`${alerta} border-red-600/30 bg-red-600/10 text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200`}>
                    {error}
                  </p>
                )}

                {/* Quién entra aquí y cómo se obtiene la cuenta */}
                <div className="mt-[clamp(1rem,3dvh,1.5rem)] border-t border-border pt-[clamp(1rem,3dvh,1.5rem)]">
                  <ul className="flex flex-wrap gap-1.5 [@media(max-height:800px)]:hidden" aria-label={tr("Quién usa el portal")}>
                    {["Estudiantes", "Instructores", "Administración"].map((r) => (
                      <li key={r} className="rounded-full border border-border px-2.5 py-1 font-condensed text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-text-soft">
                        {tr(r)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 font-body text-sm text-text-muted [@media(max-height:820px)]:hidden">
                    {tr("¿No tienes cuenta? La academia la crea cuando te inscribes en tu sede.")}
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>

        <footer className="relative flex items-center gap-2 font-body text-xs text-text-muted">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
          </svg>
          {tr("Conexión cifrada. Tu clave nunca se guarda en texto plano.")}
        </footer>
      </div>

        {/* Lado derecho (escritorio): sello que gira, columna de estilos y lema */}
        <aside className="relative hidden lg:block" aria-hidden="true">
          <svg viewBox="0 0 200 200" className="login-sello absolute right-16 top-4 h-36 w-36 text-white/70 xl:right-24">
            <defs><path id="login-circulo" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" /></defs>
            <text className="fill-current font-condensed text-[15px] font-semibold uppercase tracking-[0.35em]">
              <textPath href="#login-circulo">F&amp;A Dance Company · Portal · Bello · Copacabana ·</textPath>
            </text>
            <circle cx="100" cy="100" r="30" className="fill-none stroke-current" strokeWidth="1" />
            <text x="100" y="108" textAnchor="middle" className="fill-current font-display text-[26px]">F&amp;A</text>
          </svg>
        {/* Columna de estilos que corre en vertical */}
        <div className="absolute inset-y-0 right-0 w-10 overflow-hidden [mask-image:linear-gradient(transparent,black_20%,black_80%,transparent)]">
          <div className="login-columna flex flex-col gap-8 font-condensed text-sm font-semibold uppercase tracking-[0.4em] text-white/45 [writing-mode:vertical-rl]">
            {[0, 1].map((k) => (
              <span key={k} className="whitespace-nowrap">Hip Hop · Breaking · Popping · Locking · New Style · Krump · Freestyle ·</span>
            ))}
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 pb-[clamp(1rem,4dvh,3rem)] pr-16">
          <p className="font-display text-[clamp(3.5rem,min(7vw,12dvh),7.5rem)] uppercase leading-[0.86] text-white">
            <span className="login-palabra block">{tr("BAILA.")}</span>
            <span className="login-palabra block text-purple-100/75" style={{ animationDelay: "140ms" }}>{tr("CRECE.")}</span>
            <span className="login-palabra block" style={{ animationDelay: "280ms" }}>{tr("REGRESA.")}</span>
          </p>
          <ol className="mt-[clamp(1.25rem,4dvh,2.5rem)] grid max-w-xl grid-cols-3 gap-6 border-t border-white/20 pt-6">
            {["Tus horarios", "Tu progreso", "Tus pagos"].map((txt, i) => (
              <li key={txt} className="font-body text-sm text-white/80">
                <span className="block font-condensed text-xs tracking-[0.2em] text-white/50">({String(i + 1).padStart(2, "0")})</span>
                {tr(txt)}
              </li>
            ))}
          </ol>
        </div>
        </aside>
      </div>

    </div>
  )
}
