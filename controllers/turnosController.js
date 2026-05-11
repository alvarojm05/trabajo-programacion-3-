const pool = require('../db');

/* ─────────────────────────────────────────────
   GET /api/turnos
   Lista todos los turnos (admin) o solo los del
   paciente logueado (rol paciente).
───────────────────────────────────────────── */
async function listarTurnos(req, res) {
  try {
    let query, params;

    if (req.user.rol === 'admin') {
      query = `
        SELECT t.id, t.fecha, t.hora, t.motivo, t.estado, t.fecha_creacion,
               p.dni, u.nombre AS paciente,
               m.nombre AS medico, e.nombre AS especialidad
        FROM   turnos t
        JOIN   pacientes p    ON p.id = t.id_paciente
        JOIN   usuarios  u    ON u.id = p.id_usuario
        JOIN   medicos   m    ON m.id = t.id_medico
        JOIN   especialidades e ON e.id = m.id_especialidad
        ORDER  BY t.fecha DESC, t.hora DESC`;
      params = [];
    } else {
      // Obtener id_paciente del usuario logueado
      const pac = await pool.query(
        'SELECT id FROM pacientes WHERE id_usuario = $1', [req.user.id]
      );
      if (pac.rows.length === 0) {
        return res.status(404).json({ error: 'Perfil de paciente no encontrado.' });
      }
      query = `
        SELECT t.id, t.fecha, t.hora, t.motivo, t.estado, t.fecha_creacion,
               m.nombre AS medico, e.nombre AS especialidad
        FROM   turnos t
        JOIN   medicos   m    ON m.id = t.id_medico
        JOIN   especialidades e ON e.id = m.id_especialidad
        WHERE  t.id_paciente = $1
        ORDER  BY t.fecha DESC, t.hora DESC`;
      params = [pac.rows[0].id];
    }

    const result = await pool.query(query, params);
    return res.json(result.rows);

  } catch (err) {
    console.error('Error listarTurnos:', err.message);
    return res.status(500).json({ error: 'Error al obtener turnos.' });
  }
}

/* ─────────────────────────────────────────────
   GET /api/turnos/:id
───────────────────────────────────────────── */
async function obtenerTurno(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT t.*, u.nombre AS paciente, m.nombre AS medico, e.nombre AS especialidad
       FROM   turnos t
       JOIN   pacientes p    ON p.id = t.id_paciente
       JOIN   usuarios  u    ON u.id = p.id_usuario
       JOIN   medicos   m    ON m.id = t.id_medico
       JOIN   especialidades e ON e.id = m.id_especialidad
       WHERE  t.id = $1`, [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Turno no encontrado.' });
    }
    return res.json(result.rows[0]);

  } catch (err) {
    console.error('Error obtenerTurno:', err.message);
    return res.status(500).json({ error: 'Error al obtener turno.' });
  }
}

/* ─────────────────────────────────────────────
   POST /api/turnos
   Llama al stored procedure sp_registrar_turno
   para validar y registrar el turno.
───────────────────────────────────────────── */
async function crearTurno(req, res) {
  const { id_medico, fecha, hora, motivo } = req.body;

  if (!id_medico || !fecha || !hora) {
    return res.status(400).json({ error: 'id_medico, fecha y hora son requeridos.' });
  }

  try {
    // Obtener id_paciente desde el usuario logueado
    const pac = await pool.query(
      'SELECT id FROM pacientes WHERE id_usuario = $1', [req.user.id]
    );
    if (pac.rows.length === 0) {
      return res.status(404).json({ error: 'Perfil de paciente no encontrado.' });
    }

    const id_paciente = pac.rows[0].id;

    // Llamar al stored procedure
    await pool.query(
      'CALL sp_registrar_turno($1, $2, $3, $4, $5)',
      [id_paciente, id_medico, fecha, hora, motivo || null]
    );

    return res.status(201).json({ mensaje: 'Turno registrado correctamente.' });

  } catch (err) {
    console.error('Error crearTurno:', err.message);
    // El stored procedure lanza RAISE EXCEPTION con mensajes descriptivos
    return res.status(400).json({ error: err.message });
  }
}

/* ─────────────────────────────────────────────
   PUT /api/turnos/:id
   Actualiza estado o motivo de un turno.
   El TRIGGER se disparará si estado = 'cancelado'
───────────────────────────────────────────── */
async function actualizarTurno(req, res) {
  const { id } = req.params;
  const { estado, motivo } = req.body;

  const estadosValidos = ['pendiente', 'atendido', 'cancelado'];
  if (estado && !estadosValidos.includes(estado)) {
    return res.status(400).json({ error: `Estado inválido. Valores permitidos: ${estadosValidos.join(', ')}.` });
  }

  try {
    const turnoExiste = await pool.query('SELECT id FROM turnos WHERE id = $1', [id]);
    if (turnoExiste.rows.length === 0) {
      return res.status(404).json({ error: 'Turno no encontrado.' });
    }

    const result = await pool.query(
      `UPDATE turnos
       SET estado = COALESCE($1, estado),
           motivo = COALESCE($2, motivo)
       WHERE id = $3
       RETURNING *`,
      [estado || null, motivo || null, id]
    );

    return res.json({ mensaje: 'Turno actualizado.', turno: result.rows[0] });

  } catch (err) {
    console.error('Error actualizarTurno:', err.message);
    return res.status(500).json({ error: 'Error al actualizar turno.' });
  }
}

/* ─────────────────────────────────────────────
   DELETE /api/turnos/:id
   Elimina un turno (solo admin).
───────────────────────────────────────────── */
async function eliminarTurno(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'DELETE FROM turnos WHERE id = $1 RETURNING id', [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Turno no encontrado.' });
    }
    return res.json({ mensaje: `Turno ${id} eliminado.` });

  } catch (err) {
    console.error('Error eliminarTurno:', err.message);
    return res.status(500).json({ error: 'Error al eliminar turno.' });
  }
}

module.exports = { listarTurnos, obtenerTurno, crearTurno, actualizarTurno, eliminarTurno };
