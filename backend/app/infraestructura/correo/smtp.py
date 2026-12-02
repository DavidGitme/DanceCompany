"""Envío de correo por SMTP (Gmail con contraseña de aplicación).

Nunca lanza errores hacia el caso de uso: si el correo no está configurado o el servidor
falla, devuelve False y deja un registro sin datos sensibles (ni clave, ni enlaces).
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.config.settings import Configuracion
from app.infraestructura.correo.plantilla import correo_html, html_desde_texto

registro = logging.getLogger("danceflow.correo")


class CorreoSmtp:
    def __init__(self, configuracion: Configuracion):
        self.configuracion = configuracion

    @property
    def configurado(self) -> bool:
        return self.configuracion.correo_configurado

    def enviar(self, destino: str, asunto: str, texto: str, html: str | None = None, **diseno) -> bool:
        """`diseno` arma la versión HTML: titulo, parrafos, saludo, boton=(texto, url),
        detalles=[(etiqueta, valor)], nota, etiqueta. Sin él, el HTML sale del texto."""
        if html is None:
            if diseno:
                titulo = diseno.pop("titulo", asunto.split("·")[0].strip())
                html = correo_html(titulo, diseno.pop("parrafos", []), **diseno)
            else:
                html = html_desde_texto(asunto, texto)
        if not self.configurado:
            registro.warning("Correo no configurado: no se envió el mensaje '%s'.", asunto)
            return False
        c = self.configuracion
        mensaje = EmailMessage()
        mensaje["From"] = formataddr(("F&A Dance Company", c.smtp_remitente or c.smtp_usuario))
        mensaje["To"] = destino
        mensaje["Subject"] = asunto
        mensaje.set_content(texto)
        if html:
            mensaje.add_alternative(html, subtype="html")
        try:
            with smtplib.SMTP(c.smtp_host, c.smtp_puerto, timeout=10) as servidor:
                servidor.starttls(context=ssl.create_default_context())
                servidor.login(c.smtp_usuario, c.smtp_clave.get_secret_value())
                servidor.send_message(mensaje)
            return True
        except (smtplib.SMTPException, OSError) as error:
            # Solo el tipo de error: el mensaje del servidor puede traer datos de la cuenta
            registro.error("No se pudo enviar el correo '%s': %s", asunto, type(error).__name__)
            return False
