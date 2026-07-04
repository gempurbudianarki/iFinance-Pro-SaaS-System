require('dotenv').config();
const express    = require('express');
const bodyParser = require('body-parser');
const session    = require('express-session');
const path       = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');

// ── 0. AsyncLocalStorage untuk Konteks Request Audit ─────────────
const asyncLocalStorage = new AsyncLocalStorage();
global.asyncLocalStorage = asyncLocalStorage;

// ── 1. Inisialisasi App ──────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 3000;

// ── 1.5. Proteksi Keamanan HTTP Header (Helmet) ─────────────────
app.use(helmet({
    contentSecurityPolicy: false, // Nonaktifkan CSP karena memuat Google Fonts & Tailwind CDN
}));

// ── 1.6. Pembatasan Request (Rate Limiter) untuk Autentikasi ─────
const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 menit
    max: 100, // Batasi maks 100 request per IP per 15 menit
    message: 'Terlalu banyak percobaan akses dari alamat IP Anda. Silakan coba lagi dalam 15 menit.',
    standardHeaders: true,
    legacyHeaders: false,
});

// ── 2. View Engine ───────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ── 3. Middleware Dasar ──────────────────────────────────────
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ── 4. Session dengan MySQL Store ──────────────────────────────
const db = require('./config/db');
const MySQLStore = require('express-mysql-session')(session);
const sessionStore = new MySQLStore({
    clearExpired: true,
    checkExpirationInterval: 900000, // 15 menit
    expiration: 1000 * 60 * 60 * 2, // 2 jam
    createDatabaseTable: true
}, db);

app.use(session({
    secret: process.env.SESSION_SECRET || 'iFinancePro_s3cr3t_k3y_2026_v2!',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,          // Cegah akses JS ke cookie
        maxAge: 1000 * 60 * 60 * 2  // 2 jam
    }
}));

// Bungkus request ke dalam context AsyncLocalStorage
app.use((req, res, next) => {
    asyncLocalStorage.run(req, () => {
        next();
    });
});

// ── 4.5. Global Locals (user tersedia di semua view EJS) ─────
app.use(async (req, res, next) => {
    res.locals.activeBroadcast = null;
    if (req.session && req.session.userId) {
        res.locals.user = {
            id:        req.session.userId,
            name:      req.session.userName,
            role:      req.session.userRole,
            branchId:  req.session.branchId,
            companyId: req.session.companyId,
            isImpersonating: req.session.isImpersonating || false
        };
        try {
            const [broadcastRows] = await db.query(
                "SELECT * FROM system_broadcasts WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
            );
            if (broadcastRows.length > 0) {
                res.locals.activeBroadcast = broadcastRows[0];
            }
        } catch (err) {
            console.error('Gagal mengambil pengumuman aktif:', err);
        }
    } else {
        res.locals.user = undefined;
    }
    next();
});

// Import subscription middleware
const subscriptionMiddleware = require('./middleware/subscriptionMiddleware');
app.use(subscriptionMiddleware);

// ── 5. Import Routes & Controllers ──────────────────────────
const dashboardRoutes  = require('./routes/dashboardRoutes');
const branchRoutes     = require('./routes/branchRoutes');
const financeRoutes    = require('./routes/financeRoutes');
const authRoutes       = require('./routes/authRoutes');
const userRoutes       = require('./routes/userRoutes');
const supplierRoutes   = require('./routes/supplierRoutes');
const transferRoutes   = require('./routes/transferRoutes');
const auditRoutes      = require('./routes/auditRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const billingRoutes    = require('./routes/billingRoutes');
const authController   = require('./controllers/authController');

// ── 6. Route Map ─────────────────────────────────────────────

// Halaman Welcome — URL bersih: /welcome
app.get('/welcome', authController.getWelcome);

// Terapkan Rate Limiter pada rute autentikasi
app.use('/auth', authRateLimiter);

// Auth routes (/auth/login, /auth/logout, /auth/users, dll.)
app.use('/auth', authRoutes);
app.use('/auth', userRoutes);
app.use('/auth', auditRoutes);

// Super Admin & Billing routes
app.use('/', superAdminRoutes);
app.use('/', billingRoutes);

// App routes (semua dilindungi isAuthenticated di dalamnya)
app.use('/',          dashboardRoutes);
app.use('/branches',  branchRoutes);
app.use('/finance',   financeRoutes);
app.use('/finance',   supplierRoutes);
app.use('/finance',   transferRoutes);

// ── 7. Handler 404 (URL tidak ditemukan) ─────────────────────
app.use((req, res) => {
    res.status(404).render('error', {
        code:      '404',
        title:     'Halaman Tidak Ditemukan',
        message:   `Halaman "${req.originalUrl}" tidak ada atau telah dipindahkan. Pastikan URL yang Anda ketik sudah benar.`,
        backUrl:   req.session && req.session.userId ? '/' : '/welcome',
        backLabel: req.session && req.session.userId ? 'Kembali ke Dasbor' : 'Kembali ke Beranda'
    });
});

// ── 8. Handler 500 (Error Server) ────────────────────────────
app.use((err, req, res, next) => {
    console.error('[Server Error]', err.stack);
    res.status(500).render('error', {
        code:      '500',
        title:     'Kesalahan Server',
        message:   'Terjadi kesalahan internal pada server. Tim kami telah diberitahu. Silakan coba beberapa saat lagi.',
        backUrl:   req.session && req.session.userId ? '/' : '/welcome',
        backLabel: req.session && req.session.userId ? 'Kembali ke Dasbor' : 'Kembali ke Beranda'
    });
});

// ── 9. Jalankan Server ───────────────────────────────────────
app.listen(PORT, () => {
    console.log(`✅ iFinance Pro berjalan di http://localhost:${PORT}`);
});