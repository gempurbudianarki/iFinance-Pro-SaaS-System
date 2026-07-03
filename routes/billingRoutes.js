const express = require('express');
const router = express.Router();
const billingController = require('../controllers/billingController');
const { isAuthenticated, hasRole } = require('../middleware/authMiddleware');

router.get('/finance/billing', isAuthenticated, hasRole(['owner']), billingController.getBillingPage);
router.post('/finance/billing/pay', isAuthenticated, hasRole(['owner']), billingController.uploadMiddleware, billingController.postPay);

module.exports = router;
