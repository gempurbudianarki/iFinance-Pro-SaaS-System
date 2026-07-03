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

        res.render('billing', {
            company: compRows[0],
            invoices: invRows,
            user: { name: req.session.userName, role: req.session.userRole, branchId: req.session.branchId }
        });
    } catch (error) {
        res.status(500).send('Gagal memuat halaman billing: ' + error.message);
    }
};

exports.postPay = async (req, res) => {
    try {
        const companyId = req.session.companyId;
        const { billing_period, amount } = req.body;
        
        const paymentProof = req.file ? req.file.filename : null;
        if (!paymentProof) {
            return res.status(400).send('Bukti pembayaran wajib diunggah.');
        }

        // Simpan invoice pending ke database
        await db.query(
            'INSERT INTO invoices (company_id, amount, billing_period, payment_proof, status) VALUES (?, ?, ?, ?, ?)',
            [companyId, amount, billing_period, paymentProof, 'pending']
        );

        res.redirect('/finance/billing');
    } catch (error) {
        res.status(500).send('Gagal mengirim konfirmasi bukti transfer: ' + error.message);
    }
};
