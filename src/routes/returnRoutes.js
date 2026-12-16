const express = require('express');
const router = express.Router();
const { verifyReturn, getAllReturns } = require('../controllers/returnController');
const { verifyToken, requireAdmin } = require('../middlewares/authMiddleware');

router.post('/', verifyToken, requireAdmin, verifyReturn);
router.get('/', verifyToken, getAllReturns);

module.exports = router;