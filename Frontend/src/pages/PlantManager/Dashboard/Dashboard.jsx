import React, { useEffect, useMemo, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import SpaceDashboardOutlinedIcon from "@mui/icons-material/SpaceDashboardOutlined";
import FactoryOutlinedIcon from "@mui/icons-material/FactoryOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import RouteOutlinedIcon from "@mui/icons-material/RouteOutlined";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import TimelineOutlinedIcon from "@mui/icons-material/TimelineOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import DonutLargeOutlinedIcon from "@mui/icons-material/DonutLargeOutlined";
import { apiFetch } from "../../../utils/api";

const summaryCards = [
  {
    key: "active_work_orders",
    label: "Active Work Orders",
    description: "Work orders currently released, paused, or in progress across the plant.",
    icon: <FactoryOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "completed_work_orders",
    label: "Completed Work Orders",
    description: "Total work orders already completed and closed in the current data window.",
    icon: <AssessmentOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "active_sessions",
    label: "Active Sessions",
    description: "Live picking sessions that are still underway across all stations.",
    icon: <RouteOutlinedIcon />,
    color: "#8b5cf6",
  },
  {
    key: "open_errors",
    label: "Open Errors",
    description: "Open, acknowledged, or escalated errors that still need attention.",
    icon: <WarningAmberOutlinedIcon />,
    color: "#f59e0b",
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

const formatDateLabel = (value) => String(value || "").slice(5, 10);

function MiniLineChart({ data, color, secondaryColor }) {
  const width = 520;
  const height = 220;
  const padding = 24;
  const chartData = data.length ? data : [{ metric_date: "N/A", completed_steps: 0, failed_steps: 0 }];
  const maxValue = Math.max(
    1,
    ...chartData.flatMap((item) => [Number(item.completed_steps || 0), Number(item.failed_steps || 0)])
  );

  const buildPoints = (key) =>
    chartData
      .map((item, index) => {
        const x =
          chartData.length === 1
            ? width / 2
            : padding + (index * (width - padding * 2)) / (chartData.length - 1);
        const y = height - padding - ((Number(item[key] || 0) / maxValue) * (height - padding * 2));
        return `${x},${y}`;
      })
      .join(" ");

  return (
    <Box sx={{ width: "100%", overflowX: "auto", ...customScrollbar(color) }}>
      <Box sx={{ minWidth: 420 }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="220" role="img" aria-label="7 day trend line chart">
          {[0, 1, 2, 3].map((tick) => {
            const y = padding + (tick * (height - padding * 2)) / 3;
            return (
              <line
                key={tick}
                x1={padding}
                x2={width - padding}
                y1={y}
                y2={y}
                stroke={alpha("#94a3b8", 0.25)}
                strokeDasharray="4 4"
              />
            );
          })}
          <polyline fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" points={buildPoints("completed_steps")} />
          <polyline
            fill="none"
            stroke={secondaryColor}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={buildPoints("failed_steps")}
          />
          {chartData.map((item, index) => {
            const x =
              chartData.length === 1
                ? width / 2
                : padding + (index * (width - padding * 2)) / (chartData.length - 1);
            const completedY =
              height - padding - ((Number(item.completed_steps || 0) / maxValue) * (height - padding * 2));
            const failedY =
              height - padding - ((Number(item.failed_steps || 0) / maxValue) * (height - padding * 2));

            return (
              <g key={`${item.metric_date}-${index}`}>
                <circle cx={x} cy={completedY} r="4.5" fill={color} />
                <circle cx={x} cy={failedY} r="4.5" fill={secondaryColor} />
                <text x={x} y={height - 6} textAnchor="middle" fontSize="12" fill="#64748b">
                  {formatDateLabel(item.metric_date)}
                </text>
              </g>
            );
          })}
        </svg>
      </Box>
    </Box>
  );
}

function MiniBarChart({ data, color }) {
  const width = 520;
  const height = 240;
  const padding = 28;
  const chartData = data.length ? data : [{ line_name: "No Data", active_sessions: 0 }];
  const maxValue = Math.max(1, ...chartData.map((item) => Number(item.active_sessions || 0)));
  const barWidth = Math.max(28, (width - padding * 2) / Math.max(chartData.length * 1.8, 1));

  return (
    <Box sx={{ width: "100%", overflowX: "auto", ...customScrollbar(color) }}>
      <Box sx={{ minWidth: 420 }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="240" role="img" aria-label="Line active sessions bar chart">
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
            const barHeight = (Number(item.active_sessions || 0) / maxValue) * (height - padding * 2);
            const y = height - padding - barHeight;
            return (
              <g key={item.id || index}>
                <rect
                  x={x}
                  y={y}
                  rx="10"
                  ry="10"
                  width={barWidth}
                  height={barHeight}
                  fill={alpha(color, 0.88)}
                />
                <text x={x + barWidth / 2} y={y - 8} textAnchor="middle" fontSize="12" fill={color}>
                  {item.active_sessions || 0}
                </text>
                <text x={x + barWidth / 2} y={height - 8} textAnchor="middle" fontSize="11" fill="#64748b">
                  {(item.line_name || "Line").slice(0, 7)}
                </text>
              </g>
            );
          })}
        </svg>
      </Box>
    </Box>
  );
}

function DonutChart({ value, label, color }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const safeValue = Math.min(100, Math.max(0, Number(value || 0)));
  const offset = circumference - (safeValue / 100) * circumference;

  return (
    <Stack alignItems="center" spacing={1}>
      <Box sx={{ position: "relative", width: 150, height: 150 }}>
        <svg width="150" height="150" viewBox="0 0 150 150">
          <circle cx="75" cy="75" r={radius} fill="none" stroke={alpha(color, 0.12)} strokeWidth="14" />
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 75 75)"
          />
        </svg>
        <Stack
          spacing={0}
          alignItems="center"
          justifyContent="center"
          sx={{ position: "absolute", inset: 0 }}
        >
          <Typography variant="h4" fontWeight={800} sx={{ color }}>
            {safeValue}%
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
        </Stack>
      </Box>
    </Stack>
  );
}

function Dashboard() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const primary = theme.palette.primary.main;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    summary: {},
    line_kpis: [],
    station_health: [],
    recent_shift_reports: [],
    recent_kpi_snapshots: [],
    trend: [],
  });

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

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/manager-dashboard");
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load manager dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stationStatusBreakdown = useMemo(() => {
    const totalStations = data.station_health?.length || 0;
    const activeStations = data.station_health?.filter((item) => item.status === "active").length || 0;
    const attentionStations = data.station_health?.filter((item) => Number(item.open_errors || 0) > 0).length || 0;
    return { totalStations, activeStations, attentionStations };
  }, [data.station_health]);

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
          <Table sx={{ minWidth: 980, tableLayout: "fixed" }}>
            <TableHead>
              <TableRow sx={{ backgroundColor: alpha(primary, isDark ? 0.18 : 0.07) }}>
                {columns.map((column) => (
                  <TableCell key={column.key} sx={{ fontWeight: 700, whiteSpace: "nowrap", py: 1.25, width: column.width }}>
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
            <SpaceDashboardOutlinedIcon />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
              Dashboard
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 900, fontWeight: 500 }}>
              Track plant-wide work orders, live station performance, quality trends, and executive production health through a colorful responsive monitoring view.
            </Typography>
          </Box>
        </Stack>
      </Box>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}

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
        <Grid size={{ xs: 12, xl: 7 }}>
          <Card sx={{ ...tableCardSx, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <TimelineOutlinedIcon sx={{ color: "#2563eb" }} />
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    7 Day Step Trend
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Completed versus failed steps across recent active sessions.
                  </Typography>
                </Box>
              </Stack>
              <MiniLineChart data={data.trend || []} color="#2563eb" secondaryColor="#ef4444" />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 1.5 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box sx={{ width: 12, height: 12, borderRadius: 99, backgroundColor: "#2563eb" }} />
                  <Typography variant="body2" color="text.secondary">Completed Steps</Typography>
                </Stack>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box sx={{ width: 12, height: 12, borderRadius: 99, backgroundColor: "#ef4444" }} />
                  <Typography variant="body2" color="text.secondary">Failed Steps</Typography>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 5 }}>
          <Card sx={{ ...tableCardSx, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <InsightsOutlinedIcon sx={{ color: "#10b981" }} />
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    Line Session Load
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Active session distribution across production lines.
                  </Typography>
                </Box>
              </Stack>
              <MiniBarChart data={data.line_kpis || []} color="#10b981" />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6, xl: 3 }}>
          <Card sx={{ ...tableCardSx, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <DonutLargeOutlinedIcon sx={{ color: "#f59e0b" }} />
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    Quality Snapshot
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Average quality rate across recent shift reports.
                  </Typography>
                </Box>
              </Stack>
              <DonutChart value={data.summary?.avg_quality_rate || 0} label="Quality" color="#f59e0b" />
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6, xl: 3 }}>
          <Card sx={{ ...tableCardSx, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <HubOutlinedIcon sx={{ color: "#8b5cf6" }} />
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    OEE Snapshot
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Average equipment effectiveness score for recent execution.
                  </Typography>
                </Box>
              </Stack>
              <DonutChart value={data.summary?.avg_oee_score || 0} label="OEE" color="#8b5cf6" />
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 6 }}>
          <Card sx={{ ...tableCardSx, height: "100%" }}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
                Station Health Pulse
              </Typography>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Box sx={{ p: 2, borderRadius: 1.5, backgroundColor: alpha("#2563eb", 0.1), border: `1px solid ${alpha("#2563eb", 0.25)}` }}>
                    <Typography variant="body2" color="text.secondary">Total Stations</Typography>
                    <Typography variant="h4" fontWeight={800} sx={{ color: "#2563eb" }}>
                      {stationStatusBreakdown.totalStations}
                    </Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Box sx={{ p: 2, borderRadius: 1.5, backgroundColor: alpha("#10b981", 0.1), border: `1px solid ${alpha("#10b981", 0.25)}` }}>
                    <Typography variant="body2" color="text.secondary">Active Stations</Typography>
                    <Typography variant="h4" fontWeight={800} sx={{ color: "#10b981" }}>
                      {stationStatusBreakdown.activeStations}
                    </Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Box sx={{ p: 2, borderRadius: 1.5, backgroundColor: alpha("#ef4444", 0.1), border: `1px solid ${alpha("#ef4444", 0.25)}` }}>
                    <Typography variant="body2" color="text.secondary">Need Attention</Typography>
                    <Typography variant="h4" fontWeight={800} sx={{ color: "#ef4444" }}>
                      {stationStatusBreakdown.attentionStations}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
              <Stack spacing={1.5}>
                {(data.station_health || []).slice(0, 5).map((station) => (
                  <Box
                    key={station.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      border: `1px solid ${alpha(primary, 0.12)}`,
                      backgroundColor: alpha(primary, 0.03),
                    }}
                  >
                    <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1}>
                      <Box>
                        <Typography fontWeight={700}>{station.station_name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {station.line_name} • {station.code}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={1}>
                        <Chip
                          size="small"
                          label={station.status}
                          sx={{
                            color: station.status === "active" ? "#16a34a" : primary,
                            borderColor: alpha(station.status === "active" ? "#16a34a" : primary, 0.35),
                            backgroundColor: alpha(station.status === "active" ? "#16a34a" : primary, 0.1),
                          }}
                          variant="outlined"
                        />
                        {Number(station.open_errors || 0) > 0 ? (
                          <Chip
                            size="small"
                            label={`${station.open_errors} errors`}
                            sx={{
                              color: "#ef4444",
                              borderColor: alpha("#ef4444", 0.35),
                              backgroundColor: alpha("#ef4444", 0.1),
                            }}
                            variant="outlined"
                          />
                        ) : null}
                      </Stack>
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      WO {station.wo_number || "None"} • Operator {station.operator_name || "None"} • Progress {station.progress_pct || 0}%
                    </Typography>
                  </Box>
                ))}
                {!data.station_health?.length ? <Alert severity="info" variant="outlined">No station health data available yet.</Alert> : null}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {renderTableCard(
        "Recent Shift Reports",
        "Most recent station-level shift reports for plant-level review.",
        [
          { key: "station", label: "Station", width: 220 },
          { key: "shift", label: "Shift", width: 170 },
          { key: "orders", label: "Work Orders", width: 180 },
          { key: "quality", label: "Quality / OEE", width: 210 },
          { key: "picks", label: "Pick Summary", width: 220 },
        ],
        (data.recent_shift_reports || []).map((report) => (
          <TableRow key={report.id} hover>
            <TableCell>
              <Typography fontWeight={700}>{report.station_name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {String(report.report_date).slice(0, 10)}
              </Typography>
            </TableCell>
            <TableCell>
              <Chip size="small" label={report.shift} variant="outlined" />
            </TableCell>
            <TableCell>
              <Typography variant="body2">Total {report.total_work_orders || 0}</Typography>
              <Typography variant="body2" color="text.secondary">
                Completed {report.completed_work_orders || 0}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">Quality {report.quality_rate || 0}%</Typography>
              <Typography variant="body2" color="text.secondary">
                OEE {report.oee_score || 0}%
              </Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">Picks {report.total_picks || 0}</Typography>
              <Typography variant="body2" color="text.secondary">
                Failed {report.failed_picks || 0} • Overrides {report.overridden_picks || 0}
              </Typography>
            </TableCell>
          </TableRow>
        )),
        "No shift reports available yet."
      )}

      {renderTableCard(
        "Recent KPI Snapshots",
        "Recently generated KPI snapshots across plant, line, and station scopes.",
        [
          { key: "scope", label: "Scope", width: 250 },
          { key: "type", label: "Snapshot Type", width: 160 },
          { key: "period", label: "Period", width: 330 },
          { key: "metrics", label: "Metrics Payload", width: 240 },
        ],
        (data.recent_kpi_snapshots || []).map((snapshot) => (
          <TableRow key={snapshot.id} hover>
            <TableCell>
              <Typography fontWeight={700}>
                {snapshot.plant_name || snapshot.line_name || snapshot.station_name || "Scope not tagged"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {snapshot.station_name ? "Station" : snapshot.line_name ? "Line" : snapshot.plant_name ? "Plant" : "General"}
              </Typography>
            </TableCell>
            <TableCell>
              <Chip size="small" label={snapshot.snapshot_type} variant="outlined" />
            </TableCell>
            <TableCell>
              <Typography variant="body2">
                {String(snapshot.period_start).slice(0, 16).replace("T", " ")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                to {String(snapshot.period_end).slice(0, 16).replace("T", " ")}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2" color="text.secondary">
                {snapshot.metrics ? `${Object.keys(snapshot.metrics).length} metric keys` : "No metrics payload"}
              </Typography>
            </TableCell>
          </TableRow>
        )),
        "No KPI snapshots available yet."
      )}
    </Stack>
  );
}

export default Dashboard;
