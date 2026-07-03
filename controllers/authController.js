const db = require('../config/db');
const bcrypt = require('bcryptjs');
const AuditLog = require('../models/auditModel');

// GET /welcome — Halaman selamat datang (hanya untuk tamu/belum login)
exports.getWelcome = (req, res) => {
    if (req.session && req.session.userId) {
        return res.redirect('/');
    }
    res.render('welcome');
};

// GET /auth/login — Form login (hanya untuk tamu)
exports.getLogin = (req, res) => {
    if (req.session && req.session.userId) {
        return res.redirect('/');
    }
    res.render('login', { error: null });
};

// POST /auth/login — Proses login
exports.postLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Sanitasi input dasar
        if (!email || !password) {
            return res.render('login', { error: 'Email dan password wajib diisi.' });
        }

        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()]);
        if (rows.length === 0) {
            return res.render('login', { error: 'Email atau password tidak valid.' });
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.render('login', { error: 'Email atau password tidak valid.' });
        }

        // Regenerate session untuk mencegah session fixation attack
        req.session.regenerate((err) => {
            if (err) return res.render('login', { error: 'Terjadi kesalahan sistem. Coba lagi.' });

            req.session.userId   = user.id;
            req.session.userName = user.name;
            req.session.userRole = user.role;
            req.session.branchId = user.branch_id;
            req.session.companyId = user.company_id;
            req.session.showWelcome = true;

            // Audit Log
            AuditLog.log(user.id, user.name, user.role, 'User Login', `Berhasil masuk ke sistem. Peran: ${user.role}`, req.ip);

            res.redirect('/');
        });

    } catch (error) {
        console.error('[postLogin Error]', error.message);
        res.status(500).render('error', {
            code: '500',
            title: 'Kesalahan Server',
            message: 'Terjadi kesalahan internal. Tim teknis kami telah diberitahu. Silakan coba beberapa saat lagi.',
            backUrl: '/auth/login',
            backLabel: 'Kembali ke Login'
        });
    }
};

// GET /auth/logout — Logout & hapus session
exports.logout = (req, res) => {
    const userId = req.session.userId;
    const userName = req.session.userName;
    const userRole = req.session.userRole;
    
    AuditLog.log(userId, userName, userRole, 'User Logout', 'Keluar dari sistem.', req.ip);

    req.session.destroy(() => {
        res.clearCookie('connect.sid');
        res.redirect('/welcome');
    });
};

// GET /auth/register-tenant - Registrasi mandiri tenant baru
exports.getRegisterTenant = (req, res) => {
    if (req.session && req.session.userId) {
        return res.redirect('/');
    }
    res.render('register-tenant', { error: null });
};

// POST /auth/register-tenant - Proses registrasi tenant baru
exports.postRegisterTenant = async (req, res) => {
    try {
        const { company_name, owner_name, email, password, promo_code } = req.body;

        // 1. Cek keunikan email secara global
        const [existingUser] = await db.query('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()]);
        if (existingUser.length > 0) {
            return res.render('register-tenant', { error: 'Email sudah terdaftar di sistem. Harap gunakan email lain.' });
        }

        // 2. Buat perusahaan dengan status 'pending_payment'
        const [compResult] = await db.query(
            "INSERT INTO companies (name, sub_status, sub_expires_at, grace_period_until, trial_claimed) VALUES (?, 'pending_payment', NULL, NULL, 0)",
            [company_name.trim()]
        );
        const companyId = compResult.insertId;

        // 3. Enkripsi Password & Buat User Owner
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const [userResult] = await db.query(
            "INSERT INTO users (company_id, name, email, password, role, branch_id) VALUES (?, ?, ?, ?, 'owner', NULL)",
            [companyId, owner_name.trim(), email.trim().toLowerCase(), hashedPassword]
        );
        const userId = userResult.insertId;

        // 4. Set session untuk log in langsung
        req.session.userId = userId;
        req.session.userName = owner_name.trim();
        req.session.userRole = 'owner';
        req.session.branchId = null;
        req.session.companyId = companyId;
        req.session.showWelcome = true;
        if (promo_code) {
            req.session.promoCode = promo_code.trim().toUpperCase();
        }

        // 5. Redirect ke halaman pemilihan paket
        res.redirect('/select-plan');
    } catch (error) {
        console.error('[postRegisterTenant Error]', error.message);
        res.render('register-tenant', { error: 'Terjadi kesalahan internal saat mendaftarkan toko Anda: ' + error.message });
    }
};

// GET /auth/check-promo - Memvalidasi voucher/kupon secara asinkron
exports.checkPromo = async (req, res) => {
    try {
        const { code } = req.query;
        if (!code) {
            return res.json({ valid: false, message: 'Kode kupon kosong.' });
        }

        const [rows] = await db.query(
            'SELECT * FROM promo_codes WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())',
            [code.trim()]
        );

        if (rows.length === 0) {
            return res.json({ valid: false, message: 'Kode kupon tidak aktif atau salah.' });
        }

        const promo = rows[0];
        return res.json({
            valid: true,
            code: promo.code,
            discount_percent: promo.discount_percent,
            discount_amount: parseFloat(promo.discount_amount),
            trial_extension_days: promo.trial_extension_days
        });
    } catch (error) {
        console.error('[checkPromo Error]', error.message);
        res.status(500).json({ valid: false, message: 'Terjadi kesalahan sistem: ' + error.message });
    }
};