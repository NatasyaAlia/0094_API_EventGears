const express = require('express');
const router = express.Router();
const {
  createLoanRequest,
  getAllLoans,
  getLoanById,
  approveLoan,
  rejectLoan,
  cancelLoan,
} = require('../controllers/loanController');
const { verifyToken, requireAdmin } = require('../middlewares/authMiddleware');

router.post('/', verifyToken, createLoanRequest);
router.get('/', verifyToken, getAllLoans);
router.get('/:id', verifyToken, getLoanById);
router.patch('/:id/approve', verifyToken, requireAdmin, approveLoan);
router.patch('/:id/reject', verifyToken, requireAdmin, rejectLoan);
router.patch('/:id/cancel', verifyToken, cancelLoan);

module.exports = router;