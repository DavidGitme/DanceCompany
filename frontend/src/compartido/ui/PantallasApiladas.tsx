import { Children, useEffect, useRef, type ReactNode } from "react"

/*
 * Pantallas apiladas ("card stack" con scroll): cada sección ocupa la pantalla y se queda fija
 * arriba mientras la siguiente la tapa. Las entradas se intercalan (TRANSICIONES): una sube con el
 * borde en arco, otra baja como cortina, otra entra desde un lado o se abre en círculo. La de atrás
 * se inclina hacia el fondo, se encoge y pierde color, como un escenario que se apaga.
 *
 * Reglas para que nunca se corte contenido ni se "secuestre" el scroll:
 * - Solo en escritorio (≥ 1024 px de ancho y ≥ 680 px de alto). En móvil, scroll normal.
 * - Una sección se fija solo si su contenido cabe en la pantalla; si es más alta (o es un
 *   formulario marcado con `libre`), sigue con scroll normal y simplemente tapa a la anterior.
 * - Con prefers-reduced-motion no hay encogido ni oscurecido (las secciones igual se apilan,
 *   porque eso no anima nada por sí solo).
 * - Sin librerías: position: sticky + una variable CSS (--cubierta, de 0 a 1) que se calcula
 *   en un solo requestAnimationFrame por scroll.
 */

const ESCRITORIO = "(min-width: 1024px) and (min-height: 680px)"
// Orden en que se intercalan las entradas (la primera pantalla no tiene entrada)
const TRANSICIONES = ["arriba", "izquierda", "abajo", "circulo", "derecha"]

export function Pantalla({ children, libre = false }: { children: ReactNode; libre?: boolean }) {
  return (
    <div className="pantalla" data-libre={libre || undefined}>
      {children}
    </div>
  )
}

export default function PantallasApiladas({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const raiz = ref.current
    if (!raiz) return
    const consulta = window.matchMedia(ESCRITORIO)
    const pantallas = () => [...raiz.querySelectorAll<HTMLElement>(":scope > .pantalla")]
    let raf = 0

    // Decide cuáles se fijan: las que caben en el alto de la ventana
    const medir = () => {
      const activo = consulta.matches
      raiz.classList.toggle("pantallas-activas", activo)
      let n = 0
      pantallas().forEach((p, i) => {
        const contenido = p.firstElementChild as HTMLElement | null
        const cabe = !!contenido && contenido.scrollHeight <= window.innerHeight + 2
        const fija = activo && cabe && !p.dataset.libre
        p.classList.toggle("pantalla-fija", fija)
        // Las que no se fijan (más altas que la pantalla) entran con el scroll normal
        if (i === 0) delete p.dataset.transicion
        else p.dataset.transicion = fija ? TRANSICIONES[n++ % TRANSICIONES.length] : "abajo"
      })
      pintar()
    }

    // --cubierta: cuánto la tapa la siguiente (0 = nada, 1 = completamente)
    const pintar = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const lista = pantallas()
        const alto = window.innerHeight
        lista.forEach((p, i) => {
          // --entrada: cuánto ha subido esta pantalla (0 = aún abajo, 1 = ya llegó arriba)
          const propia = p.getBoundingClientRect().top
          p.style.setProperty("--entrada", Math.min(1, Math.max(0, 1 - propia / alto)).toFixed(3))
          // --subida: cuánto le falta para llegar arriba (px); las cortinas lo usan para quedarse quietas
          p.style.setProperty("--subida", Math.min(alto, Math.max(0, propia)).toFixed(1))
          const siguiente = lista[i + 1]
          if (!p.classList.contains("pantalla-fija") || !siguiente) {
            p.style.removeProperty("--cubierta")
            return
          }
          const tope = siguiente.getBoundingClientRect().top
          const cubierta = Math.min(1, Math.max(0, (alto - tope) / alto))
          p.style.setProperty("--cubierta", cubierta.toFixed(3))
        })
      })
    }

    /*
     * Saltos a secciones (#sedes, #planes...). Con position: sticky el navegador calcula mal a
     * dónde ir, así que la posición real se obtiene sumando la altura de las pantallas anteriores
     * (sticky no cambia la altura que ocupan en la página).
     */
    const destino = (el: Element): number | null => {
      if (!raiz.classList.contains("pantallas-activas")) return null
      const pantalla = el.closest<HTMLElement>(".pantalla")
      if (!pantalla || pantalla.parentElement !== raiz) return null
      let top = raiz.getBoundingClientRect().top + window.scrollY
      for (const p of pantallas()) {
        if (p === pantalla) break
        top += p.offsetHeight
      }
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
      window.scrollTo({ top, behavior: suave ? "smooth" : "auto" })
    }
    // Enlaces normales con href="#seccion" (pie de página, "saltar al contenido" queda igual)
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
    const observador = new ResizeObserver(() => medir())
    pantallas().forEach((p) => p.firstElementChild && observador.observe(p.firstElementChild))

    medir()
    // Si la página abre con #seccion en la URL, ir a la posición correcta
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    window.addEventListener("scroll", pintar, { passive: true })
    window.addEventListener("resize", medir)
    consulta.addEventListener("change", medir)
    return () => {
      Element.prototype.scrollIntoView = original
      document.removeEventListener("click", alClic)
      cancelAnimationFrame(raf)
      observador.disconnect()
      window.removeEventListener("scroll", pintar)
      window.removeEventListener("resize", medir)
      consulta.removeEventListener("change", medir)
    }
  }, [])

  return (
    <div ref={ref} className="pantallas">
      {Children.toArray(children)}
    </div>
  )
}
