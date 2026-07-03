require('dotenv').config();
const express    = require('express');
const bodyParser = require('body-parser');
const session    = require('express-session');
const path       = require('path');

// ── 1. Inisialisasi App ──────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 3000;

// ── 2. View Engine ───────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ── 3. Middleware Dasar ──────────────────────────────────────
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ── 4. Session ───────────────────────────────────────────────
app.use(session({
    secret: process.env.SESSION_SECRET || 'iFinancePro_s3cr3t_k3y_2026_v2!',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,          // Cegah akses JS ke cookie
        maxAge: 1000 * 60 * 60 * 2  // 2 jam
    }
}));

// ── 4.5. Global Locals (user tersedia di semua view EJS) ─────
app.use((req, res, next) => {
    if (req.session && req.session.userId) {
        res.locals.user = {
            id:        req.session.userId,
            name:      req.session.userName,
            role:      req.session.userRole,
            branchId:  req.session.branchId,
            companyId: req.session.companyId,
            isImpersonating: req.session.isImpersonating || false
        };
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