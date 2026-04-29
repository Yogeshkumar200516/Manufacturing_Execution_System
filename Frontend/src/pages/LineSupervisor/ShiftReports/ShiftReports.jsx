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
import SummarizeOutlinedIcon from "@mui/icons-material/SummarizeOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import SpeedOutlinedIcon from "@mui/icons-material/SpeedOutlined";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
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
    key: "total_reports",
    label: "Total Reports",
    description: "All shift reports currently visible in the selected reporting window.",
    icon: <SummarizeOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "signed_off_reports",
    label: "Signed Off",
    description: "Reports already reviewed and confirmed by supervisor sign-off.",
    icon: <AssignmentTurnedInOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "average_oee",
    label: "Average OEE",
    description: "Overall equipment effectiveness average for filtered shift reports.",
    icon: <SpeedOutlinedIcon />,
    color: "#f59e0b",
    suffix: "%",
  },
  {
    key: "average_quality",
    label: "Average Quality",
    description: "Average quality score maintained across selected station reports.",
    icon: <WorkspacePremiumOutlinedIcon />,
    color: "#8b5cf6",
    suffix: "%",
  },
];

function ShiftReports() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filters, setFilters] = useState({ date_from: "", date_to: "", shift: "", station_id: "" });
  const [data, setData] = useState({
    summary: {},
    reports: [],
    stations: [],
    performance_highlights: [],
    shift_options: [],
  });
  const [dialog, setDialog] = useState({ open: false, report: null, notes: "" });

  const loadData = async (nextFilters = filters) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      Object.entries(nextFilters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const response = await apiFetch(`/api/shift-reports${params.toString() ? `?${params.toString()}` : ""}`);
      setData(
        response.data || {
          summary: {},
          reports: [],
          stations: [],
          performance_highlights: [],
          shift_options: [],
        }
      );
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load shift reports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const bestStation = useMemo(
    () => (data.performance_highlights || []).find((item) => Number(item.total_reports || 0) > 0) || null,
    [data.performance_highlights]
  );

  const handleSignOff = async () => {
    if (!dialog.report) return;

    try {
      setSaving(true);
      const response = await apiFetch(`/api/shift-reports/${dialog.report.id}/sign-off`, {
        method: "PATCH",
        body: JSON.stringify({ notes: dialog.notes }),
      });
      setMessage(response.message || "Shift report signed off successfully");
      setDialog({ open: false, report: null, notes: "" });
      loadData();
    } catch (actionError) {
      setError(actionError.message || "Failed to sign off shift report");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <StandardPageHeader
        icon={<InsightsOutlinedIcon />}
        title="Shift Reports"
        description="Review end-of-shift performance, compare station KPIs, validate output quality, and complete sign-off from a cleaner supervisor reporting workspace."
        primary={theme.palette.primary.main}
      />

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 8 }}>
          <Card sx={getTableCardSx(theme)}>
            <CardContent>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    type="date"
                    label="From"
                    value={filters.date_from}
                    onChange={(event) => setFilters((prev) => ({ ...prev, date_from: event.target.value }))}
                    fullWidth
                    size="small"
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    type="date"
                    label="To"
                    value={filters.date_to}
                    onChange={(event) => setFilters((prev) => ({ ...prev, date_to: event.target.value }))}
                    fullWidth
                    size="small"
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    select
                    label="Shift"
                    value={filters.shift}
                    onChange={(event) => setFilters((prev) => ({ ...prev, shift: event.target.value }))}
                    fullWidth
                    size="small"
                  >
                    <MenuItem value="">All Shifts</MenuItem>
                    {(data.shift_options || []).map((option) => (
                      <MenuItem key={option} value={option}>
                        {option}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    select
                    label="Station"
                    value={filters.station_id}
                    onChange={(event) => setFilters((prev) => ({ ...prev, station_id: event.target.value }))}
                    fullWidth
                    size="small"
                  >
                    <MenuItem value="">All Stations</MenuItem>
                    {(data.stations || []).map((station) => (
                      <MenuItem key={station.id} value={station.id}>
                        {station.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <Button variant="contained" onClick={() => loadData(filters)}>
                      Apply Filters
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        const reset = { date_from: "", date_to: "", shift: "", station_id: "" };
                        setFilters(reset);
                        loadData(reset);
                      }}
                    >
                      Reset
                    </Button>
                  </Stack>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={getTableCardSx(theme)}>
            <Box sx={{ px: 2, py: 1.75, borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.18)}` }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <FactCheckOutlinedIcon color="primary" />
                <Typography variant="h6" fontWeight={800}>
                  Best Station Snapshot
                </Typography>
              </Stack>
            </Box>
            <CardContent>
              {bestStation ? (
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: `1.5px solid ${alpha("#10b981", 0.45)}`,
                    backgroundColor: alpha("#10b981", 0.08),
                  }}
                >
                  <Typography fontWeight={800}>{bestStation.station_name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {bestStation.line_name} • {bestStation.station_code}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    OEE {bestStation.average_oee}% • Quality {bestStation.average_quality}%
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Picks {bestStation.total_picks} • Errors {bestStation.total_errors} • Reports {bestStation.total_reports}
                  </Typography>
                </Box>
              ) : (
                <Alert severity="info" variant="outlined">
                  No station performance data is available yet.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={getTableCardSx(theme)}>
            <Box sx={{ px: 2, py: 1.75, borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.18)}` }}>
              <Typography variant="h6" fontWeight={800}>
                Performance Highlights
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Station-wise quick comparison for OEE, quality, and issue counts.
              </Typography>
            </Box>
            <CardContent>
              <Stack spacing={1.5}>
                {(data.performance_highlights || []).map((item, index) => (
                  <Box
                    key={item.id}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: `1.5px solid ${alpha(index % 2 === 0 ? "#2563eb" : "#8b5cf6", 0.45)}`,
                      backgroundColor: alpha(index % 2 === 0 ? "#2563eb" : "#8b5cf6", 0.05),
                    }}
                  >
                    <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1}>
                      <Box>
                        <Typography fontWeight={800}>{item.station_name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {item.line_name} • {item.station_code}
                        </Typography>
                      </Box>
                      <Chip size="small" label={`${item.average_oee}% OEE`} color="primary" />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      Quality {item.average_quality}% • Errors {item.total_errors} • Reports {item.total_reports}
                    </Typography>
                  </Box>
                ))}
                {!data.performance_highlights?.length ? (
                  <Alert severity="info" variant="outlined">
                    Performance highlights will appear once reports are available.
                  </Alert>
                ) : null}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 8 }}>
          <StandardTableCard
            title="Shift Report Registry"
            subtitle="Supervisor-ready report summaries with sign-off actions and quality visibility."
            theme={theme}
            minWidth={1180}
            columns={[
              { key: "shift", label: "Shift", width: 240 },
              { key: "output", label: "Output", width: 180 },
              { key: "quality", label: "Quality", width: 220 },
              { key: "notes", label: "Supervisor Notes", width: 330 },
              { key: "actions", label: "Actions", width: 190, align: "right" },
            ]}
            rows={(data.reports || []).map((report) => (
              <TableRow key={report.id} hover>
                <TableCell>
                  <Typography fontWeight={800}>{report.station_name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {report.line_name} • {report.shift} • {String(report.report_date).slice(0, 10)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography>WO {report.completed_work_orders}/{report.total_work_orders}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Picks {report.total_picks} • Avg {report.avg_pick_time_ms || 0} ms
                  </Typography>
                </TableCell>
                <TableCell>
                  <Stack spacing={0.75}>
                    <Chip size="small" label={`OEE ${report.oee_score || 0}%`} color="primary" />
                    <Chip size="small" label={`Quality ${report.quality_rate || 0}%`} color="success" variant="outlined" />
                    <Typography variant="body2" color="text.secondary">
                      FPY {report.first_pass_yield}% • Completion {report.completion_rate}%
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{report.notes || "No supervisor notes added yet."}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {report.submitted_by_name
                      ? `Signed by ${report.submitted_by_name} on ${String(report.submitted_at).slice(0, 16).replace("T", " ")}`
                      : "Pending sign-off"}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Chip size="small" label={`${report.total_errors} errors`} color={Number(report.total_errors || 0) > 0 ? "warning" : "default"} />
                    <Button
                      size="small"
                      variant={report.submitted_at ? "outlined" : "contained"}
                      onClick={() => setDialog({ open: true, report, notes: report.notes || "" })}
                    >
                      {report.submitted_at ? "Update" : "Sign Off"}
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            emptyMessage="No shift reports match the selected filters."
          />
        </Grid>
      </Grid>

      <Dialog open={dialog.open} onClose={() => setDialog({ open: false, report: null, notes: "" })} fullWidth maxWidth="sm" PaperProps={getDialogPaperProps(theme, 660)}>
        <StandardDialogTitle
          title={dialog.report?.submitted_at ? "Update Shift Sign-Off" : "Sign Off Shift Report"}
          onClose={() => setDialog({ open: false, report: null, notes: "" })}
        />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">
              Confirm the report status, add observations for traceability, and complete supervisor sign-off for the selected shift.
            </Typography>
            <TextField
              label="Supervisor Notes"
              value={dialog.notes}
              onChange={(event) => setDialog((prev) => ({ ...prev, notes: event.target.value }))}
              fullWidth
              multiline
              minRows={4}
            />
          </Stack>
        </DialogContent>
        <StandardDialogActions
          onCancel={() => setDialog({ open: false, report: null, notes: "" })}
          onConfirm={handleSignOff}
          confirmLabel="Confirm"
          savingLabel={saving ? "Saving..." : "Confirm"}
          confirmProps={{ disabled: saving }}
        />
      </Dialog>
    </Stack>
  );
}

export default ShiftReports;
