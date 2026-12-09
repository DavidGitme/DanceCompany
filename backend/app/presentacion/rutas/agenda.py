"""Agenda de programas de formación (por sede) y de instructores, y consulta de cruces
para validar formularios en tiempo real. Se arma con horarios, castings y talleres."""

from datetime import date, time

from fastapi import APIRouter, Depends, Query

from app.aplicacion.dtos.castings_dto import CruceRespuesta, EventoAgenda
from app.dominio.excepciones.errores import NoAutorizado
from app.presentacion.dependencias.agenda import agenda
from app.presentacion.dependencias.auth import get_usuario_actual, requiere_permiso
from app.presentacion.dependencias.sede import filtro_sede

router = APIRouter(prefix="/agenda", tags=["Agenda"])


@router.get("", response_model=list[EventoAgenda], dependencies=[Depends(requiere_permiso("agenda"))])
def eventos(
    desde: date = Query(..., description="Primer día (YYYY-MM-DD)"),
    dias: int = Query(7, ge=1, le=31),
    sede: int | None = Depends(filtro_sede),
    instructor: int | None = Query(None, gt=0),
    aula: int | None = Query(None, gt=0),
    caso=Depends(agenda),
):
    return caso.eventos(desde, dias, sede, instructor, aula)


# Validación en tiempo real de castings y sesiones de taller (el backend vuelve a validar al guardar)
@router.get("/cruces", response_model=CruceRespuesta)
def cruces(
    fecha: date,
    inicio: time,
    fin: time,
    aula: int | None = Query(None, gt=0),
    instructor: int | None = Query(None, gt=0),
    excluir_tipo: str | None = Query(None, pattern="^(Casting|Taller)$"),
    excluir_id: int | None = Query(None, gt=0),
    usuario: dict = Depends(get_usuario_actual),
    caso=Depends(agenda),
):
    if "administrador" not in usuario.get("roles", []):
        raise NoAutorizado()
    if fin <= inicio:
        return {"cruce": None}
    excluir = (excluir_tipo, excluir_id) if excluir_tipo and excluir_id else None
    return {"cruce": caso.cruce_en_fecha(fecha, inicio, fin, aula, instructor, excluir)}

