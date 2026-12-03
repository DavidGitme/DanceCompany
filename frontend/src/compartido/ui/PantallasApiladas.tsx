import { Children, useEffect, useRef, type ReactNode } from "react"

/*
 * Pantallas apiladas ("card stack" con scroll): cada sección ocupa la pantalla y se queda fija
 * arriba mientras la siguiente la tapa. La de atrás se encoge un poco y se oscurece; la que entra
 * sube como una tarjeta con las esquinas redondeadas y su contenido llega con un leve desfase.
 *
 * Por qué ya no se traba (versión anterior: filtros, clip-path y rueda bloqueada):
 * - Solo se animan transform y opacity, escritos directo en los elementos que se mueven: el
 *   navegador los resuelve en la GPU sin recalcular estilos ni repintar. El oscurecido es una
 *   capa encima (opacity), no un filter sobre toda la sección.
 * - Las posiciones se miden una vez (al cargar y al cambiar el tamaño). En cada scroll solo se
 *   hace aritmética con window.scrollY: ninguna lectura de layout por cuadro.
 * - Solo se escriben variables en las dos pantallas que están en transición, y solo si cambian.
 * - La rueda y el touchpad nunca se bloquean: scroll nativo y, al soltar, acomodo a la pantalla
 *   más cercana en la dirección del movimiento (ver acomodar).
 *
 * Reglas para no cortar contenido:
 * - Solo en escritorio (≥ 1024 px de ancho y ≥ 680 px de alto). En móvil, scroll normal.
 * - Una sección se fija solo si cabe en la pantalla; si es más alta (o es un formulario marcado
 *   con `libre`), sigue con scroll normal y simplemente tapa a la anterior.
 * - Con prefers-reduced-motion no hay encogido, oscurecido ni imán.
 */

const ESCRITORIO = "(min-width: 1024px) and (min-height: 680px)"

export function Pantalla({ children, libre = false }: { children: ReactNode; libre?: boolean }) {
  return (
    <div className="pantalla" data-libre={libre || undefined}>
      {children}
      <span className="pantalla-sombra" aria-hidden="true" />
    </div>
  )
}

type Tramo = { el: HTMLElement; inicio: number; fin: number; fija: boolean }

