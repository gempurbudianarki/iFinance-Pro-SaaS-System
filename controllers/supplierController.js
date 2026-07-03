const Supplier = require('../models/supplierModel');
const Branch = require('../models/branchModel');
const Finance = require('../models/financeModel');
const db = require('../config/db');

exports.getSuppliersPage = async (req, res) => {
    try {
        const branchId = req.session.branchId || null;
        const companyId = req.session.companyId;
        
        const suppliers = await Supplier.getAllSuppliers(companyId) || [];
        const purchaseOrders = await Supplier.getAllPurchaseOrders(companyId, branchId) || [];
        const products = await Finance.getProductsByBranch(companyId, branchId) || [];
        
        let branches = [];
        if (req.session.userRole === 'owner') {
            branches = await Branch.getAll(companyId) || [];
        } else {
            const allBranches = await Branch.getAll(companyId) || [];
            branches = allBranches.filter(b => b.id === req.session.branchId);
        }

        res.render('suppliers', {
            suppliers,
            purchaseOrders,
            products,
            branches,
            user: {
                name: req.session.userName,
                role: req.session.userRole,
                branchId: branchId
            }
        });
    } catch (error) {
        res.status(500).send("Gagal memuat halaman supplier & restok: " + error.message);
    }
};

exports.addSupplier = async (req, res) => {
    try {
        const { name, contact, address } = req.body;
        await Supplier.createSupplier(req.session.companyId, name, contact, address);
        res.redirect('/finance/suppliers');
    } catch (error) {
        res.status(500).send("Gagal menambah data supplier: " + error.message);
    }
};

exports.editSupplier = async (req, res) => {
    try {
        const { id, name, contact, address } = req.body;
        await Supplier.updateSupplier(req.session.companyId, id, name, contact, address);
        res.redirect('/finance/suppliers');
    } catch (error) {
        res.status(500).send("Gagal mengubah data supplier: " + error.message);
    }
};

exports.removeSupplier = async (req, res) => {
    try {
        const { id } = req.params;
        await Supplier.deleteSupplier(req.session.companyId, id);
        res.redirect('/finance/suppliers');
    } catch (error) {
        res.status(500).send("Gagal menghapus supplier: " + error.message);
    }
};

exports.processRestock = async (req, res) => {
    try {
        const userRole = req.session.userRole;
        const userBranchId = req.session.branchId;
        const companyId = req.session.companyId;
        const AuditLog = require('../models/auditModel');
        
        let { branch_id, product_id, supplier_id, quantity, cost_price, imeis } = req.body;
        
        // Secure branch assignment
        if (userRole !== 'owner') {
            branch_id = userBranchId;
        }

        // Security check: Verify product exists and belongs to the selected branch and company
        const [prodRows] = await db.query(
            'SELECT branch_id, model_name, variant, selling_price FROM products WHERE id = ? AND branch_id = ? AND company_id = ?', 
            [product_id, branch_id, companyId]
        );
        if (prodRows.length === 0) {
            return res.status(403).send('Akses ditolak: Produk tidak terdaftar di cabang tersebut atau terjadi pelanggaran keamanan tenant.');
        }

        // 1. Validasi Margin Keuntungan Negatif
        if (parseFloat(cost_price) > parseFloat(prodRows[0].selling_price)) {
            return res.status(400).send(`Gagal memproses PO: Harga modal restok (Rp ${parseFloat(cost_price).toLocaleString('id-ID')}) tidak boleh melebihi harga jual saat ini (Rp ${parseFloat(prodRows[0].selling_price).toLocaleString('id-ID')}).`);
        }

        // 2. Validasi Jumlah IMEI sesuai Qty
        const imeiList = (imeis || '').split(',').map(i => i.trim()).filter(i => i.length > 0);
        if (imeiList.length !== parseInt(quantity)) {
            return res.status(400).send(`Gagal memproses PO: Jumlah IMEI yang diinput (${imeiList.length}) harus sama dengan Qty restok (${quantity}).`);
        }

        await Supplier.createPurchaseOrder(companyId, branch_id, product_id, supplier_id, quantity, cost_price, imeis);

        // Audit Log
        AuditLog.log(
            req.session.userId,
            req.session.userName,
            req.session.userRole,
            'Restock Processed',
            `Menerima pasokan ${quantity} unit ${prodRows[0].model_name} (${prodRows[0].variant}) [IMEI: ${imeis}] dari Supplier ID ${supplier_id}`,
            req.ip
        );

        res.redirect('/finance/suppliers');
    } catch (error) {
        res.status(500).send("Gagal memproses transaksi restok pasokan: " + error.message);
    }
};
