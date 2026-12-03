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
 * - Un gesto de rueda o touchpad = una pantalla, sin bloqueos de tiempo fijo (ver alRueda).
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
     * Un gesto = una pantalla. Un solo movimiento de la rueda o del touchpad lleva a la pantalla
     * siguiente (o anterior) con un recorrido animado; no hay que girar la rueda varias veces.
     * Qué evita que se sienta trabado:
     * - No hay un bloqueo de tiempo fijo. Un "gesto" son los golpes de rueda seguidos; termina
     *   cuando hay una pausa de 160 ms. La inercia del touchpad cuenta como el mismo gesto.
     * - Un gesto nuevo durante el recorrido no se pierde: cambia el destino a la pantalla
     *   siguiente y el recorrido sigue desde donde va, sin frenar.
     * - Las pantallas más altas que la ventana (formularios) se recorren con scroll normal y al
     *   llegar a su borde el siguiente gesto salta a la pantalla vecina.
     * Teclado y barra de scroll quedan como siempre; al soltarlos a medio camino, un imán acomoda.
     * Sin nada de esto con prefers-reduced-motion o fuera de escritorio.
     */
    let animacion = 0
    let animando = false
    let destinoActual: number | null = null
    let ultimaRueda = 0
    let gestoUsado = false
    let ultimoGolpe = 0
    let progreso = 1
    const facil = (x: number) => 1 - Math.pow(1 - x, 4) // arranca rápido y se posa suave
    const irSuave = (destinoY: number) => {
      const desde = window.scrollY
      const distancia = destinoY - desde
      if (Math.abs(distancia) < 2) return
      const duracion = Math.min(650, Math.max(420, Math.abs(distancia) * 0.5))
      const inicio = performance.now()
      destinoActual = destinoY
      animando = true
      cancelAnimationFrame(animacion)
      const paso = (ahora: number) => {
        const x = Math.min(1, (ahora - inicio) / duracion)
        progreso = x
        window.scrollTo({ top: desde + distancia * facil(x), behavior: "instant" as ScrollBehavior })
        if (x < 1) animacion = requestAnimationFrame(paso)
        else { animando = false; destinoActual = null }
      }
      animacion = requestAnimationFrame(paso)
    }
    // Tramo donde está (o hacia donde va) la página
    const tramoEn = (y: number) => tramos.findIndex((t) => y >= t.inicio - 2 && y < t.fin - 2)
    const alRueda = (e: WheelEvent) => {
      if (!raiz.classList.contains("pantallas-activas") || movimiento.matches || e.ctrlKey) return
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || Math.abs(e.deltaY) < 1) return
      // Menús abiertos, diálogos y listas con scroll propio se mueven solos
      if ((e.target as Element | null)?.closest?.("[data-scroll-propio], [role='dialog'], [role='menu']")) return
      const ahora = performance.now()
      const golpe = Math.abs(e.deltaY)
      const nuevoGesto = ahora - ultimaRueda > 160
      ultimaRueda = ahora
      if (nuevoGesto) gestoUsado = false
      /*
       * Rueda de mouse girando sin parar: cada "clic" de la rueda trae el mismo delta grande
       * (100, 120…). Si el recorrido ya va por la mitad, ese clic encadena la pantalla siguiente,
       * así no hay que soltar la rueda para seguir bajando o subiendo. La inercia del touchpad
       * trae deltas que bajan poco a poco, y esos no encadenan.
       */
      const clicDeRueda = golpe >= 50 && Math.abs(golpe - ultimoGolpe) < 1
      ultimoGolpe = golpe
      if (gestoUsado && clicDeRueda && (!animando || progreso > 0.5)) gestoUsado = false

      const y = destinoActual ?? window.scrollY
      const i = tramoEn(y)
      if (i === -1) return
      const actual = tramos[i]
      const abajo = e.deltaY > 0
      let destinoY: number | null = null
      /*
       * Pantallas libres (formularios más altos que la ventana): si su borde está a menos de una
       * pantalla, un gesto lleva hasta el borde; si falta más, se recorren con scroll normal.
       * Así nunca hay que dar varios golpes para atravesar un tramo corto.
       */
      if (abajo) {
        const restante = actual.fin - alto - y
        if (!actual.fija && restante > 2) {
          if (restante <= alto * 0.9) destinoY = actual.fin - alto
          else if (!animando) return
        } else if (i + 1 < tramos.length) destinoY = tramos[i + 1].inicio
      } else {
        const restante = y - actual.inicio
        if (!actual.fija && restante > 2) {
          if (restante <= alto * 0.9) destinoY = actual.inicio
          else if (!animando) return
        } else if (actual.fija && restante > 2) destinoY = actual.inicio
        else if (i > 0) destinoY = tramos[i - 1].fija ? tramos[i - 1].inicio : Math.max(tramos[i - 1].inicio, tramos[i - 1].fin - alto)
      }
      if (destinoY === null) {
        // Mientras corre un recorrido, la rueda no empuja la página por su cuenta (evita tirones)
        if (animando) e.preventDefault()
        return // último tramo: el pie de página baja con scroll normal
      }
      e.preventDefault()
      // Cada gesto cuenta una sola vez (la inercia del touchpad no salta más pantallas)
      if (gestoUsado) return
      gestoUsado = true
      irSuave(Math.round(destinoY))
    }
    window.addEventListener("wheel", alRueda, { passive: false })

    /*
     * Imán: con teclado o barra de scroll, si quedaste a medio camino entre dos pantallas fijas,
     * se acomoda a la más cercana con el scroll suave nativo.
     */
    let espera = 0
    let acomodando = false
    const acomodar = () => {
      if (animando || acomodando || movimiento.matches || !raiz.classList.contains("pantallas-activas")) return
      const y = window.scrollY
      const i = tramoEn(y)
      if (i === -1) return
      const actual = tramos[i]
      const siguiente = tramos[i + 1]
      if (!actual.fija || !siguiente) return
      const avance = (y - actual.inicio) / alto
      if (avance < 0.02 || avance > 0.98) return
      acomodando = true
      irSuave(Math.round(avance < 0.5 ? actual.inicio : siguiente.inicio))
      window.setTimeout(() => { acomodando = false }, 950)
    }
    const alScroll = () => {
      pintar()
      window.clearTimeout(espera)
      espera = window.setTimeout(acomodar, 160)
    }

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
