const express = require('express');
const router = express.Router();
const equipmentController = require('../controllers/equipmentController');
const { verifyToken, requireAdmin } = require('../middlewares/authMiddleware');

// Semua endpoint butuh login
router.use(verifyToken);

router.get('/', equipmentController.getAllEquipments);
router.get('/:id', equipmentController.getEquipmentById);
router.post('/', requireAdmin, equipmentController.createEquipment);
router.put('/:id', requireAdmin, equipmentController.updateEquipment);
router.delete('/:id', requireAdmin, equipmentController.deleteEquipment);

module.exports = router;