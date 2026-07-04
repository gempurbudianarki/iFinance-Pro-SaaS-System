const db = require('../config/db');

const Transfer = {
    getAll: async (companyId, branchId = null, connection = null) => {
        const executor = connection || db;
        let query = `
            SELECT t.*, p.model_name, p.variant, b1.name as from_branch_name, b2.name as to_branch_name
            FROM stock_transfers t
            JOIN products p ON t.product_id = p.id
            JOIN branches b1 ON t.from_branch_id = b1.id
            JOIN branches b2 ON t.to_branch_id = b2.id
            WHERE t.company_id = ?
        `;
        const params = [companyId];
        if (branchId) {
            query += ` AND (t.from_branch_id = ? OR t.to_branch_id = ?)`;
            params.push(branchId, branchId);
        }
        query += ' ORDER BY t.transfer_date DESC';
        const [rows] = await executor.query(query, params);
        return rows;
    },

    create: async (companyId, productId, fromBranchId, toBranchId, quantity, connection = null) => {
        const executor = connection || db;
        if (parseInt(fromBranchId) === parseInt(toBranchId)) {
            throw new Error('Cabang asal dan cabang tujuan tidak boleh sama.');
        }

        // 1. Get source product details
        const [sourceProd] = await executor.query('SELECT model_name, variant, cost_price, selling_price, stock FROM products WHERE id = ? AND company_id = ?', [productId, companyId]);
        if (sourceProd.length === 0) throw new Error('Produk sumber tidak ditemukan');
        if (sourceProd[0].stock < quantity) throw new Error('Stok cabang asal tidak mencukupi untuk transfer ini');

        // 2. Reduce stock at source product
        await executor.query('UPDATE products SET stock = stock - ? WHERE id = ? AND company_id = ?', [quantity, productId, companyId]);

        // 3. Record stock transfer log as In Transit
        await executor.query(
            'INSERT INTO stock_transfers (company_id, product_id, from_branch_id, to_branch_id, quantity, status) VALUES (?, ?, ?, ?, ?, ?)',
            [companyId, productId, fromBranchId, toBranchId, quantity, 'In Transit']
        );
    },

    approve: async (companyId, transferId, connection = null) => {
        const executor = connection || db;
        // 1. Fetch transfer details
        const [transferRows] = await executor.query('SELECT * FROM stock_transfers WHERE id = ? AND company_id = ?', [transferId, companyId]);
        if (transferRows.length === 0) throw new Error('Transaksi transfer tidak ditemukan.');
        
        const transfer = transferRows[0];
        if (transfer.status !== 'In Transit') throw new Error('Transaksi transfer ini sudah selesai diproses.');

        // 2. Fetch original product details to insert/update at target branch
        const [sourceProdRows] = await executor.query('SELECT model_name, variant, cost_price, selling_price FROM products WHERE id = ? AND company_id = ?', [transfer.product_id, companyId]);
        if (sourceProdRows.length === 0) throw new Error('Produk referensi tidak ditemukan.');
        const { model_name, variant, cost_price, selling_price } = sourceProdRows[0];

        // 3. Find if product exists at target branch
        const [targetProd] = await executor.query(
            'SELECT id FROM products WHERE branch_id = ? AND model_name = ? AND variant = ? AND company_id = ?',
            [transfer.to_branch_id, model_name, variant, companyId]
        );

        if (targetProd.length > 0) {
            // Increase stock
            await executor.query('UPDATE products SET stock = stock + ? WHERE id = ? AND company_id = ?', [transfer.quantity, targetProd[0].id, companyId]);
        } else {
            // Create product at target branch
            await executor.query(
                'INSERT INTO products (company_id, branch_id, model_name, variant, cost_price, selling_price, stock) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [companyId, transfer.to_branch_id, model_name, variant, cost_price, selling_price, transfer.quantity]
            );
        }

        // 4. Update transfer status
        await executor.query('UPDATE stock_transfers SET status = \'Completed\' WHERE id = ? AND company_id = ?', [transferId, companyId]);
    }
};

module.exports = Transfer;
