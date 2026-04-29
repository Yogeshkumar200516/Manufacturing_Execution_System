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
  TableCell,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import CrisisAlertOutlinedIcon from "@mui/icons-material/CrisisAlertOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, StandardTableCard, StandardDialogTitle, getDialogPaperProps, customScrollbar, getTableCardSx } from "../../../utils/uiHelpers";

const summaryCards = [
  { key: "total_logs", label: "Total Logs", description: "All captured error records in the current filter scope.", icon: <ReportProblemOutlinedIcon />, color: "#2563eb" },
  { key: "open_logs", label: "Open Logs", description: "Errors still open and awaiting supervisor ownership.", icon: <ErrorOutlineOutlinedIcon />, color: "#f59e0b" },
  { key: "critical_logs", label: "Critical Logs", description: "High-severity logs that may block execution continuity.", icon: <CrisisAlertOutlinedIcon />, color: "#ef4444" },
  { key: "resolved_logs", label: "Resolved Logs", description: "Errors already resolved and closed in the log.", icon: <VerifiedOutlinedIcon />, color: "#10b981" },
];

function ErrorLogs() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filters, setFilters] = useState({ severity: "", status: "", station_id: "" });
  const [data, setData] = useState({ logs: [], stations: [], summary: {}, severity_options: [], status_options: [] });
  const [dialog, setDialog] = useState({ open: false, type: "", log: null });
  const [actionNote, setActionNote] = useState("");

  const loadData = async (nextFilters = filters) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      Object.entries(nextFilters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const response = await apiFetch(`/api/error-logs${params.toString() ? `?${params.toString()}` : ""}`);
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load error logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const applyFilters = () => loadData(filters);

  const openActionDialog = (type, log) => {
    setDialog({ open: true, type, log });
    setActionNote("");
  };

  const runAction = async () => {
    if (!dialog.log) return;

    try {
      const endpointMap = {
        acknowledge: `/api/error-logs/${dialog.log.id}/acknowledge`,
        resolve: `/api/error-logs/${dialog.log.id}/resolve`,
        escalate: `/api/error-logs/${dialog.log.id}/escalate`,
      };

      const payload =
        dialog.type === "resolve"
          ? { resolution_notes: actionNote }
          : dialog.type === "escalate"
            ? { resolution_notes: actionNote }
            : {};

      const response = await apiFetch(endpointMap[dialog.type], {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setMessage(response.message || "Error log updated successfully");
      setDialog({ open: false, type: "", log: null });
      loadData();
    } catch (actionError) {
      setError(actionError.message || "Failed to update error log");
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <StandardPageHeader
        icon={<ReportProblemOutlinedIcon />}
        title="Error Logs"
        description="Review hardware and execution exceptions, filter by severity and station, then acknowledge, resolve, or escalate them from one supervisor workspace."
        primary={theme.palette.primary.main}
      />

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <Card sx={getTableCardSx(theme)}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 3 }}>
              <TextField select label="Severity" value={filters.severity} onChange={(event) => setFilters((prev) => ({ ...prev, severity: event.target.value }))} fullWidth size="small">
                <MenuItem value="">All</MenuItem>
                {(data.severity_options || []).map((option) => (
                  <MenuItem key={option} value={option}>{option}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <TextField select label="Status" value={filters.status} onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))} fullWidth size="small">
                <MenuItem value="">All</MenuItem>
                {(data.status_options || []).map((option) => (
                  <MenuItem key={option} value={option}>{option}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField select label="Station" value={filters.station_id} onChange={(event) => setFilters((prev) => ({ ...prev, station_id: event.target.value }))} fullWidth size="small">
                <MenuItem value="">All Stations</MenuItem>
                {(data.stations || []).map((station) => (
                  <MenuItem key={station.id} value={station.id}>{station.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <Button variant="contained" fullWidth sx={{ height: "100%" }} onClick={applyFilters}>Apply</Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <StandardTableCard
        title="Error Log Registry"
        subtitle="Filtered alert records with direct supervisory actions."
        theme={theme}
        minWidth={1280}
        columns={[
          { key: "alert", label: "Alert", width: 320 },
          { key: "station", label: "Station", width: 180 },
          { key: "source", label: "Source", width: 180 },
          { key: "status", label: "Status", width: 160 },
          { key: "timeline", label: "Timeline", width: 220 },
          { key: "actions", label: "Actions", width: 220, align: "right" },
        ]}
        rows={(data.logs || []).map((log) => (
          <TableRow key={log.id} hover>
            <TableCell>
              <Typography fontWeight={700}>{log.message}</Typography>
              <Typography variant="body2" color="text.secondary">
                {log.alert_type} • WO {log.wo_number || "N/A"} • Operator {log.operator_name || "N/A"}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography>{log.station_name}</Typography>
              <Typography variant="body2" color="text.secondary">{log.station_code}</Typography>
            </TableCell>
            <TableCell>
              <Typography>{log.source}</Typography>
              <Typography variant="body2" color="text.secondary">{log.device_code || "No device linked"}</Typography>
            </TableCell>
            <TableCell>
              <Stack spacing={0.75}>
                <Chip size="small" label={log.severity} color={log.severity === "critical" || log.severity === "fatal" ? "error" : log.severity === "warning" ? "warning" : "default"} />
                <Chip size="small" label={log.status} variant="outlined" />
              </Stack>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{String(log.created_at).slice(0, 16).replace("T", " ")}</Typography>
              <Typography variant="body2" color="text.secondary">
                Ack {log.acknowledged_by_name || "No"} • Resolved {log.resolved_by_name || "No"}
              </Typography>
            </TableCell>
            <TableCell align="right">
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                {log.status === "open" ? <Button size="small" variant="outlined" onClick={() => openActionDialog("acknowledge", log)}>Acknowledge</Button> : null}
                {log.status !== "resolved" ? <Button size="small" variant="outlined" color="success" onClick={() => openActionDialog("resolve", log)}>Resolve</Button> : null}
                {log.status !== "escalated" && log.status !== "resolved" ? <Button size="small" variant="outlined" color="warning" onClick={() => openActionDialog("escalate", log)}>Escalate</Button> : null}
              </Stack>
            </TableCell>
          </TableRow>
        ))}
        emptyMessage="No error logs available for the selected filters."
      />

      <Dialog open={dialog.open} onClose={() => setDialog({ open: false, type: "", log: null })} fullWidth maxWidth="sm" PaperProps={getDialogPaperProps(theme, 640)}>
        <StandardDialogTitle
          title={dialog.type === "acknowledge" ? "Acknowledge Error" : dialog.type === "resolve" ? "Resolve Error" : "Escalate Error"}
          onClose={() => setDialog({ open: false, type: "", log: null })}
        />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">
              {dialog.type === "acknowledge"
                ? "Confirm that you are taking ownership of this issue."
                : dialog.type === "resolve"
                  ? "Add a short resolution note for traceability."
                  : "Add escalation notes for follow-up."}
            </Typography>
            {dialog.type !== "acknowledge" ? (
              <TextField label="Notes" value={actionNote} onChange={(event) => setActionNote(event.target.value)} fullWidth multiline minRows={4} size="small" />
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialog({ open: false, type: "", log: null })}>Cancel</Button>
          <Button variant="contained" onClick={runAction}>Confirm</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default ErrorLogs;
