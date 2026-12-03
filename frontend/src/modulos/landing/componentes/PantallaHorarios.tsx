import HorariosPorSede from './HorariosPorSede';
import { NOMBRES_ESTILOS } from './Estilos';

/** Horarios por sede como pantalla propia (antes iba al final de «Nuestros estilos»). */
export default function PantallaHorarios() {
  return (
    <section id="horarios" className="relative bg-page py-16 lg:pt-[5.5rem] lg:pb-8">
      <div className="max-w-[88rem] mx-auto px-6">
        <HorariosPorSede estilos={NOMBRES_ESTILOS} />
      </div>
    </section>
  );
}
