const db = require('../config/db');

const Branch = {
    getAll: async (companyId) => {
        const [rows] = await db.query('SELECT * FROM branches WHERE company_id = ?', [companyId]);
        return rows;
    },
    create: async (companyId, name, location) => {
        const [result] = await db.query(
            'INSERT INTO branches (company_id, name, location, address) VALUES (?, ?, ?, ?)',
            [companyId, name, location, location]
        );
        return result.insertId;
    },

    // Memperbarui Informasi Nama dan Alamat Lokasi Cabang Toko
    updateBranch: async (companyId, id, name, location) => {
        return await db.query(
            'UPDATE branches SET name = ?, location = ? WHERE id = ? AND company_id = ?',
            [name, location, id, companyId]
        );
    },

    // Menghapus Cabang Toko dari Sistem Manajemen Ritel
    deleteBranch: async (companyId, id) => {
        return await db.query('DELETE FROM branches WHERE id = ? AND company_id = ?', [id, companyId]);
    },
};

module.exports = Branch;