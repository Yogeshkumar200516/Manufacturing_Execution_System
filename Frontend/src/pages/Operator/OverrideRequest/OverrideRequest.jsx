import React, { useEffect, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  Grid,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PendingActionsOutlinedIcon from "@mui/icons-material/PendingActionsOutlined";
import TaskAltOutlinedIcon from "@mui/icons-material/TaskAltOutlined";
import HighlightOffOutlinedIcon from "@mui/icons-material/HighlightOffOutlined";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, StandardDialogTitle, getDialogPaperProps, customScrollbar, getTableCardSx } from "../../../utils/uiHelpers";

const initialForm = {
  session_id: "",
  step_id: "",
  pick_event_id: "",
  reason: "hardware_malfunction",
  notes: "",
};

function OverrideRequest() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [data, setData] = useState({ requests: [], active_sessions: [], override_reasons: [] });
  const [form, setForm] = useState(initialForm);

  const summary = {
    pending_requests: (data.requests || []).filter((item) => item.status === "pending").length,
    approved_requests: (data.requests || []).filter((item) => item.status === "approved").length,
    rejected_requests: (data.requests || []).filter((item) => item.status === "rejected").length,
    total_requests: (data.requests || []).length,
  };

  const summaryCards = [
    { key: "pending_requests", label: "Pending Requests", description: "Override requests still awaiting supervisor response.", icon: <PendingActionsOutlinedIcon />, color: "#f59e0b" },
    { key: "approved_requests", label: "Approved", description: "Requests approved for controlled continuation.", icon: <TaskAltOutlinedIcon />, color: "#10b981" },
    { key: "rejected_requests", label: "Rejected", description: "Requests rejected and returned with corrective action.", icon: <HighlightOffOutlinedIcon />, color: "#ef4444" },
    { key: "total_requests", label: "Total Requests", description: "All override requests submitted by the operator.", icon: <ReportProblemOutlinedIcon />, color: "#2563eb" },
  ];

  const selectedSession = (data.active_sessions || []).find((session) => session.id === form.session_id);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/override-request");
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load override request data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const submitRequest = async () => {
    try {
      const response = await apiFetch("/api/override-request", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setMessage(response.message || "Override request submitted");
      setDialogOpen(false);
      setForm(initialForm);
      loadData();
    } catch (submitError) {
      setError(submitError.message || "Failed to submit override request");
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <StandardPageHeader
        icon={<ReportProblemOutlinedIcon />}
        title="Override Request"
        description="Submit a supervisor override request when hardware, shortage, or verification issues block step completion during a live pick session."
        primary={theme.palette.primary.main}
      />

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="flex-end">
        <Button variant="contained" onClick={() => setDialogOpen(true)}>New Override Request</Button>
      </Stack>

      <SummaryCardsRow cards={summaryCards} data={summary} theme={theme} />

      <Grid container spacing={2}>
        {(data.requests || []).map((requestItem) => (
          <Grid key={requestItem.id} size={{ xs: 12, md: 6, xl: 4 }}>
            <Card sx={getTableCardSx(theme)}>
              <CardContent>
                <Stack spacing={1.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography fontWeight={800}>{requestItem.wo_number}</Typography>
                    <Chip
                      size="small"
                      icon={
                        requestItem.status === "approved" ? <TaskAltOutlinedIcon /> : requestItem.status === "rejected" ? <HighlightOffOutlinedIcon /> : <PendingActionsOutlinedIcon />
                      }
                      label={requestItem.status}
                      color={requestItem.status === "approved" ? "success" : requestItem.status === "rejected" ? "error" : "warning"}
                    />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    Step {requestItem.step_no}: {requestItem.step_name || requestItem.instruction_text}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Reason: {requestItem.reason}
                  </Typography>
                  <Typography>{requestItem.notes || "No operator notes provided."}</Typography>
                  <Box sx={{ p: 1.5, borderRadius: 2, backgroundColor: alpha(theme.palette.primary.main, 0.05) }}>
                    <Typography variant="body2" color="text.secondary">
                      Review
                    </Typography>
                    <Typography>{requestItem.review_notes || "Awaiting supervisor action"}</Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
        {!data.requests?.length ? (
          <Grid size={{ xs: 12 }}>
            <Alert severity="info" variant="outlined">No override requests submitted yet.</Alert>
          </Grid>
        ) : null}
      </Grid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm" PaperProps={getDialogPaperProps(theme, 640)}>
        <StandardDialogTitle title="Create Override Request" onClose={() => setDialogOpen(false)} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField select label="Active Session" value={form.session_id} onChange={(event) => setForm((prev) => ({ ...prev, session_id: event.target.value }))} fullWidth size="small">
              {(data.active_sessions || []).map((session) => (
                <MenuItem key={session.id} value={session.id}>
                  {session.wo_number} • {session.station_name} • {session.unit_serial_no || "No unit serial"}
                </MenuItem>
              ))}
            </TextField>
            <TextField select label="Step" value={form.step_id} onChange={(event) => {
              const stepId = event.target.value;
              const step = selectedSession?.steps?.find((item) => item.step_id === stepId);
              setForm((prev) => ({ ...prev, step_id: stepId, pick_event_id: step?.pick_event_id || "" }));
            }} fullWidth disabled={!selectedSession} size="small">
              {(selectedSession?.steps || []).map((step) => (
                <MenuItem key={step.step_id} value={step.step_id}>
                  Step {step.step_no} - {step.step_name || step.instruction_text}
                </MenuItem>
              ))}
            </TextField>
            <TextField label="Pick Event ID" value={form.pick_event_id} onChange={(event) => setForm((prev) => ({ ...prev, pick_event_id: event.target.value }))} fullWidth helperText="Auto-filled from latest event when available." size="small" />
            <TextField select label="Reason" value={form.reason} onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))} fullWidth size="small">
              {(data.override_reasons || []).map((reason) => (
                <MenuItem key={reason} value={reason}>{reason}</MenuItem>
              ))}
            </TextField>
            <TextField label="Notes" value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} fullWidth multiline minRows={4} size="small" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitRequest}>Submit Request</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default OverrideRequest;
