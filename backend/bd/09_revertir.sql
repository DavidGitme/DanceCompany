-- DanceFlow - Deshace 09_castings_talleres.sql.
-- Borra los castings, sus participantes, las sesiones de taller y los campos nuevos de taller.
-- Si ya hay datos reales, exportarlos antes desde una rama de respaldo de Neon.

BEGIN;

DROP TABLE casting_participante;
DROP TABLE casting;
DROP TABLE taller_sesion;

ALTER TABLE taller DROP CONSTRAINT ck_taller_cupos;
ALTER TABLE taller DROP COLUMN idSede, DROP COLUMN idAula, DROP COLUMN idInstructor,
    DROP COLUMN idEstilo, DROP COLUMN cupos;

DELETE FROM roles_permisos
WHERE idPermiso IN (SELECT idPermiso FROM permisos WHERE descripcion IN ('castings', 'agenda'));
DELETE FROM permisos WHERE descripcion IN ('castings', 'agenda');
DELETE FROM estados WHERE categoria IN ('casting', 'casting_participante');

COMMIT;
