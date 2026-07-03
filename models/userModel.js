const db = require('../config/db');

const User = {
    getAll: async (companyId) => {
        const query = `
            SELECT u.id, u.name, u.email, u.role, u.branch_id, b.name as branch_name, u.created_at
            FROM users u
            LEFT JOIN branches b ON u.branch_id = b.id
            WHERE u.company_id = ?
            ORDER BY u.role ASC, u.name ASC
        `;
        const [rows] = await db.query(query, [companyId]);
        return rows;
    },

    create: async (companyId, name, email, hashedPassword, role, branchId) => {
        const query = `
            INSERT INTO users (company_id, name, email, password, role, branch_id)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const [result] = await db.query(query, [companyId, name, email, hashedPassword, role, branchId || null]);
        return result.insertId;
    },

    update: async (companyId, id, name, email, role, branchId) => {
        const query = `
            UPDATE users
            SET name = ?, email = ?, role = ?, branch_id = ?
            WHERE id = ? AND company_id = ?
        `;
        return await db.query(query, [name, email, role, branchId || null, id, companyId]);
    },

    updatePassword: async (companyId, id, hashedPassword) => {
        const query = `
            UPDATE users
            SET password = ?
            WHERE id = ? AND company_id = ?
        `;
        return await db.query(query, [hashedPassword, id, companyId]);
    },

    delete: async (companyId, id) => {
        return await db.query('DELETE FROM users WHERE id = ? AND company_id = ?', [id, companyId]);
    }
};

module.exports = User;
