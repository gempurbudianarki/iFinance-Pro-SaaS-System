const db = require('../config/db');
const User = require('../models/userModel');
const Branch = require('../models/branchModel');
const bcrypt = require('bcryptjs');
const AuditLog = require('../models/auditModel');

exports.getUsers = async (req, res) => {
    try {
        // Safeguard: Only owners can manage accounts
        if (req.session.userRole !== 'owner') {
            return res.status(403).send('Akses ditolak: Hanya pemilik toko yang dapat mengelola akun pengguna.');
        }

        const companyId = req.session.companyId;
        const users = await User.getAll(companyId) || [];
        const branches = await Branch.getAll(companyId) || [];
        
        res.render('users', {
            users,
            branches,
            user: {
                name: req.session.userName,
                role: req.session.userRole,
                branchId: req.session.branchId
            }
        });
    } catch (error) {
        res.status(500).send("Gagal memuat manajemen akun pengguna: " + error.message);
    }
};

exports.createUser = async (req, res) => {
    try {
        if (req.session.userRole !== 'owner') {
            return res.status(403).send('Akses ditolak.');
        }

        const { name, email, password, role, branch_id } = req.body;
        const companyId = req.session.companyId;

        // Cek kuota staf kasir/karyawan premium
        const [[company]] = await db.query('SELECT max_employees FROM companies WHERE id = ?', [companyId]);
        const [existingUsers] = await db.query("SELECT COUNT(*) AS total FROM users WHERE company_id = ? AND role != 'owner'", [companyId]);
        if (company && existingUsers[0].total >= company.max_employees) {
            return res.status(403).send(`Akses ditolak: Batas karyawan/staf paket Anda (${company.max_employees}) sudah maksimal. Harap upgrade paket langganan Anda.`);
        }
        
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        
        await User.create(companyId, name, email, hashedPassword, role, branch_id);

        AuditLog.log(
            req.session.userId,
            req.session.userName,
            req.session.userRole,
            'Account Created',
            `Membuat akun baru: ${name} (${email}) dengan peran ${role}`,
            req.ip,
            companyId
        );

        res.redirect('/auth/users');
    } catch (error) {
        res.status(500).send("Gagal mendaftarkan akun baru: " + error.message);
    }
};

exports.editUser = async (req, res) => {
    try {
        if (req.session.userRole !== 'owner') {
            return res.status(403).send('Akses ditolak.');
        }

        const { id, name, email, role, branch_id } = req.body;
        const companyId = req.session.companyId;
        await User.update(companyId, id, name, email, role, branch_id);

        AuditLog.log(
            req.session.userId,
            req.session.userName,
            req.session.userRole,
            'Account Updated',
            `Memperbarui akun ID ${id}: Nama=${name}, Email=${email}, Peran=${role}`,
            req.ip,
            companyId
        );

        res.redirect('/auth/users');
    } catch (error) {
        res.status(500).send("Gagal memperbarui informasi akun: " + error.message);
    }
};

exports.changePassword = async (req, res) => {
    try {
        if (req.session.userRole !== 'owner') {
            return res.status(403).send('Akses ditolak.');
        }

        const { id, new_password } = req.body;
        const companyId = req.session.companyId;
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(new_password, salt);
        
        await User.updatePassword(companyId, id, hashedPassword);

        AuditLog.log(
            req.session.userId,
            req.session.userName,
            req.session.userRole,
            'Password Reset',
            `Mengatur ulang password keamanan untuk user ID ${id}`,
            req.ip,
            companyId
        );

        res.redirect('/auth/users');
    } catch (error) {
        res.status(500).send("Gagal memperbarui password keamanan: " + error.message);
    }
};

exports.removeUser = async (req, res) => {
    try {
        if (req.session.userRole !== 'owner') {
            return res.status(403).send('Akses ditolak.');
        }

        const { id } = req.params;
        const companyId = req.session.companyId;
        // Protect the current logged in user from self deletion
        if (parseInt(id) === parseInt(req.session.userId)) {
            return res.status(400).send('Kesalahan: Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.');
        }

        await User.delete(companyId, id);

        AuditLog.log(
            req.session.userId,
            req.session.userName,
            req.session.userRole,
            'Account Deleted',
            `Menghapus akun pengguna ID ${id}`,
            req.ip,
            companyId
        );

        res.redirect('/auth/users');
    } catch (error) {
        res.status(500).send("Gagal menghapus akun pengguna: " + error.message);
    }
};
