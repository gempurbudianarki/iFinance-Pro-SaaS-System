const db = require('../config/db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Pastikan direktori public/uploads ada
const uploadDir = path.join(__dirname, '../public/uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Konfigurasi Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // Batasan file 5MB
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        
        if (mimetype && extname) {
            return cb(null, true);
        }
        cb(new Error('Hanya diperbolehkan mengunggah file gambar (JPG/JPEG/PNG).'));
    }
}).single('payment_proof');

exports.uploadMiddleware = upload;

exports.getBillingPage = async (req, res) => {
    try {
        const companyId = req.session.companyId;

        // Ambil data perusahaan
        const [compRows] = await db.query('SELECT * FROM companies WHERE id = ?', [companyId]);
        if (compRows.length === 0) return res.status(404).send('Perusahaan tidak ditemukan.');

        // Ambil histori invoice
        const [invRows] = await db.query('SELECT * FROM invoices WHERE company_id = ? ORDER BY created_at DESC', [companyId]);

        // Ambil konfigurasi global SaaS
        const [settingsRows] = await db.query('SELECT price_per_month, bank_account_info FROM saas_settings LIMIT 1');
        const saasSettings = settingsRows.length > 0 ? settingsRows[0] : { price_per_month: 250000.00, bank_account_info: 'BCA 8837-2911-3006 a/n PT iFinance Solusindo' };

        res.render('billing', {
            company: compRows[0],
            invoices: invRows,
            saasSettings,
            user: { name: req.session.userName, role: req.session.userRole, branchId: req.session.branchId }
        });
    } catch (error) {
        res.status(500).send('Gagal memuat halaman billing: ' + error.message);
    }
};

exports.postPay = async (req, res) => {
    try {
        const companyId = req.session.companyId;
        const { billing_period, promo_code } = req.body;
        
        const paymentProof = req.file ? req.file.filename : null;
        if (!paymentProof) {
            return res.status(400).send('Bukti pembayaran wajib diunggah.');
        }

        // Ambil harga langganan bulanan dasar dari saas_settings
        const [settingsRows] = await db.query('SELECT price_per_month FROM saas_settings LIMIT 1');
        const pricePerMonth = settingsRows.length > 0 ? parseFloat(settingsRows[0].price_per_month) : 250000.00;

        const periodMonths = parseInt(billing_period) || 1;
        const baseAmount = pricePerMonth * periodMonths;
        let finalAmount = baseAmount;

        // Validasi voucher jika dikirimkan oleh pengguna
        if (promo_code && promo_code.trim().length > 0) {
            const [promoRows] = await db.query(
                'SELECT * FROM promo_codes WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())',
                [promo_code.trim()]
            );
            if (promoRows.length > 0) {
                const promo = promoRows[0];
                if (promo.discount_percent > 0) {
                    finalAmount = baseAmount - (baseAmount * (promo.discount_percent / 100));
                } else if (promo.discount_amount > 0) {
                    finalAmount = Math.max(0, baseAmount - parseFloat(promo.discount_amount));
                }
            }
        }

        // Simpan invoice pending ke database dengan finalAmount hasil kalkulasi backend
        await db.query(
            'INSERT INTO invoices (company_id, amount, billing_period, payment_proof, status) VALUES (?, ?, ?, ?, ?)',
            [companyId, finalAmount, periodMonths, paymentProof, 'pending']
        );

        // Ubah status perusahaan menjadi pending_payment agar tetap terkunci sampai diverifikasi admin
        await db.query("UPDATE companies SET sub_status = 'pending_payment' WHERE id = ?", [companyId]);

        res.redirect('/select-plan');
    } catch (error) {
        res.status(500).send('Gagal mengirim konfirmasi bukti transfer: ' + error.message);
    }
};

exports.getSelectPlanPage = async (req, res) => {
    try {
        const companyId = req.session.companyId;

        // Ambil data perusahaan
        const [compRows] = await db.query('SELECT * FROM companies WHERE id = ?', [companyId]);
        if (compRows.length === 0) return res.status(404).send('Perusahaan tidak ditemukan.');
        const company = compRows[0];

        // Ambil invoice pending terakhir
        const [invRows] = await db.query('SELECT * FROM invoices WHERE company_id = ? AND status = \'pending\' ORDER BY created_at DESC LIMIT 1', [companyId]);
        const pendingInvoice = invRows.length > 0 ? invRows[0] : null;

        // Ambil konfigurasi global SaaS
        const [settingsRows] = await db.query('SELECT * FROM saas_settings LIMIT 1');
        const saasSettings = settingsRows.length > 0 ? settingsRows[0] : { trial_days_default: 30, price_per_month: 250000.00, bank_account_info: 'BCA 8837-2911-3006 a/n PT iFinance Solusindo' };

        // Periksa apakah user memiliki kode voucher aktif dari pendaftaran
        const savedPromoCode = req.session.promoCode || '';

        res.render('select-plan', {
            company,
            pendingInvoice,
            saasSettings,
            savedPromoCode,
            user: { name: req.session.userName, role: req.session.userRole }
        });
    } catch (error) {
        res.status(500).send('Gagal memuat halaman pemilihan paket: ' + error.message);
    }
};

exports.postSelectTrial = async (req, res) => {
    try {
        const companyId = req.session.companyId;

        const [compRows] = await db.query('SELECT trial_claimed FROM companies WHERE id = ?', [companyId]);
        if (compRows.length === 0) return res.status(404).send('Perusahaan tidak ditemukan.');
        if (compRows[0].trial_claimed === 1) {
            return res.status(400).send('Masa uji coba gratis hanya dapat diklaim 1 kali per toko.');
        }

        const [settingsRows] = await db.query('SELECT trial_days_default FROM saas_settings LIMIT 1');
        let trialDays = settingsRows.length > 0 ? settingsRows[0].trial_days_default : 30;

        let trialExtensionDays = 0;
        if (req.session.promoCode) {
            const [promoRows] = await db.query(
                'SELECT trial_extension_days FROM promo_codes WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())',
                [req.session.promoCode]
            );
            if (promoRows.length > 0) {
                trialExtensionDays = promoRows[0].trial_extension_days;
            }
        }

        const totalTrialDays = trialDays + trialExtensionDays;
        const subExpiresAt = new Date();
        subExpiresAt.setDate(subExpiresAt.getDate() + totalTrialDays);

        const gracePeriod = new Date(subExpiresAt);
        gracePeriod.setDate(gracePeriod.getDate() + 3);

        await db.query(
            "UPDATE companies SET sub_status = 'active', sub_expires_at = ?, grace_period_until = ?, trial_claimed = 1, plan_tier = 'trial', max_branches = 1, max_employees = 2 WHERE id = ?",
            [subExpiresAt, gracePeriod, companyId]
        );

        // Hapus promo code dari session setelah diklaim
        delete req.session.promoCode;

        res.redirect('/');
    } catch (error) {
        res.status(500).send('Gagal memproses klaim masa uji coba: ' + error.message);
    }
};
