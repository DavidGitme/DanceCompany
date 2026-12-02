"""Subida de imágenes del panel (foto de los periodos de matrícula) a Vercel Blob."""

from fastapi import APIRouter, Depends, File, UploadFile, status
from pydantic import BaseModel

from app.infraestructura.archivos.vercel_blob import MAXIMO_BYTES, AlmacenImagenes
from app.presentacion.dependencias.auth import requiere_permiso

router = APIRouter(prefix="/archivos", tags=["Archivos"])


class ImagenSubida(BaseModel):
    url: str


@router.post(
    "/imagenes",
    response_model=ImagenSubida,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(requiere_permiso("matriculas"))],
)
async def subir_imagen(archivo: UploadFile = File(...)):
    # Se lee un byte de más para saber si supera el límite sin cargar archivos enormes
    contenido = await archivo.read(MAXIMO_BYTES + 1)
    return {"url": AlmacenImagenes().subir(contenido)}
