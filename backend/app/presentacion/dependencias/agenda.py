"""Arma la agenda y los castings con sus repositorios de PostgreSQL."""

from fastapi import Depends
from sqlalchemy.orm import Session

from app.aplicacion.casos_uso.agenda.agenda import Agenda
from app.aplicacion.casos_uso.castings.gestionar_castings import GestionarCastings
from app.infraestructura.bd.conexion import obtener_sesion
from app.infraestructura.repositorios.agenda_sql import RepositorioAgendaSql
from app.infraestructura.repositorios.castings_sql import RepositorioCastingsSql


def agenda(sesion: Session = Depends(obtener_sesion)):
    return Agenda(RepositorioAgendaSql(sesion))


def gestor_castings(sesion: Session = Depends(obtener_sesion)):
    return GestionarCastings(RepositorioCastingsSql(sesion), Agenda(RepositorioAgendaSql(sesion)))
