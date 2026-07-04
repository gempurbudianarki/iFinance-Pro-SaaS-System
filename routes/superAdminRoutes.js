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
router.post('/super-admin/settings/update', isAuthenticated, hasRole(['super_admin']), superAdminController.postUpdateSettings);
router.post('/super-admin/promos/add', isAuthenticated, hasRole(['super_admin']), superAdminController.postAddPromo);
router.post('/super-admin/promos/toggle', isAuthenticated, hasRole(['super_admin']), superAdminController.postTogglePromo);

// Pengumuman Global (Broadcasts)
router.get('/super-admin/broadcasts', isAuthenticated, hasRole(['super_admin']), superAdminController.getBroadcastsPage);
router.post('/super-admin/broadcasts/add', isAuthenticated, hasRole(['super_admin']), superAdminController.postAddBroadcast);
router.post('/super-admin/broadcasts/toggle', isAuthenticated, hasRole(['super_admin']), superAdminController.postToggleBroadcast);

// Tiket Bantuan (Support Tickets)
router.get('/super-admin/tickets', isAuthenticated, hasRole(['super_admin']), superAdminController.getTicketsPage);
router.post('/super-admin/tickets/reply', isAuthenticated, hasRole(['super_admin']), superAdminController.postReplyTicket);

// Impersonasi Toko (Login Sebagai Owner)
router.post('/super-admin/companies/impersonate', isAuthenticated, hasRole(['super_admin']), superAdminController.postImpersonateCompany);
router.get('/super-admin/impersonate/stop', isAuthenticated, superAdminController.stopImpersonating);

module.exports = router;
