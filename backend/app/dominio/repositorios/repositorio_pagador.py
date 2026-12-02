from abc import ABC, abstractmethod
from typing import Any


class RepositorioPagador(ABC):
    """Consultas para validar quién paga (pagos e inscripciones a talleres).

    `pago.idPersona` guarda a la persona que paga: el propio estudiante (adulto) o uno de
    sus responsables marcados con `paga` en `estudiante_responsable`.
    """

    @abstractmethod
    def obtener_estudiante(self, id_estudiante: int) -> dict[str, Any] | None:
        """idEstudiante, idPersona, idSede, idEstado y fecha_nacimiento."""

    @abstractmethod
    def responsable_de_pago(self, id_persona: int, id_estudiante: int) -> bool:
        """True si la persona está activa y registrada como responsable de pago del estudiante."""

    @abstractmethod
    def metodo_existe(self, id_metodo: int) -> bool: ...

    @abstractmethod
    def pagadores_de_estudiante(self, id_estudiante: int) -> list[dict[str, Any]]:
        """Responsables de pago activos y el propio estudiante si es mayor de edad."""
