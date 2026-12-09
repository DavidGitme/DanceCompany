from datetime import date, datetime
from decimal import Decimal

from app.aplicacion.casos_uso.gestionar_catalogo import GestionarCatalogo
from app.dominio.excepciones.errores import Conflicto, DatoInvalido
from app.dominio.reglas import (
    ESTADO_ACTIVO,
    TERMINOS_VERSION,
    calcular_cobros,
    cuotas_permitidas,
    edad_en,
)
from app.dominio.repositorios.repositorio_matriculas import RepositorioMatriculas


class GestionarMatriculas(GestionarCatalogo):
    """Matrícula de un estudiante en un grupo.

    No se borra: `idEstado` Inactivo conserva las matrículas anteriores (cambio de
    nivel o de grupo) junto con sus mensualidades y pagos.
    """

    recurso = "matrícula"
    mensaje_no_encontrado = "Matrícula no encontrada"
    campos = ("idEstudiante", "idGrupo", "fecha_matricula", "valor_matricula")
    repositorio: RepositorioMatriculas

    def listar(self, estado, buscar, pagina, tamano, filtros=None):
        datos, total = self.repositorio.listar(estado, buscar, pagina, tamano, filtros or {})
        return {"datos": datos, "total": total, "pagina": pagina, "tamano": tamano}

    def crear(self, datos, confirmar: bool = True):
        """Guarda la matrícula y las cuentas de cobro de su plan en una sola transacción.

        Con `confirmar=False` no confirma: la inscripción presencial la confirma al final.
        """
        datos = dict(datos)
        if datos.get("fecha_matricula") is None:
            datos["fecha_matricula"] = date.today()
        if datos.pop("aceptaTerminos", None) is not True or datos.pop("terminosVersion", None) != TERMINOS_VERSION:
            raise DatoInvalido("El estudiante o su acudiente debe aceptar los términos y condiciones vigentes.")
        academia = self.repositorio.academia()
        if datos.get("valor_matricula") is None:
            datos["valor_matricula"] = academia["valor_matricula"]
        # Sin plan (matrícula desde el formulario del estudiante): solo se cobra la matrícula;
        # las cuentas de cobro se crean después en Mensualidades
        if datos.get("idPlan") is None:
            datos.update(idPlan=None, cuotas=None, terminos_version=TERMINOS_VERSION, idEstado=ESTADO_ACTIVO)
            self.validar(datos)
            return self.repositorio.crear_con_cobros(datos, [], confirmar)
        plan = self.repositorio.plan_activo(datos["idPlan"])
        if not plan:
            raise DatoInvalido("El plan no existe o está inactivo.")
        cuotas = datos.get("cuotas") or 1
        permitidas = cuotas_permitidas(plan["meses"], plan["cuotas"])
        if cuotas not in permitidas:
            raise DatoInvalido(
                f"El plan {plan['nombre']} se paga en {', '.join(map(str, permitidas))} cuota(s)."
            )
        datos.update(cuotas=cuotas, terminos_version=TERMINOS_VERSION, idEstado=ESTADO_ACTIVO)
        self.validar(datos)
        cobros = calcular_cobros(
            datos["fecha_matricula"], plan["meses"], plan["valor"], cuotas, academia["dias_plazo"]
        )
        return self.repositorio.crear_con_cobros(datos, cobros, confirmar)

    def estado_cuenta(self, identificador):
        """Cargos (matrícula y cuentas de cobro), pagos y saldo acumulado, en orden de fecha."""
        matricula = self.obtener(identificador)
        cobros = self.repositorio.cobros_de(identificador)
        pagos = self.repositorio.pagos_de(identificador)
        cargos = [{
            "fecha": matricula["fecha_matricula"], "tipo": "cargo", "orden": 0,
            "concepto": f"Matrícula · {matricula['grupo']}", "cargo": Decimal(matricula["valor_matricula"]),
        }] + [{
            "fecha": c["fecha_pago"], "tipo": "cargo", "orden": 0, "numero": c["numero"],
            "concepto": f"Cuenta de cobro {c['numero']}", "cargo": Decimal(c["valor_pagar"]),
            "detalle": f"Vence el {c['fecha_limite']:%d/%m/%Y}",
        } for c in cobros]
        abonos = [{
            "fecha": p["fecha_pago"], "tipo": "pago", "orden": 1, "concepto": p["concepto"],
            "numero": p.get("numero"), "abono": Decimal(p["monto"]),
            "detalle": f"{p['metodo']} · pagó {p['pagador']}",
        } for p in pagos]
        saldo = Decimal(0)
        movimientos = []
        for m in sorted(cargos + abonos, key=lambda x: (x["fecha"], x["orden"])):
            saldo += m.get("cargo", Decimal(0)) - m.get("abono", Decimal(0))
            movimientos.append({**{k: v for k, v in m.items() if k != "orden"}, "saldo": saldo})
        total_cargos = sum((m.get("cargo", Decimal(0)) for m in cargos), Decimal(0))
        total_pagado = sum((m["abono"] for m in abonos), Decimal(0))
        return {
            "matricula": matricula,
            "responsablesPago": self.repositorio.responsables_pago(matricula["idEstudiante"]),
            "cobros": cobros,
            "movimientos": movimientos,
            "totalCargos": total_cargos,
            "totalPagado": total_pagado,
            "saldo": total_cargos - total_pagado,
            "generado": datetime.now(),
        }

    def academia(self):
        return self.repositorio.academia()

    def actualizar_academia(self, datos):
        return self.repositorio.actualizar_academia(datos)

    def cambiar_estado(self, identificador, id_estado):
        actual = self.obtener(identificador)
        if id_estado == ESTADO_ACTIVO and actual["idEstado"] != ESTADO_ACTIVO:
            # Reactivar ocupa otra vez un cupo del grupo
            grupo = self.repositorio.obtener_grupo(actual["idGrupo"])
            if grupo["idEstado"] != ESTADO_ACTIVO:
                raise DatoInvalido("El grupo está inactivo: no se puede reactivar la matrícula.")
            self._validar_cupo(actual["idEstudiante"], grupo, identificador)
        return super().cambiar_estado(identificador, id_estado)

    def validar(self, datos, identificador=None):
        actual = self.obtener(identificador) if identificador else {}

        def cambio(campo):
            return datos[campo] != actual.get(campo)

        estudiante = self.repositorio.obtener_estudiante(datos["idEstudiante"])
        if not estudiante or (cambio("idEstudiante") and estudiante["idEstado"] != ESTADO_ACTIVO):
            raise DatoInvalido("El estudiante no existe o está inactivo.")
        if identificador and cambio("idEstudiante") and self.repositorio.tiene_movimientos(identificador):
            raise Conflicto(
                "No se puede cambiar el estudiante: la matrícula ya tiene mensualidades o pagos."
            )

        grupo = self.repositorio.obtener_grupo(datos["idGrupo"])
        if not grupo or (cambio("idGrupo") and grupo["idEstado"] != ESTADO_ACTIVO):
            raise DatoInvalido("El grupo no existe o está inactivo.")

        if not (cambio("idEstudiante") or cambio("idGrupo") or cambio("fecha_matricula")):
            return
        if estudiante["idSede"] != grupo["idSede"]:
            raise DatoInvalido("El grupo pertenece a una sede distinta a la del estudiante.")
        self._validar_edad(estudiante, grupo, datos["fecha_matricula"])

        # Una matrícula inactiva no ocupa cupo
        vigente = not identificador or actual["idEstado"] == ESTADO_ACTIVO
        if vigente and (cambio("idEstudiante") or cambio("idGrupo")):
            self._validar_cupo(datos["idEstudiante"], grupo, identificador)

    def _validar_cupo(self, id_estudiante, grupo, identificador):
        if self.repositorio.matricula_activa_en_grupo(id_estudiante, grupo["idGrupo"], identificador):
            raise Conflicto("El estudiante ya tiene una matrícula activa en ese grupo.")
        if grupo["matriculasActivas"] >= grupo["capacidad"]:
            raise Conflicto(f"El grupo no tiene cupos disponibles (capacidad {grupo['capacidad']}).")

    @staticmethod
    def _validar_edad(estudiante, grupo, fecha_matricula):
        nacimiento = estudiante["fecha_nacimiento"]
        if nacimiento is None:
            return
        edad = edad_en(nacimiento, fecha_matricula)
        minima, maxima = grupo["edadMin"], grupo["edadMax"]
        if (minima is not None and edad < minima) or (maxima is not None and edad > maxima):
            raise DatoInvalido(
                f"La edad del estudiante ({edad} años) no está en el rango del nivel "
                f"({minima if minima is not None else '-'} a {maxima if maxima is not None else '-'})."
            )
