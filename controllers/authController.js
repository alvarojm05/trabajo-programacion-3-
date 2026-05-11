const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const pool    = require('../db');

/**
 * POST /api/auth/register
 * Registra un nuevo usuario y crea su registro de paciente.
 */
async function register(req, res) {
  const { nombre, email, password, dni, fecha_nac, telefono, obra_social } = req.body;

  if (!nombre || !email || !password || !dni) {
    return res.status(400).json({ error: 'Nombre, email, password y DNI son requeridos.' });
  }

  // Transacción: insertar usuario + paciente como unidad atómica
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Verificar si el email ya existe
    const existe = await client.query('SELECT id FROM usuarios WHERE email = $1', [email]);
    if (existe.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'El email ya está registrado.' });
    }

    // Hashear la contraseña con bcrypt
    const password_hash = await bcrypt.hash(password, 10);

    // Insertar usuario
    const resUsuario = await client.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol)
       VALUES ($1, $2, $3, 'paciente') RETURNING id, nombre, email, rol`,
      [nombre, email, password_hash]
    );
    const usuario = resUsuario.rows[0];

    // Insertar paciente vinculado al usuario
    await client.query(
      `INSERT INTO pacientes (id_usuario, dni, fecha_nac, telefono, obra_social)
       VALUES ($1, $2, $3, $4, $5)`,
      [usuario.id, dni, fecha_nac || null, telefono || null, obra_social || null]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      mensaje: 'Usuario registrado correctamente.',
      usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email }
    });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error en register:', err.message);

    if (err.message.includes('duplicate key') && err.message.includes('dni')) {
      return res.status(409).json({ error: 'El DNI ya está registrado.' });
    }
    return res.status(500).json({ error: 'Error interno al registrar usuario.' });
  } finally {
    client.release();
  }
}

/**
 * POST /api/auth/login
 * Autentica al usuario y devuelve un JWT.
 */
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email y password son requeridos.' });
  }

  try {
    const result = await pool.query(
      'SELECT id, nombre, email, password_hash, rol FROM usuarios WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const usuario = result.rows[0];
    const passwordOk = await bcrypt.compare(password, usuario.password_hash);

    if (!passwordOk) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    // Generar JWT con datos relevantes del usuario
    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, rol: usuario.rol, nombre: usuario.nombre },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.json({
      mensaje: 'Login exitoso.',
      token,
      usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol }
    });

  } catch (err) {
    console.error('Error en login:', err.message);
    return res.status(500).json({ error: 'Error interno en el login.' });
  }
}

module.exports = { register, login };
