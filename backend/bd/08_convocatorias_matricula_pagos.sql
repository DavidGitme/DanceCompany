-- DanceFlow - 08: convocatorias por periodo, preinscripción con cupos y lista de espera,
-- responsables de pago, planes por cuotas, precio único de matrícula y términos en la matrícula.
-- (PostgreSQL / Neon). Para bases que ya tienen 01 a 07.
--
-- Se ejecuta UNA sola vez y completa (BEGIN ... COMMIT): si algo falla no queda nada a medias.
-- Antes de ejecutarlo en Neon: crear una rama (branch) de respaldo desde el panel.
-- No crea procedimientos, funciones ni triggers.

BEGIN;

-- Hora de Colombia: Neon trabaja en UTC, así que LOCALTIMESTAMP quedaba 5 horas adelante.
-- Las fechas de registro nuevas se guardan con la hora de Bogotá.
ALTER TABLE preinscripcion ALTER COLUMN creado SET DEFAULT (now() AT TIME ZONE 'America/Bogota');
ALTER TABLE solicitud_espacio ALTER COLUMN creado SET DEFAULT (now() AT TIME ZONE 'America/Bogota');

-- ===================== 1. Catálogos =====================

INSERT INTO estados (nombre, categoria, descripcion, orden) VALUES
('En lista de espera', 'preinscripcion', 'Llegó con los cupos de preinscripción ya ocupados', 5)
ON CONFLICT (nombre, categoria) DO NOTHING;

-- Responsable de pago que no es padre, madre, abuelo, tío ni tutor
INSERT INTO parentesco (nombre) VALUES ('Otro') ON CONFLICT (nombre) DO NOTHING;

-- Público al que se dirige una convocatoria. La edad del aspirante se valida con este rango.
CREATE TABLE tipo_publico (
    idTipoPublico SERIAL PRIMARY KEY,
    nombre        VARCHAR(30) NOT NULL UNIQUE,
    edad_minima   INT NOT NULL,
    edad_maxima   INT NOT NULL,
    CONSTRAINT ck_tipo_publico_edades CHECK (edad_maxima >= edad_minima)
);

INSERT INTO tipo_publico (nombre, edad_minima, edad_maxima) VALUES
('Infantil', 5, 11),
('Juvenil', 12, 17),
('Adultos', 18, 99);

-- Datos de la academia (una sola fila): precio único de la matrícula y días de plazo de cada cobro
CREATE TABLE academia (
    idAcademia      SERIAL PRIMARY KEY,
    nombre          VARCHAR(60) NOT NULL,
    valor_matricula NUMERIC(10,2) NOT NULL CHECK (valor_matricula >= 0),
    dias_plazo      INT NOT NULL DEFAULT 10 CHECK (dias_plazo BETWEEN 0 AND 60)
);

-- Valor inicial tomado de las matrículas de prueba: se ajusta desde el panel (Planes)
INSERT INTO academia (nombre, valor_matricula) VALUES ('F&A Dance Company', 150000);

-- ===================== 2. Planes por cuotas =====================

-- Máximo de cuotas en que se puede pagar el plan. Las cuotas deben repartir los meses
-- por igual (semestral en 2 = un cobro cada 3 meses).
ALTER TABLE plan ADD COLUMN cuotas INT NOT NULL DEFAULT 1;
ALTER TABLE plan ADD CONSTRAINT ck_plan_cuotas CHECK (cuotas >= 1 AND meses % cuotas = 0);

UPDATE plan SET cuotas = 2 WHERE nombre = 'Semestral';
UPDATE plan SET cuotas = 4 WHERE nombre = 'Anual';

-- ===================== 3. Periodos y convocatorias =====================

-- El periodo abre y cierra a una hora exacta y lleva una foto para el sitio (URL de Vercel Blob)
ALTER TABLE periodo_matricula ALTER COLUMN fecha_inicio TYPE TIMESTAMP USING fecha_inicio::timestamp;
ALTER TABLE periodo_matricula ALTER COLUMN fecha_fin TYPE TIMESTAMP USING fecha_fin + TIME '23:59';
ALTER TABLE periodo_matricula ADD COLUMN foto_url VARCHAR(300);

-- Convocatoria de matrícula: pertenece a un periodo. Las de competencia o beca no tienen periodo.
-- idSede NULL = todas las sedes; cupos NULL = sin límite; idTipoPublico NULL = todas las edades.
ALTER TABLE convocatoria ADD COLUMN idPeriodo INT REFERENCES periodo_matricula(idPeriodo);
ALTER TABLE convocatoria ADD COLUMN idSede INT REFERENCES sede(idSede);
ALTER TABLE convocatoria ADD COLUMN cupos INT CHECK (cupos > 0);
ALTER TABLE convocatoria ADD COLUMN idTipoPublico INT REFERENCES tipo_publico(idTipoPublico);

-- ===================== 4. Preinscripción ligada a la convocatoria =====================

