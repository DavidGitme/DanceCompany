from abc import ABC, abstractmethod
from datetime import date
from typing import Any


class RepositorioAgenda(ABC):
    """Lo que ocupa un aula o a un instructor: clases (horario semanal de los grupos),
    castings y sesiones de talleres. No tiene tabla propia: se arma con las existentes."""

    @abstractmethod
    def eventos(
        self,
        desde: date,
        hasta: date,
        sede: int | None = None,
        instructor: int | None = None,
        aula: int | None = None,
    ) -> list[dict[str, Any]]:
        """Eventos entre dos fechas, una fila por día: tipo, idReferencia, titulo, fecha,
        hora_inicio, hora_fin, idSede, sede, idAula, idInstructor, instructor, detalle, estado."""

    @abstractmethod
    def eventos_fechados_desde(self, desde: date, dia_semana: str) -> list[dict[str, Any]]:
        """Castings y sesiones de taller desde `desde` que caen en ese día de la semana
        (para que un horario semanal no choque con ellos)."""

    @abstractmethod
    def horarios_del_dia(self, dia_semana: str) -> list[dict[str, Any]]:
        """Bloques semanales de grupos activos en ese día (con aula e instructor)."""
