const express = require('express');
const router  = express.Router();
const { verifyToken, soloAdmin } = require('../middleware/auth');
const {
  listarMedicos,
  obtenerMedico,
  crearMedico,
  actualizarMedico,
  eliminarMedico
} = require('../controllers/medicosController');

router.use(verifyToken);

router.get('/',     listarMedicos);
router.get('/:id',  obtenerMedico);
router.post('/',    soloAdmin, crearMedico);
router.put('/:id',  soloAdmin, actualizarMedico);
router.delete('/:id', soloAdmin, eliminarMedico);

module.exports = router;
