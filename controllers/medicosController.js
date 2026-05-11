const pool = require('../db');

async function listarMedicos(req, res) {
  try {
    const result = await pool.query(
      `SELECT m.id, m.nombre, m.matricula, m.email, m.telefono, m.activo,
              e.nombre AS especialidad
       FROM   medicos m
       JOIN   especialidades e ON e.id = m.id_especialidad
       WHERE  m.activo = TRUE
       ORDER  BY m.nombre`
    );
    return res.json(result.rows);
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener médicos.' });
  }
}

async function obtenerMedico(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT m.*, e.nombre AS especialidad
       FROM medicos m
       JOIN especialidades e ON e.id = m.id_especialidad
       WHERE m.id = $1`, [id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Médico no encontrado.' });
    return res.json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener médico.' });
  }
}

async function crearMedico(req, res) {
  const { nombre, matricula, id_especialidad, email, telefono } = req.body;
  if (!nombre || !matricula || !id_especialidad || !email) {
    return res.status(400).json({ error: 'nombre, matricula, id_especialidad y email son requeridos.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO medicos (nombre, matricula, id_especialidad, email, telefono)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [nombre, matricula, id_especialidad, email, telefono || null]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.message.includes('duplicate key')) {
      return res.status(409).json({ error: 'Ya existe un médico con esa matrícula o email.' });
    }
    return res.status(500).json({ error: 'Error al crear médico.' });
  }
}

async function actualizarMedico(req, res) {
  const { id } = req.params;
  const { nombre, telefono, activo } = req.body;
  try {
    const result = await pool.query(
      `UPDATE medicos
       SET nombre   = COALESCE($1, nombre),
           telefono = COALESCE($2, telefono),
           activo   = COALESCE($3, activo)
       WHERE id = $4 RETURNING *`,
      [nombre || null, telefono || null, activo ?? null, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Médico no encontrado.' });
    return res.json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ error: 'Error al actualizar médico.' });
  }
}

async function eliminarMedico(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM medicos WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Médico no encontrado.' });
    return res.json({ mensaje: `Médico ${id} eliminado.` });
  } catch (err) {
    return res.status(500).json({ error: 'Error al eliminar médico.' });
  }
}

module.exports = { listarMedicos, obtenerMedico, crearMedico, actualizarMedico, eliminarMedico };
