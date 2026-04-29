import React, { useEffect, useState } from "react";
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
  Typography,
} from "@mui/material";
import SensorsOutlinedIcon from "@mui/icons-material/SensorsOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import PendingActionsOutlinedIcon from "@mui/icons-material/PendingActionsOutlined";
import PlayCircleOutlineOutlinedIcon from "@mui/icons-material/PlayCircleOutlineOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, getTableCardSx } from "../../../utils/uiHelpers";

const summaryCards = [
  { key: "total_stations", label: "Total Stations", description: "All stations visible in the live supervisor scope.", icon: <SensorsOutlinedIcon />, color: "#2563eb" },
  { key: "active_stations", label: "Active Stations", description: "Stations currently running work or reporting active execution state.", icon: <PlayCircleOutlineOutlinedIcon />, color: "#10b981" },
  { key: "pending_overrides", label: "Pending Overrides", description: "Override requests still waiting for supervisor action.", icon: <PendingActionsOutlinedIcon />, color: "#f59e0b" },
  { key: "open_errors", label: "Open Errors", description: "Open line-side errors that may impact production continuity.", icon: <WarningAmberOutlinedIcon />, color: "#ef4444" },
];

function LiveDashboard() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState({ summary: {}, stations: [], overrides: [], lines: [], active_sessions: [] });

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/live-dashboard");
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load live dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <StandardPageHeader
        icon={<SensorsOutlinedIcon />}
        title="Live Dashboard"
        description="Monitor live station progress, active sessions, override queue, and error hotspots across the line in one responsive supervisor view."
        primary={theme.palette.primary.main}
      />

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 8 }}>
          <Card sx={getTableCardSx(theme)}>
            <CardContent>
              <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
                Station Status Grid
              </Typography>
              <Grid container spacing={2}>
                {(data.stations || []).map((station) => (
                  <Grid key={station.station_id} size={{ xs: 12, md: 6 }}>
                    <Card
                      variant="outlined"
                      sx={{
                        height: "100%",
                        borderRadius: 2,
                        borderColor: alpha(theme.palette.primary.main, 0.16),
                        backgroundColor: alpha(theme.palette.primary.main, 0.03),
                      }}
                    >
                      <CardContent>
                        <Stack spacing={1.5}>
                          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between">
                            <Box>
                              <Typography variant="h6" fontWeight={800}>{station.station_name}</Typography>
                              <Typography variant="body2" color="text.secondary">
                                {station.line_name} • {station.station_code}
                              </Typography>
                            </Box>
                            <Stack direction="row" spacing={1} flexWrap="wrap">
                              <Chip
                                size="small"
                                label={station.station_status}
                                sx={{
                                  color: station.station_status === "active" ? "#16a34a" : theme.palette.primary.main,
                                  borderColor: alpha(station.station_status === "active" ? "#16a34a" : theme.palette.primary.main, 0.35),
                                  backgroundColor: alpha(station.station_status === "active" ? "#16a34a" : theme.palette.primary.main, 0.1),
                                }}
                                variant="outlined"
                              />
                              {station.active_wo_id ? <Chip size="small" label={station.wo_number} color="info" /> : <Chip size="small" label="Idle" variant="outlined" />}
                            </Stack>
                          </Stack>

                          <Box>
                            <Typography variant="body2" color="text.secondary">
                              {station.operator_name || "No operator assigned"}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              Failed {station.failed_steps || 0} • Overrides {station.overridden_steps || 0} • Errors {station.open_errors || 0}
                            </Typography>
                          </Box>

                          <LinearProgress variant="determinate" value={Number(station.progress_pct || 0)} />
                          <Typography variant="body2" color="text.secondary">
                            Progress {station.progress_pct || 0}% {station.completed_steps !== null ? `(${station.completed_steps || 0}/${station.total_steps || 0} steps)` : ""}
                          </Typography>

                          {station.pending_overrides ? <Alert severity="warning">Pending overrides: {station.pending_overrides}</Alert> : null}
                        </Stack>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
                {!data.stations?.length ? (
                  <Grid size={{ xs: 12 }}>
                    <Alert severity="info" variant="outlined">No station live status available yet.</Alert>
                  </Grid>
                ) : null}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 4 }}>
          <Stack spacing={2}>
            <Card sx={getTableCardSx(theme)}>
              <CardContent>
                <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>Pending Override Queue</Typography>
                <Stack spacing={1.5}>
                  {(data.overrides || []).map((item) => (
                    <Box key={item.id} sx={{ p: 1.5, borderRadius: 2, border: `1px solid ${alpha(theme.palette.primary.main, 0.14)}` }}>
                      <Typography fontWeight={700}>{item.wo_number}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {item.station_name} • {item.operator_name}
                      </Typography>
                      <Typography variant="body2">
                        Step {item.step_no}: {item.step_name || "Override request"}
                      </Typography>
                    </Box>
                  ))}
                  {!data.overrides?.length ? <Alert severity="success" variant="outlined">No pending overrides.</Alert> : null}
                </Stack>
              </CardContent>
            </Card>

            <Card sx={getTableCardSx(theme)}>
              <CardContent>
                <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>Line Overview</Typography>
                <Stack spacing={1.5}>
                  {(data.lines || []).map((line) => (
                    <Box key={line.id} sx={{ p: 1.5, borderRadius: 2, backgroundColor: alpha(theme.palette.primary.main, 0.04) }}>
                      <Typography fontWeight={700}>{line.line_name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Active Stations {line.active_stations}/{line.total_stations}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Failed Steps {line.failed_steps} • Overrides {line.overridden_steps}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}

export default LiveDashboard;
