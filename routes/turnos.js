const express = require('express');
const router  = express.Router();
const { verifyToken, soloAdmin } = require('../middleware/auth');
const {
  listarTurnos,
  obtenerTurno,
  crearTurno,
  actualizarTurno,
  eliminarTurno
} = require('../controllers/turnosController');

// Todas las rutas requieren JWT
router.use(verifyToken);

router.get('/',     listarTurnos);
router.get('/:id',  obtenerTurno);
router.post('/',    crearTurno);
router.put('/:id',  actualizarTurno);
router.delete('/:id', soloAdmin, eliminarTurno);  // solo admin puede borrar

module.exports = router;
