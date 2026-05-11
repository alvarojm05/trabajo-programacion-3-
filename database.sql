- ============================================================
--  TP3 - Sistema de Turnos Médicos
--  Versión MySQL (XAMPP)
-- ============================================================

CREATE DATABASE IF NOT EXISTS turnos_medicos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE turnos_medicos;

-- ── TABLAS ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS usuarios (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    nombre         VARCHAR(100)  NOT NULL,
    email          VARCHAR(150)  UNIQUE NOT NULL,
    password_hash  VARCHAR(255)  NOT NULL,
    rol            VARCHAR(20)   DEFAULT 'paciente',
    fecha_registro TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS especialidades (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(100) UNIQUE NOT NULL,
    descripcion TEXT
);

CREATE TABLE IF NOT EXISTS medicos (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    nombre          VARCHAR(100) NOT NULL,
    matricula       VARCHAR(30)  UNIQUE NOT NULL,
    id_especialidad INT NOT NULL,
    email           VARCHAR(150) UNIQUE NOT NULL,
    telefono        VARCHAR(30),
    activo          TINYINT(1)   DEFAULT 1,
    FOREIGN KEY (id_especialidad) REFERENCES especialidades(id)
);

CREATE TABLE IF NOT EXISTS pacientes (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario   INT NOT NULL UNIQUE,
    dni          VARCHAR(20) UNIQUE NOT NULL,
    fecha_nac    DATE,
    telefono     VARCHAR(30),
    obra_social  VARCHAR(100),
    cancelaciones INT DEFAULT 0,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS turnos (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    id_paciente    INT  NOT NULL,
    id_medico      INT  NOT NULL,
    fecha          DATE NOT NULL,
    hora           TIME NOT NULL,
    motivo         TEXT,
    estado         VARCHAR(20)  DEFAULT 'pendiente',
    fecha_creacion TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY turno_unico (id_medico, fecha, hora),
    FOREIGN KEY (id_paciente) REFERENCES pacientes(id),
    FOREIGN KEY (id_medico)   REFERENCES medicos(id)
);

-- ── STORED PROCEDURE ─────────────────────────────────────────
-- Verifica conflictos y registra el turno.

DELIMITER $$

CREATE PROCEDURE sp_registrar_turno(
    IN p_id_paciente INT,
    IN p_id_medico   INT,
    IN p_fecha       DATE,
    IN p_hora        TIME,
    IN p_motivo      TEXT
)
BEGIN
    DECLARE v_conflicto_medico   INT DEFAULT 0;
    DECLARE v_conflicto_paciente INT DEFAULT 0;

    -- Verificar si el médico ya tiene turno en ese horario
    SELECT COUNT(*) INTO v_conflicto_medico
    FROM turnos
    WHERE id_medico = p_id_medico
      AND fecha     = p_fecha
      AND hora      = p_hora
      AND estado   <> 'cancelado';

    IF v_conflicto_medico > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El médico ya tiene un turno asignado en ese horario.';
    END IF;

    -- Verificar si el paciente ya tiene turno pendiente ese día con ese médico
    SELECT COUNT(*) INTO v_conflicto_paciente
    FROM turnos
    WHERE id_paciente = p_id_paciente
      AND id_medico   = p_id_medico
      AND fecha       = p_fecha
      AND estado      = 'pendiente';

    IF v_conflicto_paciente > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El paciente ya tiene un turno pendiente con ese médico ese día.';
    END IF;

    -- Insertar el turno
    INSERT INTO turnos (id_paciente, id_medico, fecha, hora, motivo)
    VALUES (p_id_paciente, p_id_medico, p_fecha, p_hora, p_motivo);
END$$

DELIMITER ;

-- ── TRIGGER ──────────────────────────────────────────────────
-- Al cancelar un turno, incrementa el contador en pacientes.

DELIMITER $$

CREATE TRIGGER tr_cancelacion_turno
AFTER UPDATE ON turnos
FOR EACH ROW
BEGIN
    IF NEW.estado = 'cancelado' AND OLD.estado <> 'cancelado' THEN
        UPDATE pacientes
        SET cancelaciones = cancelaciones + 1
        WHERE id = NEW.id_paciente;
    END IF;
END$$

DELIMITER ;

-- ── DATOS DE EJEMPLO ─────────────────────────────────────────

INSERT INTO especialidades (nombre, descripcion) VALUES
('Clínica Médica',   'Atención general y diagnóstico integral.'),
('Cardiología',      'Diagnóstico y tratamiento de enfermedades del corazón.'),
('Pediatría',        'Atención médica de niños y adolescentes.'),
('Traumatología',    'Lesiones del sistema musculoesquelético.');

-- Usuarios de ejemplo (la contraseña real se hashea desde la app al registrarse)
-- Registrate desde la interfaz para tener el hash correcto.

INSERT INTO medicos (nombre, matricula, id_especialidad, email, telefono) VALUES
('Dr. Martín Pérez',    'MP-1234', 1, 'mperez@clinica.com',  '381-111-0001'),
('Dra. Laura Sosa',     'LS-5678', 2, 'lsosa@clinica.com',   '381-111-0002'),
('Dr. Roberto Flores',  'RF-9012', 3, 'rflores@clinica.com', '381-111-0003'),
('Dra. Valeria Torres', 'VT-3456', 4, 'vtorres@clinica.com', '381-111-0004');
