"""Fotos del sitio (periodos de matrícula) en Vercel Blob.

La base de datos solo guarda la URL pública. Las credenciales salen del entorno:
en Vercel, al conectar el Blob store al proyecto, quedan BLOB_STORE_ID y el token OIDC;
en local, BLOB_READ_WRITE_TOKEN (vercel env pull).
"""

import logging
import secrets

from app.dominio.excepciones.errores import Conflicto, DatoInvalido

registro = logging.getLogger("danceflow.archivos")

# Firma de los primeros bytes de cada formato: no se confía en la extensión ni en el tipo enviado
FIRMAS = {
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/webp": (b"RIFF",),
}
EXTENSION = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
# Vercel Functions reciben hasta 4,5 MB por petición
MAXIMO_BYTES = 4 * 1024 * 1024


def tipo_de_imagen(contenido: bytes) -> str | None:
    for tipo, firmas in FIRMAS.items():
        if any(contenido.startswith(f) for f in firmas):
            if tipo == "image/webp" and contenido[8:12] != b"WEBP":
                continue
            return tipo
    return None


class AlmacenImagenes:
    def subir(self, contenido: bytes, carpeta: str = "periodos") -> str:
        if not contenido:
            raise DatoInvalido("Elige una imagen.")
        if len(contenido) > MAXIMO_BYTES:
            raise DatoInvalido("La imagen pesa más de 4 MB. Redúcela o usa una más liviana.")
        tipo = tipo_de_imagen(contenido)
        if not tipo:
            raise DatoInvalido("Solo se aceptan imágenes JPG, PNG o WebP.")
        try:
            from vercel.blob import sync as blob

            subida = blob.put_blob(
                f"{carpeta}/{secrets.token_hex(8)}.{EXTENSION[tipo]}",
                contenido,
                access="public",
                content_type=tipo,
                cache_control_max_age=31536000,
            )
            return subida.url
        except ImportError:
            raise Conflicto("Falta instalar vercel-blob en el backend.") from None
        except Exception as error:  # credenciales, red o servicio
            registro.error("No se pudo subir la imagen a Vercel Blob: %s", type(error).__name__)
            raise Conflicto(
                "No se pudo guardar la imagen. Revisa que el Blob store esté conectado al proyecto "
                "(BLOB_READ_WRITE_TOKEN en local)."
            ) from None
