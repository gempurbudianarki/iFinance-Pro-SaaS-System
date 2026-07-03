const Finance = require('../models/financeModel');
const Branch = require('../models/branchModel');

exports.getDashboard = async (req, res) => {
    try {
        const userRole = req.session.userRole;
        const userBranchId = req.session.branchId;
        
        if (userRole === 'super_admin') {
            return res.redirect('/super-admin/dashboard');
        }
        
        if (userRole === 'employee') {
            return res.redirect('/finance/cashier');
        }

        let branchId = req.query.branch_id || null;
        if (userRole === 'manager') {
            branchId = userBranchId;
        }

        const showWelcome = req.session.showWelcome || false;
        if (showWelcome) {
            req.session.showWelcome = false;
        }

        const summary = await Finance.getSummary(branchId);
        const branches = await Branch.getAll() || [];
        const products = await Finance.getProductsByBranch(branchId) || [];
        const employees = await Finance.getEmployeesByBranch(branchId) || [];
        const chartData = await Finance.getMonthlyChartData(branchId) || [];

        // PASTIKAN BARIS INI MENGGUNAKAN res.render BUKAN res.send
        res.render('dashboard', { 
            summary, 
            branches, 
            products,
            employees,
            selectedBranch: branchId, 
            chartData,
            showWelcome,
            user: {
                name: req.session.userName,
                role: userRole,
                branchId: userBranchId
            }
        });
    } catch (error) {
        res.status(500).send(error.message);
    }
};