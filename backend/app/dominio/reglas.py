"""Reglas compartidas por los módulos académicos."""

# Convención del script de base de datos: 1 = Activo, 2 = Inactivo
ESTADO_ACTIVO = 1
ESTADO_INACTIVO = 2

# Mismas letras que usa translate() en las consultas SQL, para que ambos lados comparen igual
CON_TILDE = "áéíóúüÁÉÍÓÚÜ"
SIN_TILDE = "aeiouuaeiouu"
_TABLA_TILDES = str.maketrans(CON_TILDE, SIN_TILDE)


def normalizar_texto(texto: str) -> str:
    """Quita tildes, espacios sobrantes y mayúsculas para comparar nombres."""
    return texto.strip().lower().translate(_TABLA_TILDES)


# ---------- Estados por categoría (tabla `estados`) ----------
# Se buscan por nombre y categoría, no por id, para no depender del orden del script.
CATEGORIA_MENSUALIDAD = "mensualidad"
CATEGORIA_POSTULACION = "postulacion"
CATEGORIA_NOTICIA = "noticia"

MENSUALIDAD_PENDIENTE = "Pendiente"
MENSUALIDAD_PAGADA = "Pagada"
MENSUALIDAD_VENCIDA = "Vencida"

POSTULACION_POSTULADO = "Postulado"
POSTULACION_ACEPTADO = "Aceptado"

NOTICIA_DISPONIBLE = "Disponible"
NOTICIA_EXPIRADA = "Expirada"

# Se guardan sin tilde, igual que los datos iniciales ("Miercoles", "Sabado")
DIAS_SEMANA = ("Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado", "Domingo")

EDAD_ADULTO = 18


def normalizar_dia(dia: str) -> str | None:
    """Convierte 'miércoles', 'SABADO'... al formato guardado. None si no es un día válido."""
    buscado = normalizar_texto(dia)
    return next((d for d in DIAS_SEMANA if normalizar_texto(d) == buscado), None)


def edad_en(fecha_nacimiento, fecha) -> int:
    """Años cumplidos en `fecha`."""
    cumplio = (fecha.month, fecha.day) >= (fecha_nacimiento.month, fecha_nacimiento.day)
    return fecha.year - fecha_nacimiento.year - (0 if cumplio else 1)


# ---------- Documento y teléfono ----------
# Tipos colombianos que solo llevan números. Se comparan por nombre normalizado
# (sin tildes ni mayúsculas) para no depender del id del script.
CEDULA = "cedula de ciudadania"
TARJETA_IDENTIDAD = "tarjeta de identidad"
REGISTRO_CIVIL = "registro civil"
TIPOS_NUMERICOS = (CEDULA, TARJETA_IDENTIDAD, REGISTRO_CIVIL)

# Registraduría: registro civil de 0 a 6 años, tarjeta de 7 a 17 y cédula desde los 18.
# Cédula de extranjería y pasaporte sirven a cualquier edad.
EDADES_POR_TIPO = {REGISTRO_CIVIL: (0, 6), TARJETA_IDENTIDAD: (7, 17), CEDULA: (18, None)}


def normalizar_documento(documento: str) -> str:
    """Quita espacios, puntos y guiones ("1.000.234-5" -> "10002345") y pasa a mayúscula."""
    return "".join(c for c in documento if c not in " .-").upper()


def error_documento(tipo: str, documento: str) -> str | None:
    """Mensaje de error si el número no corresponde al tipo; None si es válido."""
    tipo = normalizar_texto(tipo)
    if tipo in TIPOS_NUMERICOS and not documento.isdigit():
        return "Este tipo de documento solo admite números."
    if not documento.isalnum():
        return "El documento solo admite letras y números."
    return None


def error_tipo_para_edad(tipo: str, edad: int) -> str | None:
    """Mensaje de error si el tipo de documento no corresponde a la edad."""
    rango = EDADES_POR_TIPO.get(normalizar_texto(tipo))
    if not rango:
        return None
    minima, maxima = rango
    if edad < minima or (maxima is not None and edad > maxima):
        hasta = f"a {maxima} años" if maxima is not None else "años en adelante"
        return f"Con {edad} años no corresponde ese tipo de documento (es de {minima} {hasta})."
    return None


