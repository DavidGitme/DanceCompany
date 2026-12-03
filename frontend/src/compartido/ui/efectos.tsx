import { useEffect, useRef, useState, type ReactNode } from "react"

/*
 * Efectos de la landing (Fase 7). Reglas comunes:
 * - El texto real está en el DOM desde el principio (SEO y lectores de pantalla).
 * - Con prefers-reduced-motion o en equipos modestos se muestra el estado final, sin animar.
 * - No cambian el tamaño de nada: CLS ≈ 0.
 * - Sin librerías: IntersectionObserver, requestAnimationFrame y CSS.
 * Úsalos con moderación: hoy hay uno de cada uno (Instructores, Sedes y foto del hero oscuro).
 */

// Momento del último scroll de la página (lo usan los carruseles para no reaccionar al puntero
// mientras la página se mueve debajo de él)
let ultimoScroll = 0
if (typeof window !== "undefined") {
  const marcar = () => { ultimoScroll = performance.now() }
  window.addEventListener("scroll", marcar, { passive: true })
  window.addEventListener("wheel", marcar, { passive: true })
}
/** Milisegundos desde el último scroll o giro de rueda. */
export const msDesdeScroll = () => performance.now() - ultimoScroll

/** true si conviene no animar: el usuario lo pidió o el equipo es modesto. */
function evitarMovimiento() {
  if (typeof window === "undefined") return true
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return true
  if ((nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2) return true
  return false
}

/** Dispara `alEntrar` una sola vez cuando el elemento entra en pantalla. */
function useAlEntrar<T extends Element>(alEntrar: () => void) {
  const ref = useRef<T | null>(null)
  const callback = useRef(alEntrar)
  callback.current = alEntrar
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          callback.current()
          io.disconnect()
        }
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

const SIGNOS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*/+=<>"

/**
 * Texto que se desordena y se resuelve letra por letra una vez, al entrar en pantalla.
 * El texto real nunca sale del DOM (SEO y lectores de pantalla): mientras anima se vuelve
 * transparente y encima se pinta la versión desordenada con un ::after (contenido CSS,
 * que no forma parte del texto de la página). Ocupa siempre el mismo ancho: CLS 0.
 */
export function ScrambleText({ texto, duracion = 900, className = "" }: { texto: string; duracion?: number; className?: string }) {
  const [mostrado, setMostrado] = useState("")
  const ref = useAlEntrar<HTMLSpanElement>(() => {
    if (evitarMovimiento()) return
    const inicio = performance.now()
    const paso = (ahora: number) => {
      const avance = Math.min(1, (ahora - inicio) / duracion)
      const fijas = Math.floor(avance * texto.length)
      setMostrado(
        avance >= 1
          ? ""
          : texto
              .split("")
              .map((c, i) => (i < fijas || c === " " ? c : SIGNOS[Math.floor(Math.random() * SIGNOS.length)]))
              .join(""),
      )
      if (avance < 1) requestAnimationFrame(paso)
    }
    requestAnimationFrame(paso)
  })

  return (
    <span ref={ref} data-mostrado={mostrado} className={`scramble ${mostrado ? "animando" : ""} ${className}`}>
      <span className="scramble-texto">{texto}</span>
    </span>
  )
}

/**
 * Texto relleno con un degradado de la marca que se "barre" mientras la sección
 * cruza la pantalla (CSS scroll-driven animation; sin soporte, queda el degradado quieto).
 * Ambos extremos del degradado cumplen contraste AA sobre el fondo de la sección.
 */
export function MaskText({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`texto-mascara ${className}`}>{children}</span>
}

/**
 * Capa de fondo que se desplaza más lento que la página (parallax).
 * Solo para fondos decorativos del hero. Usa transform translate3d (GPU) y se apaga
 * en pantallas pequeñas, con reduced-motion o en equipos modestos.
 */
export function ParallaxLayer({ children, velocidad = 0.25, className = "" }: { children: ReactNode; velocidad?: number; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || evitarMovimiento() || !window.matchMedia("(min-width: 768px)").matches) return
    let raf = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(el)
    const mover = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (!visible) return
        el.style.transform = `translate3d(0, ${Math.round(window.scrollY * velocidad)}px, 0)`
      })
    }
    window.addEventListener("scroll", mover, { passive: true })
    mover()
    return () => {
      window.removeEventListener("scroll", mover)
      cancelAnimationFrame(raf)
      io.disconnect()
      el.style.transform = ""
    }
  }, [velocidad])
  return (
    <div ref={ref} className={`will-change-transform ${className}`} aria-hidden="true">
      {children}
    </div>
  )
}
