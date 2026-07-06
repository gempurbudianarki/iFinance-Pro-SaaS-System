const express = require('express');
const router = express.Router();
const financeController = require('../controllers/financeController');
const { isAuthenticated, hasRole } = require('../middleware/authMiddleware');

// Alamat: http://localhost:3000/finance/dashboard
router.get('/dashboard', isAuthenticated, hasRole(['owner', 'manager']), financeController.getDashboardPage);

// Alamat: http://localhost:3000/finance/cashier
router.get('/cashier', isAuthenticated, financeController.getCashierPage);

// Alamat: http://localhost:3000/finance
router.get('/', isAuthenticated, hasRole(['owner', 'manager']), financeController.getFinancePage);

// Jalur Aksi Form Input
router.post('/product/add', isAuthenticated, hasRole(['owner', 'manager']), financeController.createProduct);
router.post('/income', isAuthenticated, financeController.addIncome); // Cashier sales allowed for all
router.post('/expense', isAuthenticated, hasRole(['owner', 'manager']), financeController.addExpense);

// Jalur Log & Excel
router.get('/logs', isAuthenticated, hasRole(['owner', 'manager']), financeController.getLogsPage);
router.get('/export/excel', isAuthenticated, hasRole(['owner', 'manager']), financeController.exportExcel);

// Jalur CRUD Karyawan (Alamat: http://localhost:3000/finance/employees)
router.get('/employees', isAuthenticated, hasRole(['owner', 'manager']), financeController.getEmployeePage);
router.post('/employees/add', isAuthenticated, hasRole(['owner', 'manager']), financeController.addEmployee);
router.post('/employees/edit', isAuthenticated, hasRole(['owner', 'manager']), financeController.editEmployee);
router.get('/employees/delete/:id', isAuthenticated, hasRole(['owner', 'manager']), financeController.removeEmployee);
router.post('/salary/pay', isAuthenticated, hasRole(['owner', 'manager']), financeController.processSalary);

// Jalur CRUD Produk Gudang & Biaya Operasional
router.post('/product/edit', isAuthenticated, hasRole(['owner', 'manager']), financeController.editProduct);
router.get('/product/delete/:id', isAuthenticated, hasRole(['owner', 'manager']), financeController.removeProduct);
router.post('/expense/edit', isAuthenticated, hasRole(['owner', 'manager']), financeController.editExpense);
router.get('/expense/delete/:id', isAuthenticated, hasRole(['owner', 'manager']), financeController.removeExpense);

// Tiket Bantuan / Dukungan Teknis Klien
router.get('/support', isAuthenticated, hasRole(['owner', 'manager']), financeController.getSupportPage);
router.post('/support/add', isAuthenticated, hasRole(['owner', 'manager']), financeController.postAddSupportTicket);

// Manajemen Retur Unit & Refund
router.get('/returns', isAuthenticated, hasRole(['owner', 'manager']), financeController.getReturnsPage);
router.post('/returns/process', isAuthenticated, hasRole(['owner', 'manager']), financeController.processReturn);

module.exports = router;