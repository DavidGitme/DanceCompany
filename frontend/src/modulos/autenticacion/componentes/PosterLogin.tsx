import bailarina from "@/recursos/hero-bailarina.webp"
import { tr } from "@/nucleo/i18n/IdiomaContext"

/*
 * Póster animado del inicio de sesión (columna derecha en escritorio).
 * Un marco tipo boleto con muescas arriba y abajo; adentro, la bailarina de la marca sale del
 * recuadro como en un afiche. Alrededor, piezas que se mueven a ritmo lento: un vinilo que gira,
 * un ecualizador, notas que suben, destellos y el sello de la academia girando.
 * Todo es decorativo (aria-hidden) y se queda quieto con prefers-reduced-motion.
 * Solo transform y opacity: no repinta nada mientras se escribe en el formulario.
 */

function Destello({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`poster-destello ${className}`} aria-hidden="true">
      <path d="M12 0c.7 6.2 5.8 11.3 12 12-6.2.7-11.3 5.8-12 12-.7-6.2-5.8-11.3-12-12C6.2 11.3 11.3 6.2 12 0Z" fill="currentColor" />
    </svg>
  )
}

function Nota({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`poster-nota ${className}`} aria-hidden="true">
      <path d="M9 17.5a3 3 0 1 1-2-2.83V4.5l12-2.5v12.5a3 3 0 1 1-2-2.83V6.6L9 8.25Z" fill="currentColor" />
    </svg>
  )
}

export default function PosterLogin() {
  return (
    <div className="poster" aria-hidden="true">
      {/* Muescas del boleto */}
      <span className="poster-muesca poster-muesca-arriba" />
      <span className="poster-muesca poster-muesca-abajo" />

      {/* Recuadro interior de color */}
      <div className="poster-recuadro">
        <span className="poster-texto-fondo font-display">HIP HOP</span>
      </div>

      {/* Vinilo que gira detrás de la bailarina */}
      <svg viewBox="0 0 200 200" className="poster-vinilo">
        <circle cx="100" cy="100" r="98" className="v-disco" />
        {[86, 76, 66, 56].map((r) => <circle key={r} cx="100" cy="100" r={r} className="v-surco" strokeWidth="1" />)}
        <path d="M100 8a92 92 0 0 1 80 46" className="v-brillo" />
        <circle cx="100" cy="100" r="34" className="v-etiqueta" />
        <circle cx="100" cy="100" r="4" className="v-disco" />
        <text x="100" y="96" textAnchor="middle" fontSize="13" className="font-display v-tinta">F&amp;A</text>
        <text x="100" y="112" textAnchor="middle" fontSize="7" letterSpacing="2" className="font-condensed v-tinta">DANCE CO.</text>
      </svg>

      {/* La bailarina sale del recuadro */}
      <img src={bailarina} alt="" className="poster-bailarina" draggable={false} />

      {/* Ecualizador */}
      <div className="poster-ecualizador">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} style={{ animationDelay: `${i * -0.17}s` }} />)}
      </div>

      {/* Notas y destellos */}
      <Nota className="poster-nota-1" />
      <Nota className="poster-nota-2" />
      <Nota className="poster-nota-3" />
      <Destello className="poster-destello-1" />
      <Destello className="poster-destello-2" />
      <Destello className="poster-destello-3" />
      <Destello className="poster-destello-4" />

      {/* Sello de la academia */}
      <svg viewBox="0 0 200 200" className="poster-sello">
        <defs><path id="poster-circulo" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0" /></defs>
        <circle cx="100" cy="100" r="96" className="s-fondo" />
        <text fontSize="17" fontWeight="700" letterSpacing="4" className="font-condensed v-tinta">
          <textPath href="#poster-circulo" textLength="458" lengthAdjust="spacing">BELLO · COPACABANA · DESDE 2016 ·</textPath>
        </text>
      </svg>
      <span className="poster-sello-centro font-display">F&amp;A</span>

      {/* Lema */}
      <p className="poster-lema font-display">
        {tr("Tu pista")}
        <br />
        <span>{tr("te espera")}</span>
      </p>
    </div>
  )
}