export default function PantallasApiladas({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const raiz = ref.current
    if (!raiz) return
    const consulta = window.matchMedia(ESCRITORIO)
    const movimiento = window.matchMedia("(prefers-reduced-motion: reduce)")
    const pantallas = () => [...raiz.querySelectorAll<HTMLElement>(":scope > .pantalla")]
    let tramos: Tramo[] = []
    let alto = window.innerHeight
    let raf = 0
    /*
     * Se escribe transform y opacity directo en los elementos que se mueven (no variables CSS en
     * la pantalla: una variable se hereda y obliga a recalcular el estilo de toda la sección).
     * Solo se toca el estilo si el valor cambió.
     */
    const escritos = new WeakMap<HTMLElement, string>()
    const poner = (el: Element | null | undefined, prop: "transform" | "opacity" | "visibility", valor: string) => {
      if (!(el instanceof HTMLElement) || escritos.get(el) === prop + valor) return
      escritos.set(el, prop + valor)
      el.style[prop] = valor
    }
    const escribir = (el: HTMLElement, cubierta: number, entrada: number) => {
      const seccion = el.firstElementChild
      // La de atrás retrocede un poco y se apaga con una capa encima
      poner(seccion, "transform", cubierta > 0 ? `translate3d(0, ${(cubierta * -2.5).toFixed(2)}%, 0) scale(${(1 - cubierta * 0.06).toFixed(4)})` : "")
      poner(el.querySelector(":scope > .pantalla-sombra"), "opacity", (cubierta * 0.6).toFixed(3))
      // Tapada del todo: el navegador deja de dibujarla (menos trabajo en cada cuadro)
      poner(seccion, "visibility", cubierta >= 1 ? "hidden" : "")
      // El contenido de la que entra llega con un leve desfase
      const desfase = entrada < 1 ? `translate3d(0, ${((1 - entrada) * 7).toFixed(2)}vh, 0)` : ""
      if (seccion) for (const hijo of seccion.children) if (!hijo.classList.contains("absolute")) poner(hijo, "transform", desfase)
    }

    /*
     * Alto real del contenido de una sección. No se usa scrollHeight porque cuenta el desplazamiento
     * de los elementos que aún no han hecho su entrada (Reveal los baja unos px con transform).
     */
    const altoNatural = (seccion: HTMLElement) => {
      let fondo = 0
      for (const hijo of seccion.children) {
        if (!(hijo instanceof HTMLElement) || getComputedStyle(hijo).position === "absolute") continue
        fondo = Math.max(fondo, hijo.offsetTop + hijo.offsetHeight)
      }
      return fondo + parseFloat(getComputedStyle(seccion).paddingBottom || "0")
    }

    // Decide cuáles se fijan (las que caben en la pantalla) y guarda dónde empieza cada una
    const medir = () => {
      const activo = consulta.matches
      raiz.classList.toggle("pantallas-activas", activo)
      alto = window.innerHeight
      const lista = pantallas()
      lista.forEach((p) => {
        const contenido = p.firstElementChild as HTMLElement | null
        const cabe = !!contenido && altoNatural(contenido) <= alto + 2
        p.classList.toggle("pantalla-fija", activo && cabe && !p.dataset.libre)
      })
      // sticky no cambia la altura que ocupa cada pantalla: el inicio es la suma de las anteriores
      let inicio = raiz.getBoundingClientRect().top + window.scrollY
      tramos = lista.map((el) => {
        const t = { el, inicio, fin: inicio + el.offsetHeight, fija: el.classList.contains("pantalla-fija") }
        inicio = t.fin
        return t
      })
      pintar()
    }

    // En cada scroll: solo aritmética con scrollY
    const pintar = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        const activo = raiz.classList.contains("pantallas-activas") && !movimiento.matches
        tramos.forEach((t, i) => {
          const siguiente = tramos[i + 1]
          // entrada: cuánto ha subido esta pantalla (0 = aún abajo, 1 = ya llegó arriba)
          const entrada = i === 0 ? 1 : Math.min(1, Math.max(0, 1 - (t.inicio - y) / alto))
          // cubierta: cuánto la tapa la siguiente (solo si está fija)
          const cubierta = activo && t.fija && siguiente ? Math.min(1, Math.max(0, (y + alto - siguiente.inicio) / alto)) : 0
          escribir(t.el, cubierta, activo ? entrada : 1)
        })
      })
    }

    /*
     * Scroll 100 % nativo + acomodo al soltar.
     * La rueda y el touchpad nunca se bloquean (nada de preventDefault): la página se mueve
     * exactamente como el usuario la empuja, hacia abajo o hacia arriba, tanto como quiera.
     * Cuando el scroll se detiene (evento scrollend, o 120 ms sin moverse), si quedó a medio
     * camino entre dos pantallas fijas, se acomoda sola hacia donde iba:
     *   - bajando: con pasar un 6 % de la pantalla (un clic de rueda) ya va a la siguiente;
     *   - subiendo: igual, hacia la anterior.
     * Si el usuario vuelve a mover la rueda o el dedo durante el acomodo, se cancela al instante.
     * Las pantallas libres (formularios más altos que la ventana) no se acomodan por dentro.
     */
    let animacion = 0
    let animando = false
    let finAnimacion = 0
    let ultimaY = window.scrollY
    let direccion = 0 // 1 bajando, -1 subiendo
    const facil = (x: number) => 1 - Math.pow(1 - x, 3)
    const irSuave = (destinoY: number) => {
      const desde = window.scrollY
      const distancia = destinoY - desde
      if (Math.abs(distancia) < 2) return
      const duracion = Math.min(560, Math.max(280, Math.abs(distancia) * 0.6))
      const inicio = performance.now()
      animando = true
      cancelAnimationFrame(animacion)
      const paso = (ahora: number) => {
        if (!animando) return
        const x = Math.min(1, (ahora - inicio) / duracion)
        window.scrollTo({ top: desde + distancia * facil(x), behavior: "instant" as ScrollBehavior })
        if (x < 1) animacion = requestAnimationFrame(paso)
        else { animando = false; finAnimacion = performance.now() }
      }
      animacion = requestAnimationFrame(paso)
    }
    // El usuario retoma el control: se suelta el acomodo de inmediato
    const soltar = () => {
      if (!animando) return
      animando = false
      cancelAnimationFrame(animacion)
    }
    const tramoEn = (y: number) => tramos.findIndex((t) => y >= t.inicio - 2 && y < t.fin - 2)

    const acomodar = () => {
      if (animando || performance.now() - finAnimacion < 120) return
      if (movimiento.matches || !raiz.classList.contains("pantallas-activas")) return
      const y = window.scrollY
      const i = tramoEn(y)
      if (i === -1) return
      const actual = tramos[i]
      const siguiente = tramos[i + 1]
      // Dentro de una pantalla fija que la siguiente está tapando a medias
      if (!actual.fija || !siguiente) return
      const avance = (y - actual.inicio) / (siguiente.inicio - actual.inicio)
      if (avance < 0.01 || avance > 0.99) return
      const umbral = 0.06
      const haciaSiguiente = direccion >= 0 ? avance > umbral : avance > 1 - umbral
      irSuave(Math.round(haciaSiguiente ? siguiente.inicio : actual.inicio))
    }

    let espera = 0
    const conScrollend = "onscrollend" in window
    const alScroll = () => {
      pintar()
      const y = window.scrollY
      if (!animando && Math.abs(y - ultimaY) > 0.5) direccion = y > ultimaY ? 1 : -1
      ultimaY = y
      // Sin scrollend (Safari viejo): se espera a que pase un momento sin moverse
      if (!conScrollend) {
        window.clearTimeout(espera)
        espera = window.setTimeout(acomodar, 150)
      }
    }
    // Un respiro corto tras scrollend: algunos equipos lo disparan entre golpe y golpe de la rueda
    // o del touchpad; si llega otro movimiento antes, no se acomoda todavía
    const alTerminar = () => {
      window.clearTimeout(espera)
      espera = window.setTimeout(acomodar, 90)
    }
    const alRueda = () => {
      soltar()
      window.clearTimeout(espera)
    }
    window.addEventListener("wheel", alRueda, { passive: true })
    window.addEventListener("touchstart", soltar, { passive: true })
    window.addEventListener("keydown", soltar)
    window.addEventListener("scrollend", alTerminar)

    /*
     * Saltos a secciones (#sedes, #planes...). Con position: sticky el navegador calcula mal a
     * dónde ir, así que la posición real sale de los tramos medidos.
     */
    const destino = (el: Element): number | null => {
      if (!raiz.classList.contains("pantallas-activas")) return null
      const pantalla = el.closest<HTMLElement>(".pantalla")
      const tramo = tramos.find((t) => t.el === pantalla)
      if (!pantalla || !tramo) return null
      let top = tramo.inicio
      if (el !== pantalla && el !== pantalla.firstElementChild) {
        top += el.getBoundingClientRect().top - pantalla.getBoundingClientRect().top
      }
      return Math.round(top)
    }
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (opciones?: boolean | ScrollIntoViewOptions) {
      const top = destino(this)
      if (top === null) return original.call(this, opciones)
      const suave = typeof opciones === "object" && opciones?.behavior === "smooth"
      if (suave) irSuave(top)
      else window.scrollTo({ top, behavior: "instant" as ScrollBehavior })
    }
    // Enlaces normales con href="#seccion" (pie de página)
    const alClic = (e: MouseEvent) => {
      const enlace = (e.target as Element | null)?.closest?.('a[href^="#"]')
      const id = enlace?.getAttribute("href")?.slice(1)
      const objetivo = id ? document.getElementById(id) : null
      if (!objetivo || destino(objetivo) === null) return
      e.preventDefault()
      objetivo.scrollIntoView({ behavior: "smooth" })
      history.pushState(null, "", `#${id}`)
    }
    document.addEventListener("click", alClic)

    // Las secciones cambian de alto al cargar datos (planes, sedes): se vuelve a medir
    let medirRaf = 0
    const remedir = () => { cancelAnimationFrame(medirRaf); medirRaf = requestAnimationFrame(medir) }
    const observador = new ResizeObserver(remedir)
    pantallas().forEach((p) => p.firstElementChild && observador.observe(p.firstElementChild))

    medir()
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    window.addEventListener("scroll", alScroll, { passive: true })
    window.addEventListener("resize", remedir)
    consulta.addEventListener("change", remedir)
    movimiento.addEventListener("change", pintar)
    return () => {
      Element.prototype.scrollIntoView = original
      document.removeEventListener("click", alClic)
      cancelAnimationFrame(raf)
      cancelAnimationFrame(medirRaf)
      window.clearTimeout(espera)
      observador.disconnect()
      window.removeEventListener("scroll", alScroll)
      window.removeEventListener("wheel", alRueda)
      window.removeEventListener("touchstart", soltar)
      window.removeEventListener("keydown", soltar)
      window.removeEventListener("scrollend", alTerminar)
      cancelAnimationFrame(animacion)
      window.removeEventListener("resize", remedir)
      consulta.removeEventListener("change", remedir)
      movimiento.removeEventListener("change", pintar)
    }
  }, [])

  return (
    <div ref={ref} className="pantallas">
      {Children.toArray(children)}
    </div>
  )
}
