const db = require('../config/db');
const bcrypt = require('bcryptjs');

// Helper to add months to a date
function addMonths(date, months) {
    const d = new Date(date);
    d.setMonth(d.getMonth() + parseInt(months));
    return d;
}

exports.getDashboard = async (req, res) => {
    try {
        // 1. Total Pendapatan SaaS (dari invoice approved)
        const [revRows] = await db.query("SELECT SUM(amount) AS total FROM invoices WHERE status = 'approved'");
        const revenue = revRows[0].total || 0;

        // 2. Jumlah Perusahaan
        const [compRows] = await db.query("SELECT COUNT(*) AS total FROM companies");
        const companiesCount = compRows[0].total || 0;

        // 3. Jumlah Invoice Pending
        const [pendRows] = await db.query("SELECT COUNT(*) AS total FROM invoices WHERE status = 'pending'");
        const pendingInvoicesCount = pendRows[0].total || 0;

        // 4. List Invoice Pending
        const [pendingInvoices] = await db.query(`
            SELECT i.*, c.name AS company_name 
            FROM invoices i 
            JOIN companies c ON i.company_id = c.id 
            WHERE i.status = 'pending' 
            ORDER BY i.created_at ASC
        `);

        // 5. Ambil Pengaturan SaaS Global
        const [settingsRows] = await db.query("SELECT * FROM saas_settings WHERE id = 1");
        const saasSettings = settingsRows.length > 0 ? settingsRows[0] : { trial_days_default: 30, price_per_month: 250000.00, bank_account_info: 'BCA 8837-2911-3006 a/n PT iFinance Solusindo' };

        // 6. Ambil Semua Kode Promo
        const [promoCodes] = await db.query("SELECT * FROM promo_codes ORDER BY created_at DESC");

        res.render('super-admin/dashboard', {
            revenue,
            companiesCount,
            pendingInvoicesCount,
            pendingInvoices,
            saasSettings,
            promoCodes
        });
    } catch (error) {
        res.status(500).send('Gagal memuat dasbor Super Admin: ' + error.message);
    }
};

exports.getCompaniesPage = async (req, res) => {
    try {
        // Ambil semua perusahaan
        const [companies] = await db.query('SELECT * FROM companies ORDER BY created_at DESC');
        res.render('super-admin/companies', { companies });
    } catch (error) {
        res.status(500).send('Gagal memuat halaman manajemen ruko: ' + error.message);
    }
};

exports.postAddCompany = async (req, res) => {
    try {
        const { company_name, owner_name, email, password, billing_period } = req.body;

        // 1. Validasi keunikan email secara global
        const [existingUser] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUser.length > 0) {
            return res.status(400).send('Gagal: Email sudah digunakan oleh pengguna lain di sistem SaaS.');
        }

        // 2. Buat perusahaan
        const expiresAt = addMonths(new Date(), billing_period);
        const graceUntil = new Date(expiresAt);
        graceUntil.setDate(graceUntil.getDate() + 3); // 3 Hari masa tenggang

        const [compResult] = await db.query(
            "INSERT INTO companies (name, sub_status, sub_expires_at, grace_period_until) VALUES (?, 'active', ?, ?)",
            [company_name, expiresAt, graceUntil]
        );
        const companyId = compResult.insertId;

        // 3. Enkripsi Password & Buat User Owner Ruko
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await db.query(
            "INSERT INTO users (company_id, name, email, password, role, branch_id) VALUES (?, ?, ?, ?, 'owner', NULL)",
            [companyId, owner_name, email, hashedPassword]
        );

        res.redirect('/super-admin/companies');
    } catch (error) {
        res.status(500).send('Gagal menambahkan toko baru: ' + error.message);
    }
};

exports.postExtendCompany = async (req, res) => {
    try {
        const { id, months } = req.body;

        const [compRows] = await db.query('SELECT * FROM companies WHERE id = ?', [id]);
        if (compRows.length === 0) return res.status(404).send('Perusahaan tidak ditemukan.');

        const company = compRows[0];
        let currentExpiry = new Date(company.sub_expires_at);
        const now = new Date();

        // Jika sudah mati atau trial, perpanjang dari hari ini
        if (!company.sub_expires_at || currentExpiry < now) {
            currentExpiry = now;
        }

        const newExpiry = addMonths(currentExpiry, months);
        const newGrace = new Date(newExpiry);
        newGrace.setDate(newGrace.getDate() + 3);

        await db.query(
            "UPDATE companies SET sub_expires_at = ?, grace_period_until = ?, sub_status = 'active' WHERE id = ?",
            [newExpiry, newGrace, id]
        );

        res.redirect('/super-admin/companies');
    } catch (error) {
        res.status(500).send('Gagal memperpanjang lisensi: ' + error.message);
    }
};

exports.postSuspendCompany = async (req, res) => {
    try {
        const { id } = req.body;
        await db.query("UPDATE companies SET sub_status = 'suspended' WHERE id = ?", [id]);
        res.redirect('/super-admin/companies');
    } catch (error) {
        res.status(500).send('Gagal memblokir perusahaan: ' + error.message);
    }
};

exports.postUnsuspendCompany = async (req, res) => {
    try {
        const { id } = req.body;
        await db.query("UPDATE companies SET sub_status = 'active' WHERE id = ?", [id]);
        res.redirect('/super-admin/companies');
    } catch (error) {
        res.status(500).send('Gagal mengaktifkan kembali perusahaan: ' + error.message);
    }
};

