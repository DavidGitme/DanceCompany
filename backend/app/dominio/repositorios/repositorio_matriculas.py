from abc import abstractmethod
from typing import Any

from app.dominio.repositorios.repositorio_base import RepositorioCatalogo


class RepositorioMatriculas(RepositorioCatalogo):
    @abstractmethod
    def obtener_estudiante(self, id_estudiante: int) -> dict[str, Any] | None:
        """idEstudiante, idSede, idEstado y fecha_nacimiento."""

    @abstractmethod
    def obtener_grupo(self, id_grupo: int) -> dict[str, Any] | None:
        """idGrupo, idSede, idEstado, capacidad, edadMin, edadMax y matriculasActivas."""

    @abstractmethod
    def matricula_activa_en_grupo(
        self, id_estudiante: int, id_grupo: int, excluir_id: int | None = None
    ) -> bool: ...

    @abstractmethod
    def tiene_movimientos(self, id_matricula: int) -> bool:
        """True si ya tiene mensualidades o pagos."""

    @abstractmethod
    def academia(self) -> dict[str, Any]:
        """nombre, valor_matricula (precio único) y dias_plazo de cada cobro."""

    @abstractmethod
    def plan_activo(self, id_plan: int) -> dict[str, Any] | None:
        """idPlan, nombre, meses, valor y cuotas (máximo)."""

    @abstractmethod
    def crear_con_cobros(self, datos: dict[str, Any], cobros: list[dict[str, Any]], confirmar: bool = True) -> dict[str, Any]: ...

    @abstractmethod
    def cobros_de(self, id_matricula: int) -> list[dict[str, Any]]: ...

    @abstractmethod
    def pagos_de(self, id_matricula: int) -> list[dict[str, Any]]: ...

    @abstractmethod
    def responsables_pago(self, id_estudiante: int) -> list[str]: ...