TELEFONO_DIGITOS = 10


def normalizar_telefono(telefono: str) -> str:
    """Deja solo los dígitos ("300 111-1111" -> "3001111111").
    Quita el indicativo de Colombia si viene ("+57 300 111 1111" -> "3001111111")."""
    digitos = "".join(c for c in telefono if c.isdigit())
    if len(digitos) == TELEFONO_DIGITOS + 2 and digitos.startswith("57"):
        digitos = digitos[2:]
    return digitos


def telefono_valido(telefono: str) -> bool:
    """Celular o fijo colombiano: exactamente 10 dígitos."""
    return telefono.isdigit() and len(telefono) == TELEFONO_DIGITOS


def error_clave(clave: str) -> str | None:
    """Contraseña de 8 a 128 caracteres con al menos una letra y un número."""
    if not 8 <= len(clave) <= 128:
        return "La contraseña debe tener entre 8 y 128 caracteres."
    if not any(c.isalpha() for c in clave) or not any(c.isdigit() for c in clave):
        return "La contraseña debe tener al menos una letra y un número."
    return None


# ---------- Privilegios por módulo (nivel 3: rol -> módulo -> acción) ----------
ACCIONES = ("ver", "crear", "editar", "eliminar")
# Cada método HTTP exige un privilegio del módulo
ACCION_POR_METODO = {
    "GET": "ver",
    "HEAD": "ver",
    "OPTIONS": "ver",
    "POST": "crear",
    "PUT": "editar",
    "PATCH": "editar",
    "DELETE": "eliminar",
}
ROL_ADMINISTRADOR = "administrador"
ROL_INSTRUCTOR = "instructor"

# ---------- Términos y condiciones ----------
# Al cambiar el texto se sube la versión y cada cuenta los vuelve a aceptar
TERMINOS_VERSION = "2026-11"


# ---------- Nombre de persona ----------
# Letras (con tildes y ñ), espacios, apóstrofo, guion y punto: "María José O'Neil-Ruiz"
CARACTERES_NOMBRE = " '-."


def error_nombre_persona(nombre: str) -> str | None:
    """Mensaje de error si el nombre de una persona tiene números u otros símbolos."""
    limpio = nombre.strip()
    if any(c.isdigit() for c in limpio):
        return "El nombre no puede tener números."
    if not all(c.isalpha() or c in CARACTERES_NOMBRE for c in limpio):
        return "El nombre solo admite letras, espacios, apóstrofo y guion."
    if not any(c.isalpha() for c in limpio):
        return "Escribe un nombre válido."
    return None

# Solo se muestra cuando la contraseña ya fue verificada: no revela si un documento existe
MENSAJE_CUENTA_INACTIVA = (
    "Tu cuenta está inactiva y por ahora no puede ingresar. "
    "Comunícate con la administración de tu sede para revisar y reactivar tu acceso."
)

# ---------- Sitio público (bd/07_sitio_publico.sql) ----------
CATEGORIA_PREINSCRIPCION = "preinscripcion"
PREINSCRIPCION_POR_CONFIRMAR = "Por confirmar"
PREINSCRIPCION_CONFIRMADA = "Confirmada"
PREINSCRIPCION_ATENDIDA = "Atendida"
PREINSCRIPCION_DESCARTADA = "Descartada"

CATEGORIA_SOLICITUD = "solicitud"
SOLICITUD_PENDIENTE = "Pendiente"
SOLICITUD_APROBADA = "Aprobada"
SOLICITUD_RECHAZADA = "Rechazada"

# Días en que se puede pedir un espacio. Los horarios reales de los grupos incluyen
# domingo y el sitio decía "disponible 7 días a la semana": se aceptan todos los días.
# La franja de cada sede (hora_apertura / hora_cierre) está en la tabla `sede`.
DIAS_ATENCION = DIAS_SEMANA
HORAS_CONFIRMAR_PREINSCRIPCION = 48


