-- DanceFlow - 09: castings (examen de nivelación), agenda y talleres por sesiones.
-- (PostgreSQL / Neon). Para bases que ya tienen 01 a 08.
--
-- Se ejecuta UNA sola vez y completa (BEGIN ... COMMIT): si algo falla no queda nada a medias.
-- No borra ni modifica filas existentes. Para deshacerla: 09_revertir.sql.
-- Antes de ejecutarlo en Neon: crear una rama (branch) de respaldo desde el panel.
-- No crea procedimientos, funciones ni triggers: las reglas que dependen de otras tablas
-- (aula de la sede, cruces de horario, cupos) se validan en el backend.

BEGIN;

-- ===================== 1. Estados, permisos =====================

-- Estados del casting y de cada participante (se buscan por nombre y categoría)
INSERT INTO estados (nombre, categoria, descripcion, orden) VALUES
('Programado', 'casting',              'Casting programado',          1),
('Realizado',  'casting',              'Casting realizado',           2),
('Cancelado',  'casting',              'Casting cancelado',           3),
('Citado',     'casting_participante', 'Citado al casting',           1),
('Evaluado',   'casting_participante', 'Evaluado por el instructor',  2),
('No asistio', 'casting_participante', 'No se presentó al casting',   3)
ON CONFLICT (nombre, categoria) DO NOTHING;

-- Módulos nuevos del panel: castings y agenda (de programas y de instructores)
INSERT INTO permisos (descripcion) VALUES ('castings'), ('agenda')
ON CONFLICT (descripcion) DO NOTHING;

-- El Administrador tiene todos los módulos
INSERT INTO roles_permisos (idRol, idPermiso)
SELECT r.idRol, p.idPermiso
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'Administrador'
  AND p.descripcion IN ('castings', 'agenda')
ON CONFLICT DO NOTHING;

-- ===================== 2. Casting =====================

-- Sesión de casting: la programa el administrador y la evalúa el instructor asignado.
-- Individual = un solo cupo. El aula debe ser de la sede (lo valida el backend).
CREATE TABLE casting (
    idCasting    SERIAL PRIMARY KEY,
    tipo         VARCHAR(15) NOT NULL,
    fecha        DATE NOT NULL,
    hora_inicio  TIME NOT NULL,
    hora_fin     TIME NOT NULL,
    idSede       INT NOT NULL REFERENCES sede(idSede),
    idAula       INT NOT NULL REFERENCES aula(idAula),
    idInstructor INT NOT NULL REFERENCES instructor(idInstructor),
    idEstilo     INT NOT NULL REFERENCES estilo(idEstilo),
    cupos        INT NOT NULL,
    observacion  VARCHAR(300),
    idEstado     INT NOT NULL REFERENCES estados(idEstado),
    CONSTRAINT ck_casting_tipo  CHECK (tipo IN ('Individual', 'Grupal')),
    CONSTRAINT ck_casting_cupos CHECK (cupos > 0 AND (tipo = 'Grupal' OR cupos = 1)),
    CONSTRAINT ck_casting_horas CHECK (hora_fin > hora_inicio)
);
CREATE INDEX ix_casting_aula_fecha ON casting (idAula, fecha);
CREATE INDEX ix_casting_instructor_fecha ON casting (idInstructor, fecha);

-- Cada persona citada: un aspirante de pre-matrícula o un estudiante, nunca los dos.
-- Evaluado exige calificación y nivel; Citado y No asistio no los llevan (backend).
CREATE TABLE casting_participante (
    idParticipante   SERIAL PRIMARY KEY,
    idCasting        INT NOT NULL REFERENCES casting(idCasting),
    idPreinscripcion INT REFERENCES preinscripcion(idPreinscripcion),
    idEstudiante     INT REFERENCES estudiante(idEstudiante),
    calificacion     NUMERIC(2,1),
    idNivelAsignado  INT REFERENCES nivel(idNivel),
    observacion      VARCHAR(300),
    idEstado         INT NOT NULL REFERENCES estados(idEstado),
    CONSTRAINT ck_participante_origen CHECK ((idPreinscripcion IS NULL) <> (idEstudiante IS NULL)),
    CONSTRAINT ck_participante_calificacion CHECK (calificacion BETWEEN 0 AND 5),
    CONSTRAINT uq_participante_preinscripcion UNIQUE (idCasting, idPreinscripcion),
    CONSTRAINT uq_participante_estudiante UNIQUE (idCasting, idEstudiante)
);
CREATE INDEX ix_participante_estudiante ON casting_participante (idEstudiante);
CREATE INDEX ix_participante_preinscripcion ON casting_participante (idPreinscripcion);

-- ===================== 3. Talleres =====================

-- Datos fijos del taller. Opcionales en la base para no romper los talleres que ya
-- existen; el backend los exige al crear o editar.
ALTER TABLE taller ADD COLUMN idSede INT REFERENCES sede(idSede);
ALTER TABLE taller ADD COLUMN idAula INT REFERENCES aula(idAula);
ALTER TABLE taller ADD COLUMN idInstructor INT REFERENCES instructor(idInstructor);
ALTER TABLE taller ADD COLUMN idEstilo INT REFERENCES estilo(idEstilo);
ALTER TABLE taller ADD COLUMN cupos INT;
ALTER TABLE taller ADD CONSTRAINT ck_taller_cupos CHECK (cupos > 0);

-- Cada fecha en que se dicta el taller (un taller puede tener varias sesiones)
CREATE TABLE taller_sesion (
    idSesion    SERIAL PRIMARY KEY,
    idTaller    INT NOT NULL REFERENCES taller(idTaller),
    fecha       DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin    TIME NOT NULL,
    CONSTRAINT ck_taller_sesion_horas CHECK (hora_fin > hora_inicio),
    CONSTRAINT uq_taller_sesion UNIQUE (idTaller, fecha, hora_inicio)
);
CREATE INDEX ix_taller_sesion_fecha ON taller_sesion (fecha);

COMMIT;
