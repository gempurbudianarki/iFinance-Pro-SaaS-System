const db = require('../config/db');

const Finance = {
    getSummary: async (companyId, branchId = null) => {
        try {
            let branchQueryTotal = ' WHERE company_id = ?';
            let branchQueryIncome = ' WHERE company_id = ?';
            let branchQueryExpense = ' WHERE company_id = ?';
            const paramsTotal = [companyId];
            const paramsIncome = [companyId];
            const paramsExpense = [companyId];

            if (branchId) {
                branchQueryTotal += ' AND branch_id = ?';
                branchQueryIncome += ' AND branch_id = ?';
                branchQueryExpense += ' AND branch_id = ?';
                paramsTotal.push(branchId);
                paramsIncome.push(branchId);
                paramsExpense.push(branchId);
            }

            const [capitalRow] = await db.query('SELECT SUM(amount) as total_capital FROM capitals' + branchQueryTotal, paramsTotal);
            const [incomeRow] = await db.query('SELECT SUM(total_selling_price) as total_income, SUM(profit) as gross_profit FROM incomes' + branchQueryIncome, paramsIncome);
            const [expenseRow] = await db.query('SELECT SUM(amount) as total_expense FROM expenses' + branchQueryExpense, paramsExpense);

            // Memberikan nilai default 0 jika hasil query NULL / Kosong
            const totalCapital = capitalRow[0] && capitalRow[0].total_capital ? parseFloat(capitalRow[0].total_capital) : 0;
            const totalIncome = incomeRow[0] && incomeRow[0].total_income ? parseFloat(incomeRow[0].total_income) : 0;
            const grossProfit = incomeRow[0] && incomeRow[0].gross_profit ? parseFloat(incomeRow[0].gross_profit) : 0;
            const totalExpense = expenseRow[0] && expenseRow[0].total_expense ? parseFloat(expenseRow[0].total_expense) : 0;
            
            const netProfit = grossProfit - totalExpense;
            const currentCapital = totalCapital - totalExpense + totalIncome;

            return { totalCapital, currentCapital, totalIncome, grossProfit, totalExpense, netProfit };
        } catch (error) {
            console.error('[financeModel getSummary Error]', error.message);
            return { totalCapital: 0, currentCapital: 0, totalIncome: 0, grossProfit: 0, totalExpense: 0, netProfit: 0 };
        }
    },

    getMonthlyChartData: async (companyId, branchId = null) => {
        let branchFilter = ' WHERE company_id = ?';
        const params = [companyId];
        if (branchId) {
            branchFilter += ' AND branch_id = ?';
            params.push(branchId);
        }
        const query = `
            SELECT 
                DATE_FORMAT(transaction_date, '%M %Y') as month,
                SUM(total_selling_price) as income,
                SUM(profit) as profit
            FROM incomes
            ${branchFilter}
            GROUP BY DATE_FORMAT(transaction_date, '%M %Y'), YEAR(transaction_date), MONTH(transaction_date)
            ORDER BY MIN(transaction_date) ASC
        `;
        const [rows] = await db.query(query, params);
        return rows;
    },

    getProductsByBranch: async (companyId, branchId = null) => {
        if (branchId) {
            const [rows] = await db.query('SELECT * FROM products WHERE company_id = ? AND branch_id = ? AND stock > 0', [companyId, branchId]);
            return rows;
        }
        const [rows] = await db.query('SELECT p.*, b.name as branch_name FROM products p JOIN branches b ON p.branch_id = b.id WHERE p.company_id = ? AND p.stock > 0', [companyId]);
        return rows;
    },

    addProduct: async (companyId, branchId, modelName, variant, costPrice, sellingPrice, stock) => {
        const [result] = await db.query(
            'INSERT INTO products (company_id, branch_id, model_name, variant, cost_price, selling_price, stock) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [companyId, branchId, modelName, variant, costPrice, sellingPrice, stock]
        );
        const totalCostValue = parseFloat(costPrice) * parseInt(stock);
        await db.query(
            'INSERT INTO capitals (company_id, branch_id, amount, description) VALUES (?, ?, ?, ?)',
            [companyId, branchId, totalCostValue, `Kapitalisasi modal awal otomatis untuk stok barang: ${modelName} ${variant} (${stock} unit)`]
        );
        return result.insertId;
    },

    addIncome: async (companyId, branchId, productId, quantity, employeeId = null) => {
        const [product] = await db.query('SELECT cost_price, selling_price, stock FROM products WHERE id = ? AND company_id = ?', [productId, companyId]);
        if (product.length === 0) throw new Error('Produk iPhone tidak ditemukan');
        if (product[0].stock < quantity) throw new Error('Stok iPhone tidak mencukupi untuk transaksi ini');

        const cost = product[0].cost_price;
        const sell = product[0].selling_price;
        const totalCost = cost * quantity;
        const totalSell = sell * quantity;
        const profit = totalSell - totalCost;

        await db.query(
            'INSERT INTO incomes (company_id, branch_id, product_id, quantity, total_selling_price, total_cost_price, profit, employee_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [companyId, branchId, productId, quantity, totalSell, totalCost, profit, employeeId || null]
        );
        await db.query('UPDATE products SET stock = stock - ? WHERE id = ? AND company_id = ?', [quantity, productId, companyId]);
    },

    addExpense: async (companyId, branchId, category, amount, description) => {
        await db.query(
            'INSERT INTO expenses (company_id, branch_id, category, amount, description) VALUES (?, ?, ?, ?, ?)',
            [companyId, branchId, category, amount, description]
        );
    },

    getEmployeesByBranch: async (companyId, branchId = null) => {
        let query = `
            SELECT e.*, b.name as branch_name, 
            (COALESCE(SUM(i.quantity), 0) * 100000) as commission_earnings,
            e.salary + (COALESCE(SUM(i.quantity), 0) * 100000) as total_salary
            FROM employees e 
            JOIN branches b ON e.branch_id = b.id
            LEFT JOIN incomes i ON e.id = i.employee_id
            WHERE e.company_id = ?
        `;
        const params = [companyId];
        if (branchId) {
            query += ' AND e.branch_id = ?';
            params.push(branchId);
        }
        query += ' GROUP BY e.id';
        const [rows] = await db.query(query, params);
        return rows;
    },

    payEmployeeSalary: async (companyId, employeeId, periodMonth) => {
        const query = `
            SELECT e.*, (COALESCE(SUM(i.quantity), 0) * 100000) as commission
            FROM employees e
            LEFT JOIN incomes i ON e.id = i.employee_id
            WHERE e.id = ? AND e.company_id = ?
            GROUP BY e.id
        `;
        const [emp] = await db.query(query, [employeeId, companyId]);
        if (emp.length === 0) throw new Error('Data karyawan ritel tidak ditemukan.');
        
        const employee = emp[0];
        const commission = parseFloat(employee.commission || 0);
        const totalAmount = parseFloat(employee.salary) + commission;
        const description = `Pembayaran gaji staf atas nama ${employee.name} (${employee.position}) untuk periode bulan ${periodMonth} (Gaji Pokok: Rp ${employee.salary.toLocaleString('id-ID')} + Komisi: Rp ${commission.toLocaleString('id-ID')})`;
        
        await db.query(
            'INSERT INTO expenses (company_id, branch_id, category, amount, description, employee_name, period_month) VALUES (?, ?, \'gaji\', ?, ?, ?, ?)',
            [companyId, employee.branch_id, totalAmount, description, employee.name, periodMonth]
        );
        
        await db.query(
            'UPDATE employees SET salary_status = \'Sudah Dibayar\', last_paid_period = ? WHERE id = ? AND company_id = ?',
            [periodMonth, employeeId, companyId]
        );
    },

    getIncomeLogs: async (companyId, branchId = null) => {
        let query = `
            SELECT i.*, b.name as branch_name, p.model_name, p.variant 
            FROM incomes i
            JOIN branches b ON i.branch_id = b.id
            JOIN products p ON i.product_id = p.id
            WHERE i.company_id = ?
        `;
        const params = [companyId];
        if (branchId) {
            query += ' AND i.branch_id = ?';
            params.push(branchId);
        }
        query += ' ORDER BY i.transaction_date DESC';
        const [rows] = await db.query(query, params);
        return rows;
    },

    getExpenseLogs: async (companyId, branchId = null) => {
        let query = `
            SELECT e.*, b.name as branch_name 
            FROM expenses e
            JOIN branches b ON e.branch_id = b.id
            WHERE e.company_id = ?
        `;
        const params = [companyId];
        if (branchId) {
            query += ' AND e.branch_id = ?';
            params.push(branchId);
        }
        query += ' ORDER BY e.expense_date DESC';
        const [rows] = await db.query(query, params);
        return rows;
    },

    updateProduct: async (companyId, id, model_name, variant, cost_price, selling_price, stock) => {
        return await db.query(
            'UPDATE products SET model_name = ?, variant = ?, cost_price = ?, selling_price = ?, stock = ? WHERE id = ? AND company_id = ?',
            [model_name, variant, cost_price, selling_price, stock, id, companyId]
        );
    },

    deleteProduct: async (companyId, id) => {
        return await db.query('DELETE FROM products WHERE id = ? AND company_id = ?', [id, companyId]);
    },

    updateExpense: async (companyId, id, category, amount, description) => {
        return await db.query(
            'UPDATE expenses SET category = ?, amount = ?, description = ? WHERE id = ? AND company_id = ?',
            [category, amount, description, id, companyId]
        );
    },

    deleteExpense: async (companyId, id) => {
        return await db.query('DELETE FROM expenses WHERE id = ? AND company_id = ?', [id, companyId]);
    },

    updateEmployee: async (companyId, id, branch_id, name, position, salary) => {
        return await db.query(
            'UPDATE employees SET branch_id = ?, name = ?, position = ?, salary = ? WHERE id = ? AND company_id = ?',
            [branch_id, name, position, salary, id, companyId]
        );
    },

    deleteEmployee: async (companyId, id) => {
        return await db.query('DELETE FROM employees WHERE id = ? AND company_id = ?', [id, companyId]);
    },
};

module.exports = Finance;