exports.postApproveInvoice = async (req, res) => {
    try {
        const { id } = req.body;

        // 1. Ambil detail invoice
        const [invRows] = await db.query('SELECT * FROM invoices WHERE id = ?', [id]);
        if (invRows.length === 0) return res.status(404).send('Invoice tidak ditemukan.');

        const invoice = invRows[0];
        if (invoice.status !== 'pending') return res.status(400).send('Invoice sudah diproses sebelumnya.');

        // 2. Tandai approved
        await db.query("UPDATE invoices SET status = 'approved', approved_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);

        // 3. Update masa aktif perusahaan
        const [compRows] = await db.query('SELECT * FROM companies WHERE id = ?', [invoice.company_id]);
        const company = compRows[0];
        
        let baseDate = new Date(company.sub_expires_at);
        const now = new Date();
        if (!company.sub_expires_at || baseDate < now) {
            baseDate = now;
        }

        const newExpiry = addMonths(baseDate, invoice.billing_period);
        const newGrace = new Date(newExpiry);
        newGrace.setDate(newGrace.getDate() + 3);

        await db.query(
            "UPDATE companies SET sub_expires_at = ?, grace_period_until = ?, sub_status = 'active' WHERE id = ?",
            [newExpiry, newGrace, invoice.company_id]
        );

        res.redirect('/super-admin/dashboard');
    } catch (error) {
        res.status(500).send('Gagal memproses persetujuan invoice: ' + error.message);
    }
};

exports.postRejectInvoice = async (req, res) => {
    try {
        const { id } = req.body;
        await db.query("UPDATE invoices SET status = 'rejected' WHERE id = ?", [id]);
        res.redirect('/super-admin/dashboard');
    } catch (error) {
        res.status(500).send('Gagal menolak bukti transfer: ' + error.message);
    }
};

exports.postUpdateSettings = async (req, res) => {
    try {
        const { trial_days_default, price_per_month, bank_account_info } = req.body;
        await db.query(
            'UPDATE saas_settings SET trial_days_default = ?, price_per_month = ?, bank_account_info = ? WHERE id = 1',
            [trial_days_default, price_per_month, bank_account_info]
        );
        res.redirect('/super-admin/dashboard');
    } catch (error) {
        res.status(500).send('Gagal memperbarui konfigurasi global: ' + error.message);
    }
};

exports.postAddPromo = async (req, res) => {
    try {
        const { code, discount_percent, discount_amount, trial_extension_days, expires_at } = req.body;
        const expDate = expires_at ? new Date(expires_at) : null;
        await db.query(
            'INSERT INTO promo_codes (code, discount_percent, discount_amount, trial_extension_days, expires_at, is_active) VALUES (?, ?, ?, ?, ?, 1)',
            [code.trim().toUpperCase(), discount_percent || 0, discount_amount || 0.00, trial_extension_days || 0, expDate]
        );
        res.redirect('/super-admin/dashboard');
    } catch (error) {
        res.status(500).send('Gagal membuat kode voucher: ' + error.message);
    }
};

exports.postTogglePromo = async (req, res) => {
    try {
        const { id, is_active } = req.body;
        await db.query('UPDATE promo_codes SET is_active = ? WHERE id = ?', [parseInt(is_active) === 1 ? 1 : 0, id]);
        res.redirect('/super-admin/dashboard');
    } catch (error) {
        res.status(500).send('Gagal mengubah status keaktifan voucher: ' + error.message);
    }
};

exports.postImpersonateCompany = async (req, res) => {
    try {
        const { id } = req.body; // Company ID

        // 1. Dapatkan akun owner dari perusahaan ini
        const [ownerRows] = await db.query("SELECT * FROM users WHERE company_id = ? AND role = 'owner' LIMIT 1", [id]);
        if (ownerRows.length === 0) {
            return res.status(404).send('Akun Owner untuk toko ini tidak ditemukan.');
        }

        const owner = ownerRows[0];

        // 2. Simpan kredensial Super Admin ke session agar bisa kembali
        req.session.originalSuperAdmin = {
            userId: req.session.userId,
            userName: req.session.userName,
            userRole: req.session.userRole
        };

        // 3. Ubah session menjadi Owner perusahaan target
        req.session.userId = owner.id;
        req.session.userName = owner.name;
        req.session.userRole = owner.role;
        req.session.branchId = owner.branch_id;
        req.session.companyId = owner.company_id;
        req.session.isImpersonating = true;

        res.redirect('/');
    } catch (error) {
        res.status(500).send('Gagal melakukan impersonasi ruko: ' + error.message);
    }
};

exports.stopImpersonating = (req, res) => {
    try {
        if (req.session.originalSuperAdmin) {
            // Kembalikan kredensial Super Admin dari session
            req.session.userId = req.session.originalSuperAdmin.userId;
            req.session.userName = req.session.originalSuperAdmin.userName;
            req.session.userRole = req.session.originalSuperAdmin.userRole;
            req.session.branchId = null;
            req.session.companyId = null;
            
            delete req.session.originalSuperAdmin;
            delete req.session.isImpersonating;

            return res.redirect('/super-admin/dashboard');
        }
        res.redirect('/auth/logout');
    } catch (error) {
        res.status(500).send('Gagal menghentikan mode penyamaran: ' + error.message);
    }
};
