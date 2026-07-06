const db = require('../config/db');

// Database self-migration to add impersonation fields if they do not exist
(async () => {
    try {
        const [columns] = await db.query("SHOW COLUMNS FROM audit_logs LIKE 'is_impersonating'");
        if (columns.length === 0) {
            console.log('📦 [DB Migration] Menambahkan kolom impersonasi ke tabel audit_logs...');
            await db.query(
                "ALTER TABLE audit_logs ADD COLUMN is_impersonating TINYINT(1) DEFAULT 0, ADD COLUMN impersonator_user_id INT DEFAULT NULL"
            );
            console.log('✅ [DB Migration] Kolom impersonasi berhasil ditambahkan ke audit_logs.');
        }
    } catch (err) {
        console.error('❌ [DB Migration] Gagal menjalankan migrasi audit_logs:', err.message);
    }
})();

const AuditLog = {
    // Record a new action to audit trail
    log: async (userId, userName, userRole, action, details, ipAddress = null, companyId = null) => {
        try {
            let isImpersonating = 0;
            let impersonatorUserId = null;

            // Dapatkan context request saat ini dari AsyncLocalStorage secara dinamis
            const req = global.asyncLocalStorage ? global.asyncLocalStorage.getStore() : null;
            if (req && req.session) {
                if (req.session.isImpersonating) {
                    isImpersonating = 1;
                    impersonatorUserId = req.session.originalSuperAdmin ? req.session.originalSuperAdmin.userId : null;
                }
            }

            await db.query(
                'INSERT INTO audit_logs (company_id, user_id, user_name, user_role, action, details, ip_address, is_impersonating, impersonator_user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    companyId || null, 
                    userId || null, 
                    userName || 'Guest', 
                    userRole || 'Guest', 
                    action, 
                    details, 
                    ipAddress,
                    isImpersonating,
                    impersonatorUserId
                ]
            );
        } catch (error) {
            console.error('Gagal menulis log audit:', error.message);
        }
    },

    // Retrieve all audit logs ordered by time
    getAll: async (companyId = null) => {
        let query = `
            SELECT a.*, c.name as company_name 
            FROM audit_logs a
            LEFT JOIN companies c ON a.company_id = c.id
        `;
        const params = [];
        if (companyId !== null) {
            query += ' WHERE a.company_id = ?';
            params.push(companyId);
        }
        query += ' ORDER BY a.created_at DESC LIMIT 500';
        const [rows] = await db.query(query, params);
        return rows;
    }
};

module.exports = AuditLog;
