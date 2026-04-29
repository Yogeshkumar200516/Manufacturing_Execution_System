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
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import SettingsSuggestOutlinedIcon from "@mui/icons-material/SettingsSuggestOutlined";
import DownloadDoneOutlinedIcon from "@mui/icons-material/DownloadDoneOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import HistoryEduOutlinedIcon from "@mui/icons-material/HistoryEduOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { apiFetch } from "../../../utils/api";

const summaryCards = [
  {
    key: "total_audit_logs",
    label: "Audit Logs",
    description: "All captured system audit records based on the current filter context.",
    icon: <AssessmentOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "config_changes",
    label: "Config Changes",
    description: "Configuration changes written into the audit trail.",
    icon: <SettingsSuggestOutlinedIcon />,
    color: "#f59e0b",
  },
  {
    key: "exports_logged",
    label: "Exports Logged",
    description: "Tracked exports of reporting and compliance-related datasets.",
    icon: <DownloadDoneOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "unread_notifications",
    label: "Unread Alerts",
    description: "Unread notifications that may require managerial follow-up.",
    icon: <NotificationsActiveOutlinedIcon />,
    color: "#ef4444",
  },
];

const customScrollbar = (primaryColor) => ({
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": { background: primaryColor, borderRadius: 8 },
  "&::-webkit-scrollbar-thumb:hover": { background: primaryColor, filter: "brightness(1.2)" },
  scrollbarWidth: "thin",
  scrollbarColor: `${primaryColor} transparent`,
});

