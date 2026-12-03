import HorariosPorSede from './HorariosPorSede';

/** Clases de hoy en cada sede, en una lista fácil de leer. */
export default function PantallaHorarios() {
  return (
    <section id="horarios" aria-labelledby="titulo-horarios-sede" className="seccion relative bg-surface-alt">
      <div className="max-w-[88rem] mx-auto px-6">
        <HorariosPorSede />
      </div>
    </section>
  );
}
