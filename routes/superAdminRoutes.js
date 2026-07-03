const express = require('express');
const router = express.Router();
const superAdminController = require('../controllers/superAdminController');
const { isAuthenticated, hasRole } = require('../middleware/authMiddleware');

// Kunci rute super-admin hanya untuk pengguna dengan role 'super_admin'
router.get('/super-admin/dashboard', isAuthenticated, hasRole(['super_admin']), superAdminController.getDashboard);
router.get('/super-admin/companies', isAuthenticated, hasRole(['super_admin']), superAdminController.getCompaniesPage);
router.post('/super-admin/companies/add', isAuthenticated, hasRole(['super_admin']), superAdminController.postAddCompany);
router.post('/super-admin/companies/extend', isAuthenticated, hasRole(['super_admin']), superAdminController.postExtendCompany);
router.post('/super-admin/companies/suspend', isAuthenticated, hasRole(['super_admin']), superAdminController.postSuspendCompany);
router.post('/super-admin/companies/unsuspend', isAuthenticated, hasRole(['super_admin']), superAdminController.postUnsuspendCompany);
router.post('/super-admin/invoices/approve', isAuthenticated, hasRole(['super_admin']), superAdminController.postApproveInvoice);
router.post('/super-admin/invoices/reject', isAuthenticated, hasRole(['super_admin']), superAdminController.postRejectInvoice);

module.exports = router;