def dia_de(fecha) -> str:
    """Nombre del día de la semana como se guarda en `horario` ("Miercoles")."""
    return DIAS_SEMANA[fecha.weekday()]


def se_cruzan(inicio_a, fin_a, inicio_b, fin_b) -> bool:
    """True si dos franjas [inicio, fin) se cruzan."""
    return inicio_a < fin_b and inicio_b < fin_a


# ---------- Convocatorias y pre-matrícula (bd/08) ----------
PREINSCRIPCION_EN_ESPERA = "En lista de espera"
# Con cupos, la pre-matrícula admite hasta el doble; después pasa a la lista de espera
FACTOR_CUPOS_PREINSCRIPCION = 2
TIPO_GRUPO_COMPETENCIA = "Competencia"
NIVEL_COMPETENCIA = "Avanzado"


def limite_preinscripciones(cupos: int | None) -> int | None:
    """Pre-matrículas que se reciben antes de la lista de espera (None = sin límite)."""
    return None if cupos is None else cupos * FACTOR_CUPOS_PREINSCRIPCION


# ---------- Planes y cobros ----------
def sumar_meses(fecha, meses: int):
    """Misma fecha `meses` después; si ese mes es más corto, el último día del mes."""
    from calendar import monthrange

    total = fecha.month - 1 + meses
    anio, mes = fecha.year + total // 12, total % 12 + 1
    return fecha.replace(year=anio, month=mes, day=min(fecha.day, monthrange(anio, mes)[1]))


def cuotas_permitidas(meses: int, maximo: int) -> list[int]:
    """Cuotas en que se puede pagar un plan: reparten los meses por igual, hasta el máximo."""
    return [n for n in range(1, maximo + 1) if meses % n == 0]


def calcular_cobros(inicio, meses: int, valor, cuotas: int, dias_plazo: int):
    """Cuentas de cobro de un plan: fecha de cobro, valor y fecha límite de cada cuota.

    Las cuotas se cobran cada meses/cuotas meses desde el inicio. Los pesos que sobran al
    dividir quedan en la última cuota, para que la suma sea exactamente el valor del plan.
    """
    from datetime import timedelta
    from decimal import ROUND_DOWN, Decimal

    total = Decimal(valor)
    cuota = (total / cuotas).quantize(Decimal("1"), rounding=ROUND_DOWN)
    salto = meses // cuotas
    cobros = []
    for i in range(cuotas):
        fecha = sumar_meses(inicio, i * salto)
        monto = cuota if i < cuotas - 1 else total - cuota * (cuotas - 1)
        cobros.append({"fecha_pago": fecha, "valor_pagar": monto, "fecha_limite": fecha + timedelta(days=dias_plazo)})
    return cobros


# ---------- Hora de Colombia ----------
# Vercel y Neon trabajan en UTC. Colombia no tiene horario de verano: siempre UTC-5.
def ahora_colombia():
    """Fecha y hora actual de Colombia, sin zona (como se guarda en las columnas TIMESTAMP)."""
    from datetime import datetime, timedelta, timezone

    return datetime.now(timezone(timedelta(hours=-5))).replace(tzinfo=None)


# ---------- Castings y agenda (bd/09) ----------
CATEGORIA_CASTING = "casting"
CASTING_PROGRAMADO = "Programado"
CASTING_REALIZADO = "Realizado"
CASTING_CANCELADO = "Cancelado"

CATEGORIA_PARTICIPANTE = "casting_participante"
PARTICIPANTE_CITADO = "Citado"
PARTICIPANTE_EVALUADO = "Evaluado"
# Se guarda sin tilde, igual que los días ("Miercoles"); la pantalla lo muestra con tilde
PARTICIPANTE_NO_ASISTIO = "No asistio"

TIPOS_CASTING = ("Individual", "Grupal")
CALIFICACION_MINIMA = 0
CALIFICACION_MAXIMA = 5
# Una agenda se consulta por semanas; el máximo evita consultas enormes
DIAS_MAXIMOS_AGENDA = 31
