const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     process.env.DB_PORT     || 3306,
  database: process.env.DB_NAME     || 'turnos_medicos',
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit:    10,
});

// Verificar conexión al arrancar
pool.getConnection()
  .then(conn => {
    console.log('Conectado a MySQL (XAMPP)');
    conn.release();
  })
  .catch(err => {
    console.error('Error al conectar con MySQL:', err.message);
    process.exit(1);
  });

module.exports = pool;