function MiniAuditBarChart({ data, color }) {
  const width = 520;
  const height = 230;
  const padding = 28;
  const chartData = data.length ? data : [{ activity_date: "N/A", total_actions: 0 }];
  const maxValue = Math.max(1, ...chartData.map((item) => Number(item.total_actions || 0)));
  const barWidth = Math.max(26, (width - padding * 2) / Math.max(chartData.length * 1.8, 1));

  return (
    <Box sx={{ width: "100%", overflowX: "auto", ...customScrollbar(color) }}>
      <Box sx={{ minWidth: 420 }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="230" role="img" aria-label="Audit activity trend bar chart">
          {[0, 1, 2, 3].map((tick) => {
            const y = padding + (tick * (height - padding * 2)) / 3;
            return (
              <line
                key={tick}
                x1={padding}
                x2={width - padding}
                y1={y}
                y2={y}
                stroke={alpha("#94a3b8", 0.22)}
                strokeDasharray="4 4"
              />
            );
          })}
          {chartData.map((item, index) => {
            const x = padding + index * ((width - padding * 2) / chartData.length) + 18;
            const barHeight = (Number(item.total_actions || 0) / maxValue) * (height - padding * 2);
            const y = height - padding - barHeight;
            return (
              <g key={`${item.activity_date}-${index}`}>
                <rect x={x} y={y} rx="10" ry="10" width={barWidth} height={barHeight} fill={alpha(color, 0.88)} />
                <text x={x + barWidth / 2} y={y - 8} textAnchor="middle" fontSize="12" fill={color}>
                  {item.total_actions || 0}
                </text>
                <text x={x + barWidth / 2} y={height - 8} textAnchor="middle" fontSize="11" fill="#64748b">
                  {String(item.activity_date).slice(5, 10)}
                </text>
              </g>
            );
          })}
        </svg>
      </Box>
    </Box>
  );
}

function ReportsAudits() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const primary = theme.palette.primary.main;
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filters, setFilters] = useState({
    action: "",
    user_id: "",
    entity_type: "",
    date_from: "",
    date_to: "",
  });
  const [data, setData] = useState({
    summary: {},
    audit_logs: [],
    activity_trend: [],
    users: [],
    entity_types: [],
    action_options: [],
  });
  const [selectedLog, setSelectedLog] = useState(null);

  const tooltipComponentsProps = {
    tooltip: {
      sx: {
        bgcolor: isDark ? "#111111" : "#ffffff",
        color: isDark ? "#ffffff" : "#111111",
        border: `1.5px solid ${primary}`,
        borderRadius: 1.5,
        boxShadow: `0 4px 20px ${alpha(primary, 0.22)}`,
        maxWidth: 260,
        p: 1,
      },
    },
    arrow: {
      sx: {
        color: isDark ? "#111111" : "#ffffff",
        "&::before": { border: `1px solid ${primary}` },
      },
    },
  };

  const tableCardSx = {
    border: `1.5px solid ${primary}`,
    borderRadius: 1,
    minWidth: 0,
    maxWidth: "100%",
    overflow: "hidden",
  };

  const loadData = async (nextFilters = filters) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      Object.entries(nextFilters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const response = await apiFetch(`/api/reports-audit-logs${params.toString() ? `?${params.toString()}` : ""}`);
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load reports and audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const latestActivity = useMemo(
    () => [...(data.activity_trend || [])].reverse()[0] || null,
    [data.activity_trend]
  );

  const handleExport = async () => {
    try {
      setExporting(true);
      const response = await apiFetch("/api/reports-audit-logs/export", {
        method: "POST",
        body: JSON.stringify({ filters }),
      });

      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `reports-audit-export-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);

      setMessage(response.message || "Export completed successfully");
      loadData(filters);
    } catch (actionError) {
      setError(actionError.message || "Failed to export audit data");
    } finally {
      setExporting(false);
    }
  };

  const renderTableCard = (title, subtitle, columns, rows, emptyMessage) => (
    <Card sx={tableCardSx}>
      <Box sx={{ px: 2, py: 1.75, borderBottom: `1px solid ${alpha(primary, 0.18)}` }}>
        <Typography variant="h6" fontWeight={800}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subtitle}
        </Typography>
      </Box>
      <Box sx={{ width: "100%", overflowX: "auto", ...customScrollbar(primary) }}>
        <TableContainer>
          <Table sx={{ minWidth: 1100, tableLayout: "fixed" }}>
            <TableHead>
              <TableRow sx={{ backgroundColor: alpha(primary, isDark ? 0.18 : 0.07) }}>
                {columns.map((column) => (
                  <TableCell key={column.key} align={column.align || "left"} sx={{ fontWeight: 700, whiteSpace: "nowrap", py: 1.25, width: column.width }}>
                    {column.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length ? (
                rows.map((row) => row)
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length}>
                    <Alert severity="info" variant="outlined">
                      {emptyMessage}
                    </Alert>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Card>
  );

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Box>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 46,
              height: 46,
              borderRadius: 1.5,
              display: "grid",
              placeItems: "center",
              color: "primary.main",
              backgroundColor: alpha(primary, 0.12),
            }}
          >
            <GavelOutlinedIcon />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
              Reports & Audit Logs
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 900, fontWeight: 500 }}>
              Analyze cross-system activity, review audit trails, monitor operational risk, and export compliance-ready reporting data from one responsive executive workspace.
            </Typography>
          </Box>
        </Stack>
      </Box>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <Grid container spacing={2}>
        {summaryCards.map((card) => (
          <Grid key={card.key} size={{ xs: 12, sm: 6, xl: 3 }}>
            <Tooltip
              title={
                <Box>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.25 }}>
                    {card.label}
                  </Typography>
                  <Typography variant="body2">{card.description}</Typography>
                </Box>
              }
              arrow
              placement="top"
              componentsProps={tooltipComponentsProps}
            >
              <Card
                sx={{
                  height: "100%",
                  border: `1.5px solid ${alpha(card.color, 0.58)}`,
                  borderRadius: 1,
                  position: "relative",
                  transition: "box-shadow 0.2s ease, transform 0.2s ease",
                  "&:hover": {
                    boxShadow: `0 8px 24px ${alpha(card.color, 0.2)}`,
                    transform: "translateY(-2px)",
                  },
                }}
              >
                <CardContent sx={{ pb: "16px !important", position: "relative" }}>
                  <Box
                    sx={{
                      position: "absolute",
                      top: 14,
                      right: 14,
                      width: 40,
                      height: 40,
                      borderRadius: 1.5,
                      display: "grid",
                      placeItems: "center",
                      color: card.color,
                      backgroundColor: alpha(card.color, 0.12),
                    }}
                  >
                    {card.icon}
                  </Box>
                  <Typography color="text.secondary" variant="body2" sx={{ mb: 0.5, pr: 6 }}>
                    {card.label}
                  </Typography>
                  <Typography variant="h4" sx={{ color: card.color, fontWeight: 600 }}>
                    {data.summary?.[card.key] || 0}
                  </Typography>
                </CardContent>
              </Card>
            </Tooltip>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 8 }}>
          <Card sx={tableCardSx}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
                Filter & Export Controls
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    select
                    label="Action"
                    value={filters.action}
                    onChange={(event) => setFilters((prev) => ({ ...prev, action: event.target.value }))}
                    fullWidth
                    size="small"
                  >
                    <MenuItem value="">All Actions</MenuItem>
                    {(data.action_options || []).map((option) => (
                      <MenuItem key={option} value={option}>{option}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    select
                    label="User"
                    value={filters.user_id}
                    onChange={(event) => setFilters((prev) => ({ ...prev, user_id: event.target.value }))}
                    fullWidth
                    size="small"
                  >
                    <MenuItem value="">All Users</MenuItem>
                    {(data.users || []).map((user) => (
                      <MenuItem key={user.id} value={user.id}>{user.full_name || user.username}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    select
                    label="Entity"
                    value={filters.entity_type}
                    onChange={(event) => setFilters((prev) => ({ ...prev, entity_type: event.target.value }))}
                    fullWidth
                    size="small"
                  >
                    <MenuItem value="">All Entities</MenuItem>
                    {(data.entity_types || []).map((entityType) => (
                      <MenuItem key={entityType} value={entityType}>{entityType}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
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
                <Grid size={{ xs: 12, md: 6 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ height: "100%" }}>
                    <Button variant="contained" onClick={() => loadData(filters)} sx={{ flex: 1 }}>
                      Apply Filters
                    </Button>
                    <Button variant="outlined" onClick={handleExport} disabled={exporting} sx={{ flex: 1 }}>
                      {exporting ? "Exporting..." : "Export JSON"}
                    </Button>
                  </Stack>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={{ ...tableCardSx, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
                Executive Snapshot
              </Typography>
              <Stack spacing={1.5}>
                <Box sx={{ p: 2, borderRadius: 1.5, backgroundColor: alpha("#f59e0b", 0.08), border: `1px solid ${alpha("#f59e0b", 0.22)}` }}>
                  <Typography fontWeight={800}>Pending Overrides</Typography>
                  <Typography variant="h4" fontWeight={800} sx={{ color: "#f59e0b" }}>
                    {data.summary?.pending_overrides || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Approved overrides: {data.summary?.approved_overrides || 0}
                  </Typography>
                </Box>
                <Box sx={{ p: 2, borderRadius: 1.5, backgroundColor: alpha("#ef4444", 0.08), border: `1px solid ${alpha("#ef4444", 0.22)}` }}>
                  <Typography fontWeight={800}>Open Errors</Typography>
                  <Typography variant="h4" fontWeight={800} sx={{ color: "#ef4444" }}>
                    {data.summary?.open_errors || 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Active user sessions: {data.summary?.active_user_sessions || 0}
                  </Typography>
                </Box>
                {latestActivity ? (
                  <Box sx={{ p: 2, borderRadius: 1.5, backgroundColor: alpha(primary, 0.05), border: `1px solid ${alpha(primary, 0.14)}` }}>
                    <Typography fontWeight={800}>Latest Activity Day</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {String(latestActivity.activity_date).slice(0, 10)} • {latestActivity.total_actions} actions
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Config {latestActivity.config_changes} • Exports {latestActivity.exports_logged} • Overrides {latestActivity.overrides_logged}
                    </Typography>
                  </Box>
                ) : (
                  <Alert severity="info" variant="outlined">No recent activity trend available yet.</Alert>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={{ ...tableCardSx, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <HistoryEduOutlinedIcon sx={{ color: "#2563eb" }} />
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    7 Day Activity Trend
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Daily audit activity volume across the last 7 days.
                  </Typography>
                </Box>
              </Stack>
              <MiniAuditBarChart data={data.activity_trend || []} color="#2563eb" />
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 8 }}>
          {renderTableCard(
            "Audit Log Registry",
            "Filtered audit events across configuration, exports, user actions, and workflow updates.",
            [
              { key: "action", label: "Action", width: 150 },
              { key: "user", label: "User", width: 190 },
              { key: "entity", label: "Entity", width: 180 },
              { key: "notes", label: "Change Notes", width: 350 },
              { key: "time", label: "Created At", width: 160 },
              { key: "inspect", label: "Inspect", width: 100, align: "right" },
            ],
            (data.audit_logs || []).map((log) => (
              <TableRow key={`${log.id}-${log.created_at}`} hover>
                <TableCell>
                  <Chip
                    size="small"
                    label={log.action}
                    sx={{
                      color: log.action === "config_change" ? "#f59e0b" : log.action === "export" ? "#16a34a" : primary,
                      borderColor: alpha(log.action === "config_change" ? "#f59e0b" : log.action === "export" ? "#16a34a" : primary, 0.35),
                      backgroundColor: alpha(log.action === "config_change" ? "#f59e0b" : log.action === "export" ? "#16a34a" : primary, 0.1),
                    }}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  <Typography fontWeight={700}>{log.full_name || log.username || "System"}</Typography>
                  <Typography variant="body2" color="text.secondary">{log.role || "n/a"}</Typography>
                </TableCell>
                <TableCell>
                  <Typography>{log.entity_type || "General"}</Typography>
                  <Typography variant="body2" color="text.secondary">{log.entity_id || "No entity id"}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{log.notes || "No notes captured."}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {log.ip_address || "No IP"} • {log.user_agent ? log.user_agent.slice(0, 32) : "No agent"}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{String(log.created_at).slice(0, 16).replace("T", " ")}</Typography>
                </TableCell>
                <TableCell align="right">
                  <Button size="small" variant="outlined" onClick={() => setSelectedLog(log)}>View</Button>
                </TableCell>
              </TableRow>
            )),
            "No audit logs match the selected filters."
          )}
        </Grid>
      </Grid>

      <Dialog
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        fullWidth
        maxWidth="md"
        PaperProps={{
          sx: {
            width: { xs: "95vw", sm: "100%" },
            maxWidth: { xs: "95vw", sm: 960 },
            m: { xs: "auto", sm: 2 },
            border: `1.5px solid ${primary}`,
            boxShadow: `0 0 0 1px ${primary}`,
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle sx={{ color: "primary.main", fontWeight: 800, fontSize: "1.15rem", pr: 6 }}>
          Audit Log Details
          <IconButton
            onClick={() => setSelectedLog(null)}
            size="small"
            sx={{ position: "absolute", top: 12, right: 12, color: "text.secondary" }}
          >
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(primary) }}>
          {selectedLog ? (
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ borderColor: alpha(primary, 0.2) }}>
                  <CardContent>
                    <Typography variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>Before</Typography>
                    <Box
                      component="pre"
                      sx={{
                        m: 0,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        fontFamily: "monospace",
                        fontSize: "0.8rem",
                      }}
                    >
                      {JSON.stringify(selectedLog.old_values || {}, null, 2)}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ borderColor: alpha(primary, 0.2) }}>
                  <CardContent>
                    <Typography variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>After</Typography>
                    <Box
                      component="pre"
                      sx={{
                        m: 0,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        fontFamily: "monospace",
                        fontSize: "0.8rem",
                      }}
                    >
                      {JSON.stringify(selectedLog.new_values || {}, null, 2)}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setSelectedLog(null)} color="inherit">Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default ReportsAudits;