ALTER TABLE preinscripcion ADD COLUMN idConvocatoria INT REFERENCES convocatoria(idConvocatoria);

-- Las preinscripciones que ya existen pasan a una convocatoria general de su periodo
INSERT INTO convocatoria (nombre, fecha_inicio, fecha_fin, descripcion, idTipoconvo, idPeriodo)
SELECT left(pm.nombre || ' · General', 50), pm.fecha_inicio::date, pm.fecha_fin::date,
       'Creada al migrar las preinscripciones del periodo.',
       (SELECT idTipoconvo FROM tipo_convocatoria WHERE nombre = 'General'), pm.idPeriodo
  FROM periodo_matricula pm
 WHERE EXISTS (SELECT 1 FROM preinscripcion pr WHERE pr.idPeriodo = pm.idPeriodo);

UPDATE preinscripcion pr SET idConvocatoria = c.idConvocatoria
  FROM convocatoria c WHERE c.idPeriodo = pr.idPeriodo;

ALTER TABLE preinscripcion ALTER COLUMN idConvocatoria SET NOT NULL;
ALTER TABLE preinscripcion DROP CONSTRAINT uq_preinscripcion_periodo;
-- El periodo sale de la convocatoria: no se guarda dos veces
ALTER TABLE preinscripcion DROP COLUMN idPeriodo;
ALTER TABLE preinscripcion ADD CONSTRAINT uq_preinscripcion_convocatoria UNIQUE (idConvocatoria, documento);

-- Experiencia, acudiente completo (menores), autorización de datos y fecha del último cambio de estado.
-- La edad no se guarda: sale de fecha_nacimiento.
ALTER TABLE preinscripcion ADD COLUMN experiencia VARCHAR(300);
ALTER TABLE preinscripcion ADD COLUMN idTipoDocAcudiente INT REFERENCES tipo_documento(idTipoDocumento);
ALTER TABLE preinscripcion ADD COLUMN documento_acudiente VARCHAR(20);
ALTER TABLE preinscripcion ADD COLUMN email_acudiente VARCHAR(100);
ALTER TABLE preinscripcion ADD COLUMN autoriza_datos BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE preinscripcion ADD COLUMN fecha_estado TIMESTAMP;
UPDATE preinscripcion SET fecha_estado = COALESCE(fecha_confirmacion, creado);
ALTER TABLE preinscripcion ALTER COLUMN fecha_estado SET DEFAULT (now() AT TIME ZONE 'America/Bogota');
ALTER TABLE preinscripcion ALTER COLUMN fecha_estado SET NOT NULL;
-- Estudiante que se inscribió en la sede a partir de esta preinscripción
ALTER TABLE preinscripcion ADD COLUMN idEstudiante INT REFERENCES estudiante(idEstudiante);

CREATE INDEX ix_preinscripcion_convocatoria ON preinscripcion (idConvocatoria, idEstado);

-- ===================== 5. Responsables y pagos =====================

-- Cada responsable de un estudiante es acudiente, paga, o las dos cosas
ALTER TABLE estudiante_responsable ADD COLUMN es_acudiente BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE estudiante_responsable ADD COLUMN paga BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE estudiante_responsable ADD CONSTRAINT ck_responsable_rol CHECK (es_acudiente OR paga);

-- El pago guarda la persona que paga (el estudiante adulto o uno de sus responsables).
-- Antes exigía un acudiente y, si pagaba el propio estudiante, se le creaba un acudiente de sí mismo.
ALTER TABLE pago ADD COLUMN idPersona INT REFERENCES persona(idPersona);
UPDATE pago pg SET idPersona = a.idPersona FROM acudiente a WHERE a.idAcudiente = pg.idAcudiente;
ALTER TABLE pago ALTER COLUMN idPersona SET NOT NULL;
ALTER TABLE pago DROP COLUMN idAcudiente;
CREATE INDEX ix_pago_persona ON pago (idPersona);

-- Limpieza: esos acudientes "de sí mismos" ya no se usan (no responden por ningún estudiante)
DELETE FROM acudiente a
 WHERE NOT EXISTS (SELECT 1 FROM estudiante_responsable r WHERE r.idAcudiente = a.idAcudiente)
   AND EXISTS (SELECT 1 FROM estudiante e WHERE e.idPersona = a.idPersona);

-- ===================== 6. Matrícula: plan, cuotas, términos y cambios de estado =====================

ALTER TABLE matricula ADD COLUMN idPlan INT REFERENCES plan(idPlan);
ALTER TABLE matricula ADD COLUMN cuotas INT CHECK (cuotas > 0);
-- Versión de los términos que aceptó el estudiante o su acudiente al matricularse
ALTER TABLE matricula ADD COLUMN terminos_version VARCHAR(10);

-- Fecha del último cambio de estado del cobro (pendiente, pagada, vencida, mora)
ALTER TABLE mensualidad ADD COLUMN fecha_estado TIMESTAMP;

COMMIT;
