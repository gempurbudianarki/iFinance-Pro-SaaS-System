const db = require('../config/db');

module.exports = async (req, res, next) => {
    // 1. Bypass untuk tamu, rute billing/invoice upload, lockscreen, dan auth rute
    const path = req.path;
    if (!req.session || !req.session.userId) return next();
    if (req.session.userRole === 'super_admin') return next();

    // Rute yang diperbolehkan meskipun langganan mati (agar owner bisa melakukan pembayaran dan upload bukti transfer)
    const allowedPaths = [
        '/finance/billing', 
        '/finance/billing/pay', 
        '/auth/logout', 
        '/welcome',
        '/lockscreen'
    ];
    
    // Periksa apakah path saat ini termasuk yang di-bypass
    const isAllowed = allowedPaths.some(p => path === p || path.startsWith(p));
    if (isAllowed) return next();

    const companyId = req.session.companyId;

    try {
        const [rows] = await db.query('SELECT * FROM companies WHERE id = ?', [companyId]);
        if (rows.length === 0) {
            return res.status(403).send('Akses Ditolak: Perusahaan Anda tidak terdaftar di sistem.');
        }

        const company = rows[0];
        const now = new Date();

        // 2. Cek status suspended (diblokir manual oleh Super Admin)
        if (company.sub_status === 'suspended') {
            return res.render('lockscreen', { 
                reason: 'suspended', 
                companyName: company.name,
                user: { name: req.session.userName, role: req.session.userRole } 
            });
        }

        // 3. Cek Kedaluwarsa
        if (company.sub_expires_at && new Date(company.sub_expires_at) < now) {
            // Cek apakah masih dalam masa tenggang (Grace Period)
            if (company.grace_period_until && new Date(company.grace_period_until) > now) {
                // Set flag global agar header.ejs bisa menampilkan banner merah
                res.locals.showGraceWarning = true;
                const diffTime = new Date(company.grace_period_until) - now;
                res.locals.graceDaysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return next();
            } else {
                // Lewat masa tenggang, kunci total!
                return res.render('lockscreen', { 
                    reason: 'expired', 
                    companyName: company.name,
                    expiresAt: new Date(company.sub_expires_at).toLocaleDateString('id-ID'),
                    user: { name: req.session.userName, role: req.session.userRole } 
                });
            }
        }

        next();
    } catch (error) {
        console.error('[Subscription Middleware Error]', error.message);
        res.status(500).send('Gagal mengecek lisensi langganan perusahaan.');
    }
};
