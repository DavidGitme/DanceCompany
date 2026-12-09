from abc import ABC, abstractmethod
from typing import Any


class RepositorioCastings(ABC):
    """Sesiones de casting y sus participantes (tablas casting y casting_participante)."""

    # ---------- Casting ----------
    @abstractmethod
    def listar(self, buscar: str | None, pagina: int, tamano: int, filtros: dict[str, Any]) -> tuple[list[dict], int]: ...

    @abstractmethod
    def obtener(self, identificador: int) -> dict[str, Any] | None: ...

    @abstractmethod
    def crear(self, datos: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def actualizar(self, identificador: int, datos: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def cambiar_estado(self, identificador: int, id_estado: int) -> dict[str, Any]: ...

    @abstractmethod
    def de_instructor(self, id_instructor: int) -> list[dict[str, Any]]: ...

    # ---------- Estados (categorías casting y casting_participante) ----------
    @abstractmethod
    def id_estado(self, nombre: str, categoria: str) -> int: ...

    @abstractmethod
    def estado(self, id_estado: int) -> dict[str, Any] | None:
        """nombre y categoria del estado."""

    @abstractmethod
    def estados(self) -> list[dict[str, Any]]: ...

    # ---------- Referencias ----------
    @abstractmethod
    def sede(self, id_sede: int) -> dict[str, Any] | None:
        """idEstado, hora_apertura y hora_cierre."""

    @abstractmethod
    def aula(self, id_aula: int) -> dict[str, Any] | None:
        """idSede, capacidad e idEstado."""

    @abstractmethod
    def instructor_activo_en_sede(self, id_instructor: int, id_sede: int) -> bool: ...

    @abstractmethod
    def estilo_activo(self, id_estilo: int) -> bool: ...

    @abstractmethod
    def nivel_activo(self, id_nivel: int) -> bool: ...

    @abstractmethod
    def instructor_por_documento(self, documento: str) -> int | None: ...

    # ---------- Participantes ----------
    @abstractmethod
    def participantes(self, id_casting: int) -> list[dict[str, Any]]: ...

    @abstractmethod
    def participante(self, id_participante: int) -> dict[str, Any] | None: ...

    @abstractmethod
    def preinscripcion(self, id_preinscripcion: int) -> dict[str, Any] | None:
        """idSede, estado (nombre) e idEstudiante de la pre-matrícula."""

    @abstractmethod
    def estudiante(self, id_estudiante: int) -> dict[str, Any] | None:
        """idSede e idEstado del estudiante."""

    @abstractmethod
    def candidatos(self, id_casting: int, id_sede: int) -> list[dict[str, Any]]: ...

    @abstractmethod
    def agregar_participante(self, datos: dict[str, Any]) -> int: ...

    @abstractmethod
    def quitar_participante(self, id_participante: int) -> None: ...

    @abstractmethod
    def evaluar(self, id_participante: int, datos: dict[str, Any]) -> None: ...
