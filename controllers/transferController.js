const Transfer = require('../models/transferModel');
const Branch = require('../models/branchModel');
const Finance = require('../models/financeModel');
const db = require('../config/db');
const AuditLog = require('../models/auditModel');

exports.getTransfersPage = async (req, res) => {
    try {
        const branchId = req.session.branchId || null;
        const companyId = req.session.companyId;
        
        const transfers = await Transfer.getAll(companyId, branchId) || [];
        const products = await Finance.getProductsByBranch(companyId, branchId) || [];
        const branches = await Branch.getAll(companyId) || [];

        res.render('transfers', {
            transfers,
            products,
            branches,
            user: {
                name: req.session.userName,
                role: req.session.userRole,
                branchId: branchId
            }
        });
    } catch (error) {
        res.status(500).send("Gagal memuat halaman transfer stok: " + error.message);
    }
};

exports.executeTransfer = async (req, res) => {
    try {
        const userRole = req.session.userRole;
        const userBranchId = req.session.branchId;
        const companyId = req.session.companyId;

        let { product_id, from_branch_id, to_branch_id, quantity } = req.body;

        // Security check: manager can only transfer from their own branch
        if (userRole !== 'owner') {
            from_branch_id = userBranchId;
        }

        if (parseInt(from_branch_id) === parseInt(to_branch_id)) {
            return res.status(400).send('Cabang asal dan tujuan tidak boleh sama.');
        }

        // Security check: Verify that product belongs to the source branch and company
        const [prodRows] = await db.query(
            'SELECT branch_id, model_name, variant FROM products WHERE id = ? AND company_id = ?', 
            [product_id, companyId]
        );
        if (prodRows.length === 0 || prodRows[0].branch_id !== parseInt(from_branch_id)) {
            return res.status(403).send('Akses ditolak: Produk tidak terdaftar di cabang asal.');
        }

        await Transfer.create(companyId, product_id, from_branch_id, to_branch_id, quantity);

        // Audit Log
        AuditLog.log(
            req.session.userId,
            req.session.userName,
            req.session.userRole,
            'Stock Transferred',
            `Mentransfer ${quantity} unit ${prodRows[0].model_name} (${prodRows[0].variant}) dari Cabang ID ${from_branch_id} ke Cabang ID ${to_branch_id}`,
            req.ip
        );

        res.redirect('/finance/transfers');
    } catch (error) {
        res.status(500).send("Gagal memproses transfer stok: " + error.message);
    }
};

exports.approveTransfer = async (req, res) => {
    try {
        const { id } = req.body;
        const userRole = req.session.userRole;
        const userBranchId = req.session.branchId;
        const companyId = req.session.companyId;

        // 1. Ambil detail transfer
        const [rows] = await db.query('SELECT * FROM stock_transfers WHERE id = ? AND company_id = ?', [id, companyId]);
        if (rows.length === 0) return res.status(404).send('Transfer tidak ditemukan.');
        
        const transfer = rows[0];
        if (transfer.status !== 'In Transit') {
            return res.status(400).send('Transfer sudah selesai diproses sebelumnya.');
        }

        // Keamanan: Hanya manager cabang tujuan atau owner yang boleh menyetujui
        if (userRole !== 'owner' && parseInt(transfer.to_branch_id) !== parseInt(userBranchId)) {
            return res.status(403).send('Akses ditolak: Hanya cabang tujuan yang dapat menyetujui penerimaan barang ini.');
        }

        // 2. Jalankan persetujuan transfer di model
        await Transfer.approve(companyId, id);

        // 3. Log Aktivitas Audit
        const [prodRows] = await db.query('SELECT model_name, variant FROM products WHERE id = ? AND company_id = ?', [transfer.product_id, companyId]);
        const prod = prodRows[0];
        AuditLog.log(
            req.session.userId,
            req.session.userName,
            req.session.userRole,
            'Transfer Approved',
            `Menyetujui penerimaan transfer ${transfer.quantity} unit ${prod.model_name} (${prod.variant}) di Cabang ID ${transfer.to_branch_id}`,
            req.ip
        );

        res.redirect('/finance/transfers');
    } catch (error) {
        res.status(500).send("Gagal menyetujui transfer stok: " + error.message);
    }
};
