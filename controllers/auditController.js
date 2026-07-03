const AuditLog = require('../models/auditModel');

exports.getAuditLogsPage = async (req, res) => {
    try {
        const logs = await AuditLog.getAll(req.session.companyId) || [];
        res.render('audit', {
            logs,
            user: {
                name: req.session.userName,
                role: req.session.userRole,
                branchId: req.session.branchId
            }
        });
    } catch (error) {
        res.status(500).send("Gagal memuat log audit: " + error.message);
    }
};
