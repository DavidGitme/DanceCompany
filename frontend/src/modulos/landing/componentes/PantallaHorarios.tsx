import HorariosPorSede from './HorariosPorSede';

/** Horarios de hoy como pantalla propia: tablero de paletas con las clases de las sedes. */
export default function PantallaHorarios() {
  return (
    <section id="horarios" aria-labelledby="titulo-horarios-sede" className="seccion relative bg-page">
      <div className="max-w-[88rem] mx-auto px-6">
        <HorariosPorSede />
      </div>
    </section>
  );
}
