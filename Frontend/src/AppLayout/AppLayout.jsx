import React from 'react';
import { Routes, Route, Outlet, Navigate } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';
import Login from '../components/LoginPage/Login.jsx';
import Navbar from '../components/Navbar/Navbar.jsx';
import Box from '@mui/material/Box';

// LineSupervisor pages
import ErrorLogs from '../pages/LineSupervisor/ErrorLogs/ErrorLogs.jsx';
import LiveDashboard from '../pages/LineSupervisor/LiveDashboard/LiveDashboard.jsx';
import OperatorAssignment from '../pages/LineSupervisor/OperatorAssignment/OperatorAssignment.jsx';
import OverrideManagement from '../pages/LineSupervisor/OverrideManagement/OverrideManagement.jsx';
import ShiftReports from '../pages/LineSupervisor/ShiftReports/ShiftReports.jsx';
import WorkManagement from '../pages/LineSupervisor/WorkOrderManagement/WorkManagement.jsx';

// Operator pages
import OverrideRequest from '../pages/Operator/OverrideRequest/OverrideRequest.jsx';
import PickExecutionSystem from '../pages/Operator/PickExecutionSystem/PickExecutionSystem.jsx';
import SessionSummary from '../pages/Operator/SessionSummary/SessionSummary.jsx';

// PlantManager pages
import BomApproval from '../pages/PlantManager/BOMApproval/BomApproval.jsx';
import PlantManagerDashboard from '../pages/PlantManager/Dashboard/Dashboard.jsx';
import OgranizationManagement from '../pages/PlantManager/OrganizationManagement/OgranizationManagement.jsx';
import ReportsAudits from '../pages/PlantManager/ReportsAudits/ReportsAudits.jsx';
import SystemSettings from '../pages/PlantManager/SystemSettings/SystemSettings.jsx';
import UserManagement from '../pages/PlantManager/UserManagement/UserManagement.jsx';

// ProductionEngineer pages
import AssemblySequence from '../pages/ProductionEngineer/AssemblySequenceBuilder/AssemblySequence.jsx';
import BomManagement from '../pages/ProductionEngineer/BOMManagement/BomManagement.jsx';
import ConfigurationRules from '../pages/ProductionEngineer/ConfigurationRules/ConfigurationRules.jsx';
import PartsManagement from '../pages/ProductionEngineer/PartsManagement/PartsManagement.jsx';
import HardwareMapping from '../pages/ProductionEngineer/SlotHardwareMapping/HardwareMapping.jsx';

const CenteredMessage = ({ title }) => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
    <h1>{title}</h1>
  </div>
);

const RoleBasedRedirect = () => {
  const userStr = localStorage.getItem('user');
  if (!userStr) return <Navigate to="/login" replace />;

  try {
    const user = JSON.parse(userStr);
    switch (user.role) {
      case 'plant_manager':        return <Navigate to="/plant-manager/dashboard" replace />;
      case 'production_engineer':  return <Navigate to="/production-engineer/assembly-sequence" replace />;
      case 'line_supervisor':      return <Navigate to="/line-supervisor/live-dashboard" replace />;
      case 'operator':             return <Navigate to="/operator/pick-execution" replace />;
      default:                     return <CenteredMessage title="Unknown Role" />;
    }
  } catch (e) {
    return <Navigate to="/login" replace />;
  }
};

const AppLayout = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* ── Main layout: sidebar (Navbar) + scrollable content area ── */}
      <Route
        element={
          <Box
            sx={{
              display: 'flex',
              // Outer shell must never exceed the viewport width.
              // overflow:'hidden' here stops the flex container itself from
              // growing wider than 100vw when a child is oversized.
              width: '100vw',
              maxWidth: '100vw',
              overflow: 'hidden',
            }}
          >
            <Navbar />

            {/*
              THE KEY FIX — two properties working together:
              ─────────────────────────────────────────────
              1. minWidth: 0
                 By default every flex child has min-width: auto, which means
                 "be at least as wide as my content". Without this, the main
                 area would grow to 1100 px (the table's minWidth) even when
                 the viewport is only 900 px, pushing the page wider.
                 Setting minWidth: 0 breaks that chain and lets the box shrink
                 to whatever space is left after the Navbar.

              2. overflow: 'hidden'  (on the wrapper) + overflowY: 'auto' (scroll)
                 Clips any child that still tries to bleed out horizontally,
                 while keeping normal vertical scrolling for long pages.

              3. width: 0  — NOT used here; flexGrow:1 + minWidth:0 is enough
                 and avoids collapsing the box on some browsers.
            */}
            <Box
              component="main"
              sx={{
                flexGrow: 1,
                minWidth: 0,         // ← prevents flex min-width:auto expansion
                overflow: 'hidden',  // ← clips horizontal bleed
                overflowY: 'auto',   // ← keeps vertical scroll working
                py: 3,
                px: { xs: 2, sm: 3 , md: 5},
                mt: 8,
              }}
            >
              <Outlet />
            </Box>
          </Box>
        }
      >
        <Route path="/" element={<RoleBasedRedirect />} />

        {/* Plant Manager Routes */}
        <Route element={<ProtectedRoute allowedRoles={['plant_manager']} />}>
          <Route path="/plant-manager/dashboard"             element={<PlantManagerDashboard />} />
          <Route path="/plant-manager/bom-approval"          element={<BomApproval />} />
          <Route path="/plant-manager/organization-management" element={<OgranizationManagement />} />
          <Route path="/plant-manager/reports-audits"        element={<ReportsAudits />} />
          <Route path="/plant-manager/system-settings"       element={<SystemSettings />} />
          <Route path="/plant-manager/user-management"       element={<UserManagement />} />
        </Route>

        {/* Production Engineer Routes */}
        <Route element={<ProtectedRoute allowedRoles={['production_engineer']} />}>
          <Route path="/production-engineer/assembly-sequence" element={<AssemblySequence />} />
          <Route path="/production-engineer/bom-management"    element={<BomManagement />} />
          <Route path="/production-engineer/configuration-rules" element={<ConfigurationRules />} />
          <Route path="/production-engineer/parts-management"  element={<PartsManagement />} />
          <Route path="/production-engineer/hardware-mapping"  element={<HardwareMapping />} />
        </Route>

        {/* Line Supervisor Routes */}
        <Route element={<ProtectedRoute allowedRoles={['line_supervisor']} />}>
          <Route path="/line-supervisor/live-dashboard"      element={<LiveDashboard />} />
          <Route path="/line-supervisor/error-logs"          element={<ErrorLogs />} />
          <Route path="/line-supervisor/operator-assignment" element={<OperatorAssignment />} />
          <Route path="/line-supervisor/override-management" element={<OverrideManagement />} />
          <Route path="/line-supervisor/shift-reports"       element={<ShiftReports />} />
          <Route path="/line-supervisor/work-management"     element={<WorkManagement />} />
        </Route>

        {/* Operator Routes */}
        <Route element={<ProtectedRoute allowedRoles={['operator']} />}>
          <Route path="/operator/pick-execution"   element={<PickExecutionSystem />} />
          <Route path="/operator/override-request" element={<OverrideRequest />} />
          <Route path="/operator/session-summary"  element={<SessionSummary />} />
        </Route>

      </Route>
    </Routes>
  );
};

export default AppLayout;