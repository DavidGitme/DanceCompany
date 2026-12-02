"""Regla compartida por pagos e inscripciones a talleres: quién puede pagar."""

from datetime import date

from app.dominio.excepciones.errores import DatoInvalido
from app.dominio.reglas import EDAD_ADULTO, ESTADO_ACTIVO, edad_en
from app.dominio.repositorios.repositorio_pagador import RepositorioPagador


def validar_pagador(
    repositorio: RepositorioPagador, id_estudiante: int, id_pagador: int | None, fecha: date
) -> int:
    """Paga un responsable de pago del estudiante, o el propio estudiante si es adulto.

    Devuelve el idPersona que queda en el pago. Con `id_pagador` vacío paga el estudiante.
    """
    estudiante = repositorio.obtener_estudiante(id_estudiante)
    if not estudiante:
        raise DatoInvalido("El estudiante no existe.")
    nacimiento = estudiante["fecha_nacimiento"]
    adulto = nacimiento is not None and edad_en(nacimiento, fecha) >= EDAD_ADULTO

    if id_pagador is None or id_pagador == estudiante["idPersona"]:
        if not adulto:
            raise DatoInvalido(
                "El estudiante es menor de edad o no tiene fecha de nacimiento: indique quién paga."
            )
        return estudiante["idPersona"]
    if not repositorio.responsable_de_pago(id_pagador, id_estudiante):
        raise DatoInvalido("Esa persona no está registrada como responsable de pago de este estudiante.")
    return id_pagador


def validar_estudiante_activo(repositorio: RepositorioPagador, id_estudiante: int) -> None:
    estudiante = repositorio.obtener_estudiante(id_estudiante)
    if not estudiante or estudiante["idEstado"] != ESTADO_ACTIVO:
        raise DatoInvalido("El estudiante no existe o está inactivo.")


def validar_metodo(repositorio: RepositorioPagador, id_metodo: int) -> None:
    if not repositorio.metodo_existe(id_metodo):
        raise DatoInvalido("El método de pago no existe.")
