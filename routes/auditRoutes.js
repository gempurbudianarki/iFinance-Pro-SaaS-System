const express = require('express');
const router = express.Router();
const auditController = require('../controllers/auditController');
const { isAuthenticated, hasRole } = require('../middleware/authMiddleware');

router.get('/audit-logs', isAuthenticated, hasRole(['owner', 'super_admin']), auditController.getAuditLogsPage);

module.exports = router;
