require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const authRoutes = require('./src/routes/authRoutes');
const organizationManagementRoutes = require('./src/routes/organizationManagementRoutes');
const userManagementRoutes = require('./src/routes/userManagementRoutes');
const partsManagementRoutes = require('./src/routes/partsManagementRoutes');
const bomManagementRoutes = require('./src/routes/bomManagementRoutes');
const assemblySequenceRoutes = require('./src/routes/assemblySequenceRoutes');
const hardwareMappingRoutes = require('./src/routes/hardwareMappingRoutes');
const bomApprovalRoutes = require('./src/routes/bomApprovalRoutes');
const workOrderManagementRoutes = require('./src/routes/workOrderManagementRoutes');
const operatorAssignmentRoutes = require('./src/routes/operatorAssignmentRoutes');
const pickExecutionRoutes = require('./src/routes/pickExecutionRoutes');
const overrideRequestRoutes = require('./src/routes/overrideRequestRoutes');
const overrideManagementRoutes = require('./src/routes/overrideManagementRoutes');
const liveDashboardRoutes = require('./src/routes/liveDashboardRoutes');
const managerDashboardRoutes = require('./src/routes/managerDashboardRoutes');
const errorLogsRoutes = require('./src/routes/errorLogsRoutes');
const sessionSummaryRoutes = require('./src/routes/sessionSummaryRoutes');
const shiftReportsRoutes = require('./src/routes/shiftReportsRoutes');
const reportsAuditLogsRoutes = require('./src/routes/reportsAuditLogsRoutes');
const systemSettingsRoutes = require('./src/routes/systemSettingsRoutes');
const configurationRulesRoutes = require('./src/routes/configurationRulesRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/organization-management', organizationManagementRoutes);
app.use('/api/user-management', userManagementRoutes);
app.use('/api/parts-management', partsManagementRoutes);
app.use('/api/bom-management', bomManagementRoutes);
app.use('/api/assembly-sequence', assemblySequenceRoutes);
app.use('/api/hardware-mapping', hardwareMappingRoutes);
app.use('/api/bom-approval', bomApprovalRoutes);
app.use('/api/work-order-management', workOrderManagementRoutes);
app.use('/api/operator-assignment', operatorAssignmentRoutes);
app.use('/api/pick-execution', pickExecutionRoutes);
app.use('/api/override-request', overrideRequestRoutes);
app.use('/api/override-management', overrideManagementRoutes);
app.use('/api/live-dashboard', liveDashboardRoutes);
app.use('/api/manager-dashboard', managerDashboardRoutes);
app.use('/api/error-logs', errorLogsRoutes);
app.use('/api/session-summary', sessionSummaryRoutes);
app.use('/api/shift-reports', shiftReportsRoutes);
app.use('/api/reports-audit-logs', reportsAuditLogsRoutes);
app.use('/api/system-settings', systemSettingsRoutes);
app.use('/api/configuration-rules', configurationRulesRoutes);

// Base route
app.get('/', (req, res) => {
  res.json({ message: 'Caterpillar Smart Pick System API is running' });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
