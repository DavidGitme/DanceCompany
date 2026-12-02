"""Diseño HTML de los correos de F&A Dance Company.

Tablas y estilos en línea: es lo único que Gmail, Outlook y los clientes móviles muestran
igual. Colores de la marca (DESIGN.md): violeta grisáceo sobre fondo claro. Anton y Barlow
Condensed se piden a Google Fonts; si el cliente no los carga, caen en Impact / Arial Narrow.
"""

from html import escape

PAGINA = "#f6f3fa"
TINTA = "#1a1624"
TEXTO = "#1d1528"
SUAVE = "#5a4d6b"
TENUE = "#6f6280"
BORDE = "#ddd4e8"
ACENTO = "#5a4577"
LILA = "#b4a2d6"

DISPLAY = "Anton, Impact, 'Arial Narrow Bold', sans-serif"
CONDENSADA = "'Barlow Condensed', 'Arial Narrow', Arial, sans-serif"
CUERPO = "Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"


def _parrafo(texto: str) -> str:
    return (
        f'<p style="margin:0 0 16px;font-family:{CUERPO};font-size:15px;line-height:1.65;color:{SUAVE};">'
        f"{escape(texto).replace(chr(10), '<br>')}</p>"
    )


def _boton(etiqueta: str, url: str) -> str:
    return f"""
<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 24px;">
  <tr><td style="border-radius:999px;background:{TINTA};">
    <a href="{escape(url, quote=True)}" target="_blank" rel="noopener"
       style="display:inline-block;padding:15px 30px;font-family:{CONDENSADA};font-size:15px;font-weight:700;
              letter-spacing:2px;text-transform:uppercase;color:#f5f1f9;text-decoration:none;border-radius:999px;">
      {escape(etiqueta)} &rarr;</a>
  </td></tr>
</table>
<p style="margin:0 0 20px;font-family:{CUERPO};font-size:12px;line-height:1.6;color:{TENUE};word-break:break-all;">
  Si el botón no abre, copia este enlace en tu navegador:<br>
  <a href="{escape(url, quote=True)}" style="color:{ACENTO};">{escape(url)}</a></p>"""


def _detalles(filas: list[tuple[str, str]]) -> str:
    celdas = "".join(
        f"""<tr>
  <td style="padding:12px 0;border-top:1px solid {BORDE};font-family:{CONDENSADA};font-size:12px;font-weight:700;
             letter-spacing:1.6px;text-transform:uppercase;color:{TENUE};width:42%;vertical-align:top;">{escape(etiqueta)}</td>
  <td style="padding:12px 0;border-top:1px solid {BORDE};font-family:{CUERPO};font-size:14px;font-weight:600;
             color:{TEXTO};vertical-align:top;">{escape(valor)}</td>
</tr>"""
        for etiqueta, valor in filas
    )
    return f"""
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
       style="margin:4px 0 24px;border-bottom:1px solid {BORDE};">{celdas}</table>"""


def correo_html(
    titulo: str,
    parrafos: list[str],
    *,
    etiqueta: str = "F&A Dance Company",
    saludo: str | None = None,
    boton: tuple[str, str] | None = None,
    detalles: list[tuple[str, str]] | None = None,
    nota: str | None = None,
) -> str:
    """Arma el correo: franja oscura con la marca, título grande, texto, detalles y botón."""
    cuerpo = ""
    if saludo:
        cuerpo += (
            f'<p style="margin:0 0 14px;font-family:{CUERPO};font-size:16px;font-weight:600;color:{TEXTO};">'
            f"{escape(saludo)}</p>"
        )
    cuerpo += "".join(_parrafo(p) for p in parrafos if p)
    if detalles:
        cuerpo += _detalles(detalles)
    if boton:
        cuerpo += _boton(*boton)
    if nota:
        cuerpo += (
            f'<p style="margin:0;padding:14px 16px;border-radius:12px;background:{PAGINA};font-family:{CUERPO};'
            f'font-size:13px;line-height:1.6;color:{SUAVE};">{escape(nota)}</p>'
        )

    return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>{escape(titulo)}</title>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:{PAGINA};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">{escape(parrafos[0] if parrafos else titulo)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:{PAGINA};">
<tr><td align="center" style="padding:32px 14px;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;">
    <tr><td style="background:{TINTA};border-radius:24px 24px 0 0;padding:28px 36px 30px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
        <td style="font-family:{DISPLAY};font-size:22px;letter-spacing:1px;text-transform:uppercase;color:#f4f0f9;">
          F&amp;A <span style="color:{LILA};">Dance</span></td>
        <td align="right" style="font-family:{CONDENSADA};font-size:11px;font-weight:700;letter-spacing:3px;
            text-transform:uppercase;color:{LILA};">{escape(etiqueta)}</td>
      </tr></table>
      <h1 style="margin:34px 0 0;font-family:{DISPLAY};font-weight:400;font-size:44px;line-height:0.95;
                 text-transform:uppercase;letter-spacing:0.5px;color:#f4f0f9;">{escape(titulo)}</h1>
      <div style="margin-top:20px;height:4px;width:64px;border-radius:4px;background:{LILA};"></div>
    </td></tr>
    <tr><td style="background:#ffffff;padding:34px 36px 30px;border:1px solid {BORDE};border-top:0;
                   border-radius:0 0 24px 24px;">{cuerpo}</td></tr>
    <tr><td style="padding:24px 12px 8px;text-align:center;font-family:{CUERPO};font-size:12px;line-height:1.7;
                   color:{TENUE};">
      <span style="font-family:{CONDENSADA};font-weight:700;letter-spacing:2px;text-transform:uppercase;color:{ACENTO};">
        F&amp;A Dance Company</span><br>
      Academia de danza urbana · Sedes Bello y Copacabana, Antioquia<br>
      Este es un correo automático: si tienes dudas, comunícate con tu sede.
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>"""


def html_desde_texto(asunto: str, texto: str) -> str:
    """Para los correos que solo traen texto: separa el saludo, los párrafos y los enlaces."""
    bloques = [b.strip() for b in texto.strip().split("\n\n") if b.strip()]
    saludo = bloques.pop(0) if bloques and bloques[0].startswith("Hola") else None
    enlace = next((b for b in bloques if b.startswith("http") and " " not in b), None)
    parrafos = [b for b in bloques if b != enlace]
    titulo = asunto.split("·")[0].strip()
    return correo_html(titulo, parrafos, saludo=saludo, boton=("Abrir enlace", enlace) if enlace else None)
