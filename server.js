require('dotenv').config();
const express = require('express');
const path    = require('path');

const authRoutes    = require('./routes/auth');
const turnosRoutes  = require('./routes/turnos');
const medicosRoutes = require('./routes/medicos');

const app  = express();
const PORT = process.env.PORT || 3306;

// ── Middlewares globales ──────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Rutas de la API ───────────────────────────────────────────
app.use('/api/auth',    authRoutes);
app.use('/api/turnos',  turnosRoutes);
app.use('/api/medicos', medicosRoutes);

// ── Ruta raíz: sirve el frontend ──────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Manejo global de errores ──────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Error no manejado:', err.stack);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

// ── Iniciar servidor ──────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🏥 Servidor corriendo en http://localhost:${PORT}`);
});
