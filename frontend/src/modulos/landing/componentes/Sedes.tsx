import { useEffect, useState } from 'react';
import { MaskText } from '@/compartido/ui/efectos';
import { sitioPublico, type SedePublica } from '../servicios/sitioPublico';
import Reveal, { MaskLine } from '@/compartido/ui/Reveal';
import { useIdioma } from '@/nucleo/i18n/useIdioma';

interface Sede {
  name: string;
  address: string;
  schedule: string;
  description: string;
  tag: string;
  /*
   * Foto real de la sede. Para agregarla: guardar el archivo en
   * src/recursos/sedes/ (p. ej. bello.jpg), importarlo arriba y asignarlo aquí.
   * Sin foto se muestra el fondo de marca, nunca una imagen de otro lugar.
   */
  photo?: string;
  photoAlt?: string;
  // true = imagen provisional de un salón de baile, no la sede real (se indica en la tarjeta)
  photoReferencia?: boolean;
}

// Fotos provisionales (Unsplash, licencia libre), como las demás imágenes del sitio,
// hasta tener fotos propias de cada sede en src/recursos/sedes/
const foto = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&h=900&fit=crop&auto=format`;

const locations: Sede[] = [
  {
    name: 'Bello',
    address: 'Calle 33 #48-12, Bello, Antioquia',
    schedule: 'Lun – Sáb · 7:00 AM – 9:00 PM',
    description:
      'Nuestra sede principal, con 3 salones equipados, espejos profesionales, sistema de sonido de alta fidelidad y zona de entrenamiento libre.',
    tag: 'Sede principal',
    photo: foto('1685307678313-f3565007f75b'),
    photoAlt: 'Salón de baile con espejo de pared completa (foto de referencia)',
    photoReferencia: true,
  },
  {
    name: 'Copacabana',
    address: 'Carrera 50 #21-80, Copacabana, Antioquia',
    schedule: 'Lun – Sáb · 8:00 AM – 8:00 PM',
    description:
      'Sede moderna con 2 salones de práctica, aire acondicionado, vestieres y estacionamiento propio para un entrenamiento sin contratiempos.',
    tag: 'Nueva sede',
    photo: foto('1756314355464-96764066ed21'),
    photoAlt: 'Personas bailando en un salón con cortinas (foto de referencia)',
    photoReferencia: true,
  },
];

const mapsUrl = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/* Iconos Heroicons outline (trazo 1.5), el mismo estilo del resto del sitio */
function IconoUbicacion({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
    </svg>
  );
}

function IconoReloj({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

// Imagen de la sede con respaldo de marca si no existe o no carga
function ImagenSede({ sede }: { sede: Sede }) {
  const { t } = useIdioma();
  const [fallo, setFallo] = useState(false);

  if (sede.photo && !fallo) {
    return (
      <img
        src={sede.photo}
        alt={sede.photoAlt ?? t('Instalaciones de la sede {sede} de F&A Dance Company', { sede: sede.name })}
        loading="lazy"
        decoding="async"
        onError={() => setFallo(true)}
        className="h-full w-full object-cover grayscale-[40%] transition-all duration-700 group-hover:scale-105 group-hover:grayscale-0 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
    );
  }

  return (
    <div
      className="absolute inset-0 grid place-items-center bg-[#2e2240] pb-20 sm:pb-16"
      style={{ backgroundImage: 'linear-gradient(135deg, #5a4577, #2e2240 55%, #1a1624)' }}
      aria-hidden="true"
    >
      {/* Cuadrícula decorativa solo en modo oscuro */}
      <span className="absolute inset-0 hidden dark:block bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)] bg-[size:72px_72px]" />
      <span className="relative grid h-20 w-20 place-items-center rounded-full border border-white/20 bg-white/5 text-white/70 transition-transform duration-700 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:h-28 sm:w-28">
        <IconoUbicacion className="h-9 w-9 sm:h-12 sm:w-12" />
      </span>
    </div>
  );
}

// Franja de atención registrada en la base (tabla sede); sin ella se usa el texto del sitio
const horarioDe = (sede: SedePublica | undefined) =>
  sede?.horaApertura && sede.horaCierre ? `Todos los días · ${sede.horaApertura} – ${sede.horaCierre}` : null;

export default function Locations() {
  const { t } = useIdioma();
  const [sedesApi, setSedesApi] = useState<SedePublica[]>([]);
  useEffect(() => {
    sitioPublico.sedes().then(setSedesApi).catch(() => setSedesApi([]));
  }, []);
  return (
    <section id="sedes" aria-labelledby="titulo-sedes" className="seccion relative bg-page overflow-hidden">
      <div className="max-w-[88rem] mx-auto px-6">
        {/* Encabezado en una fila: título a la izquierda y el dato útil a la derecha, alineado con las tarjetas */}
        <div className="mb-[clamp(1.5rem,4dvh,2.5rem)] grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <Reveal>
              <span className="etiqueta-seccion">(08) {t('Dónde entrenar')}</span>
            </Reveal>
            <Reveal variant="mask" as="h2" className="titulo-seccion text-text mt-3">
              <span id="titulo-sedes">
                <MaskLine>{t('Nuestras')} <MaskText>{t('sedes')}</MaskText></MaskLine>
              </span>
            </Reveal>
          </div>
          <Reveal delay={120}>
            <p className="max-w-sm font-body text-text-soft md:text-right">
              {t('Dos sedes en el norte del Valle de Aburrá. Entrena en la que te quede más cerca.')}
            </p>
          </Reveal>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
          {locations.map((loc, i) => (
            <Reveal key={loc.name} delay={i * 120}>
              <article aria-labelledby={`sede-${i}`} className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-border bg-surface shadow-[0_20px_50px_-35px_rgba(46,34,64,0.45)]">
                <div className="relative aspect-[16/9] overflow-hidden bg-purple-900 lg:aspect-auto lg:h-[clamp(11rem,26dvh,18rem)]">
                  <ImagenSede sede={loc} />
                  {loc.photo && <div className="absolute inset-0 bg-purple-900/40 mix-blend-multiply" aria-hidden="true" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" aria-hidden="true" />
                  {loc.photo && loc.photoReferencia && (
                    <span className="absolute right-4 top-4 rounded-full bg-black/45 px-2.5 py-0.5 font-condensed text-[11px] uppercase tracking-widest text-white/85">
                      {t('Foto de referencia')}
                    </span>
                  )}
                  <div className="absolute top-4 left-4 flex items-center gap-3">
                    <span className="font-condensed text-sm text-white/80" aria-hidden="true">({String(i + 1).padStart(2, '0')})</span>
                    <span className="bg-white/15 backdrop-blur border border-white/25 font-condensed text-xs uppercase tracking-widest text-white px-3 py-1 rounded-full">
                      {t(loc.tag)}
                    </span>
                  </div>
                  <h3 id={`sede-${i}`} className="absolute bottom-5 left-6 display text-[clamp(2.5rem,5vw,4rem)] leading-none text-white">
                    <span className="sr-only">{t('Sede')} </span>{loc.name}
                  </h3>
                </div>

                <div className="flex flex-1 flex-col p-6 lg:p-[clamp(1.25rem,3dvh,2rem)]">
                  <dl className="flex flex-col gap-3 mb-4 font-body text-sm text-text-soft">
                    <div className="flex gap-3">
                      <dt className="flex w-28 shrink-0 items-center gap-2 font-condensed uppercase tracking-wider text-accent">
                        <IconoUbicacion className="h-4 w-4" /> {t('Dirección')}
                      </dt>
                      <dd>{loc.address}</dd>
                    </div>
                    <div className="flex gap-3">
                      <dt className="flex w-28 shrink-0 items-center gap-2 font-condensed uppercase tracking-wider text-accent">
                        <IconoReloj className="h-4 w-4" /> {t('Horario')}
                      </dt>
                      <dd>{t(horarioDe(sedesApi.find((s) => s.nombre.toLowerCase() === loc.name.toLowerCase())) ?? loc.schedule)}</dd>
                    </div>
                  </dl>
                  <p className="font-body text-sm text-text-soft leading-relaxed mb-5">{t(loc.description)}</p>
                  <a
                    href={mapsUrl(loc.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('Cómo llegar a la sede {sede} (abre Google Maps en una pestaña nueva)', { sede: loc.name })}
                    className="mt-auto inline-flex w-fit items-center justify-center gap-2 rounded-full border border-accent px-5 py-2 font-condensed text-sm font-bold uppercase tracking-wider text-accent transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:text-on-accent active:translate-y-0 motion-reduce:hover:translate-y-0"
                  >
                    <IconoUbicacion className="h-4 w-4" /> {t('Cómo llegar')}
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
