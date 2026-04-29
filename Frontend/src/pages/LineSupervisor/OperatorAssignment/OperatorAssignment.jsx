import React, { useEffect, useMemo, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogContent,
  Grid,
  LinearProgress,
  MenuItem,
  Stack,
  TableCell,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import GroupAddOutlinedIcon from "@mui/icons-material/GroupAddOutlined";
import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import PlayLessonOutlinedIcon from "@mui/icons-material/PlayLessonOutlined";
import Groups2OutlinedIcon from "@mui/icons-material/Groups2Outlined";
import { apiFetch } from "../../../utils/api";
import {
  StandardDialogActions,
  StandardDialogTitle,
  StandardPageHeader,
  StandardTableCard,
  SummaryCardsRow,
  customScrollbar,
  getDialogPaperProps,
  getTableCardSx,
} from "../../../utils/uiHelpers";

const summaryCards = [
  {
    key: "active_assignments",
    label: "Active Assignments",
    description: "Operators currently linked to live work orders on the floor.",
    icon: <AssignmentIndOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "primary_assignments",
    label: "Primary Operators",
    description: "Main operator ownership assignments across active work orders.",
    icon: <GroupAddOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "today_shift_plans",
    label: "Today's Shift Plans",
    description: "Shift station plans prepared for the current production day.",
    icon: <CalendarMonthOutlinedIcon />,
    color: "#f59e0b",
  },
  {
    key: "active_sessions",
    label: "Active Sessions",
    description: "Execution sessions currently running under assigned operators.",
    icon: <PlayLessonOutlinedIcon />,
    color: "#8b5cf6",
  },
];

const assignmentFormInitial = {
  wo_id: "",
  operator_id: "",
  is_primary: true,
};

const shiftFormInitial = {
  user_id: "",
  station_id: "",
  shift: "morning",
  shift_date: new Date().toISOString().slice(0, 10),
  start_time: "",
  end_time: "",
  notes: "",
};

function OperatorAssignment() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({
    assignments: [],
    operators: [],
    work_orders: [],
    stations: [],
    shift_assignments: [],
    summary: {},
    shift_options: [],
  });
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [shiftDialogOpen, setShiftDialogOpen] = useState(false);
  const [assignmentForm, setAssignmentForm] = useState(assignmentFormInitial);
  const [shiftForm, setShiftForm] = useState(shiftFormInitial);

  const upcomingPlans = useMemo(() => (data.shift_assignments || []).slice(0, 6), [data.shift_assignments]);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/operator-assignment");
      setData(
        response.data || {
          assignments: [],
          operators: [],
          work_orders: [],
          stations: [],
          shift_assignments: [],
          summary: {},
          shift_options: [],
        }
      );
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load operator assignments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const assignOperator = async () => {
    try {
      const response = await apiFetch("/api/operator-assignment", {
        method: "POST",
        body: JSON.stringify(assignmentForm),
      });
      setMessage(response.message || "Operator assigned successfully");
      setAssignDialogOpen(false);
      setAssignmentForm(assignmentFormInitial);
      loadData();
    } catch (assignError) {
      setError(assignError.message || "Failed to assign operator");
    }
  };

  const unassignOperator = async (assignmentId) => {
    try {
      const response = await apiFetch(`/api/operator-assignment/${assignmentId}/unassign`, {
        method: "PATCH",
      });
      setMessage(response.message || "Operator unassigned successfully");
      loadData();
    } catch (unassignError) {
      setError(unassignError.message || "Failed to unassign operator");
    }
  };

  const saveShiftPlan = async () => {
    try {
      const response = await apiFetch("/api/operator-assignment/shift-assignments", {
        method: "POST",
        body: JSON.stringify(shiftForm),
      });
      setMessage(response.message || "Shift plan created successfully");
      setShiftDialogOpen(false);
      setShiftForm(shiftFormInitial);
      loadData();
    } catch (shiftError) {
      setError(shiftError.message || "Failed to create shift plan");
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Stack direction={{ xs: "column", lg: "row" }} spacing={2.5} justifyContent="space-between" alignItems={{ lg: "center" }}>
        <StandardPageHeader
          icon={<Groups2OutlinedIcon />}
          title="Operator Assignment"
          description="Assign operators to released work orders, choose primary ownership, and build station-ready shift plans with a consistent supervisor workflow."
          primary={theme.palette.primary.main}
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button variant="contained" size="large" onClick={() => setAssignDialogOpen(true)}>
            Assign Operator
          </Button>
          <Button variant="outlined" size="large" onClick={() => setShiftDialogOpen(true)}>
            Create Shift Plan
          </Button>
        </Stack>
      </Stack>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 8 }}>
          <StandardTableCard
            title="Active Work Order Assignments"
            subtitle="Current operator ownership across stations, work orders, and released execution plans."
            theme={theme}
            minWidth={1080}
            columns={[
              { key: "operator", label: "Operator", width: 250 },
              { key: "workOrder", label: "Work Order", width: 220 },
              { key: "station", label: "Station", width: 180 },
              { key: "assignment", label: "Assignment", width: 180 },
              { key: "actions", label: "Actions", width: 130, align: "right" },
            ]}
            rows={(data.assignments || []).map((assignment) => (
              <TableRow key={assignment.id} hover>
                <TableCell>
                  <Typography fontWeight={700}>{assignment.operator_name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {assignment.employee_id} {assignment.rfid_tag ? `• RFID ${assignment.rfid_tag}` : ""}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography fontWeight={700}>{assignment.wo_number}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {assignment.product_name}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography>{assignment.station_name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {assignment.station_code}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Stack spacing={0.75}>
                    <Chip
                      size="small"
                      label={assignment.unassigned_at ? "Unassigned" : assignment.is_primary ? "Primary" : "Secondary"}
                      color={assignment.unassigned_at ? "default" : assignment.is_primary ? "success" : "info"}
                    />
                    <Typography variant="body2" color="text.secondary">
                      {String(assignment.assigned_at).slice(0, 16).replace("T", " ")}
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell align="right">
                  {!assignment.unassigned_at ? (
                    <Button variant="outlined" size="small" onClick={() => unassignOperator(assignment.id)}>
                      Unassign
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
            emptyMessage="No assignments created yet."
          />
        </Grid>

        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={getTableCardSx(theme)}>
            <Box sx={{ px: 2, py: 1.75, borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.18)}` }}>
              <Typography variant="h6" fontWeight={800}>
                Shift Assignment Plan
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Upcoming station coverage and operator timing for the day.
              </Typography>
            </Box>
            <CardContent>
              <Stack spacing={1.5}>
                {upcomingPlans.map((plan, index) => (
                  <Box
                    key={plan.id}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: `1.5px solid ${alpha(index % 2 === 0 ? "#2563eb" : "#10b981", 0.5)}`,
                      backgroundColor: alpha(index % 2 === 0 ? "#2563eb" : "#10b981", 0.06),
                    }}
                  >
                    <Typography fontWeight={700}>{plan.operator_name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {plan.station_name || "No station"} • {plan.shift} • {String(plan.shift_date).slice(0, 10)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {plan.start_time ? String(plan.start_time).slice(11, 16) : "--:--"} to {plan.end_time ? String(plan.end_time).slice(11, 16) : "--:--"}
                    </Typography>
                    {plan.notes ? (
                      <Typography variant="body2" sx={{ mt: 1 }}>
                        {plan.notes}
                      </Typography>
                    ) : null}
                  </Box>
                ))}
                {!upcomingPlans.length ? <Alert severity="info" variant="outlined">No shift plans available yet.</Alert> : null}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={assignDialogOpen} onClose={() => setAssignDialogOpen(false)} fullWidth maxWidth="sm" PaperProps={getDialogPaperProps(theme, 680)}>
        <StandardDialogTitle title="Assign Operator" onClose={() => setAssignDialogOpen(false)} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select
              label="Work Order"
              value={assignmentForm.wo_id}
              onChange={(event) => setAssignmentForm((prev) => ({ ...prev, wo_id: event.target.value }))}
              fullWidth
            >
              {(data.work_orders || []).map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  {item.wo_number} - {item.product_name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Operator"
              value={assignmentForm.operator_id}
              onChange={(event) => setAssignmentForm((prev) => ({ ...prev, operator_id: event.target.value }))}
              fullWidth
            >
              {(data.operators || []).map((operator) => (
                <MenuItem key={operator.id} value={operator.id}>
                  {operator.full_name} - {operator.employee_id}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Primary Assignment"
              value={String(assignmentForm.is_primary)}
              onChange={(event) => setAssignmentForm((prev) => ({ ...prev, is_primary: event.target.value === "true" }))}
              fullWidth
            >
              <MenuItem value="true">Yes</MenuItem>
              <MenuItem value="false">No</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <StandardDialogActions onCancel={() => setAssignDialogOpen(false)} onConfirm={assignOperator} confirmLabel="Assign" />
      </Dialog>

      <Dialog open={shiftDialogOpen} onClose={() => setShiftDialogOpen(false)} fullWidth maxWidth="md" PaperProps={getDialogPaperProps(theme, 820)}>
        <StandardDialogTitle title="Create Shift Plan" onClose={() => setShiftDialogOpen(false)} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  select
                  label="Operator"
                  value={shiftForm.user_id}
                  onChange={(event) => setShiftForm((prev) => ({ ...prev, user_id: event.target.value }))}
                  fullWidth
                >
                  {(data.operators || []).map((operator) => (
                    <MenuItem key={operator.id} value={operator.id}>
                      {operator.full_name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  select
                  label="Station"
                  value={shiftForm.station_id}
                  onChange={(event) => setShiftForm((prev) => ({ ...prev, station_id: event.target.value }))}
                  fullWidth
                >
                  <MenuItem value="">No Station</MenuItem>
                  {(data.stations || []).map((station) => (
                    <MenuItem key={station.id} value={station.id}>
                      {station.line_name} - {station.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  select
                  label="Shift"
                  value={shiftForm.shift}
                  onChange={(event) => setShiftForm((prev) => ({ ...prev, shift: event.target.value }))}
                  fullWidth
                >
                  {(data.shift_options || []).map((shift) => (
                    <MenuItem key={shift} value={shift}>
                      {shift}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  type="date"
                  label="Shift Date"
                  value={shiftForm.shift_date}
                  onChange={(event) => setShiftForm((prev) => ({ ...prev, shift_date: event.target.value }))}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Notes"
                  value={shiftForm.notes}
                  onChange={(event) => setShiftForm((prev) => ({ ...prev, notes: event.target.value }))}
                  fullWidth
                />
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  type="datetime-local"
                  label="Start Time"
                  value={shiftForm.start_time}
                  onChange={(event) => setShiftForm((prev) => ({ ...prev, start_time: event.target.value }))}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  type="datetime-local"
                  label="End Time"
                  value={shiftForm.end_time}
                  onChange={(event) => setShiftForm((prev) => ({ ...prev, end_time: event.target.value }))}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            </Grid>
            <TextField
              label="Supervisor Notes"
              value={shiftForm.notes}
              onChange={(event) => setShiftForm((prev) => ({ ...prev, notes: event.target.value }))}
              fullWidth
              multiline
              minRows={3}
            />
          </Stack>
        </DialogContent>
        <StandardDialogActions onCancel={() => setShiftDialogOpen(false)} onConfirm={saveShiftPlan} confirmLabel="Save Shift Plan" />
      </Dialog>
    </Stack>
  );
}

export default OperatorAssignment;
