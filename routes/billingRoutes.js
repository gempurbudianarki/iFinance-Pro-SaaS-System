const express = require('express');
const router = express.Router();
const billingController = require('../controllers/billingController');
const { isAuthenticated, hasRole } = require('../middleware/authMiddleware');

router.get('/select-plan', isAuthenticated, hasRole(['owner']), billingController.getSelectPlanPage);
router.post('/billing/select-trial', isAuthenticated, hasRole(['owner']), billingController.postSelectTrial);
router.get('/finance/billing', isAuthenticated, hasRole(['owner']), billingController.getBillingPage);
router.post('/finance/billing/pay', isAuthenticated, hasRole(['owner']), billingController.uploadMiddleware, billingController.postPay);
router.post('/billing/pay', isAuthenticated, hasRole(['owner']), billingController.uploadMiddleware, billingController.postPay);

module.exports = router;
