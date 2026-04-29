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
  TableRow,
  TableCell,
  Typography,
} from "@mui/material";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import DoneAllOutlinedIcon from "@mui/icons-material/DoneAllOutlined";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, StandardTableCard, getTableCardSx } from "../../../utils/uiHelpers";

function SessionSummary() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState({ summary: {}, sessions: [] });
  const [selectedSessionId, setSelectedSessionId] = useState("");

  const summaryCards = [
    { key: "total_sessions", label: "Total Sessions", description: "All pick sessions visible to the current operator.", icon: <FactCheckOutlinedIcon />, color: "#2563eb" },
    { key: "completed_sessions", label: "Completed Sessions", description: "Sessions already completed and finalized.", icon: <DoneAllOutlinedIcon />, color: "#10b981" },
    { key: "average_steps_completed", label: "Avg Steps Completed", description: "Average completed steps across the available sessions.", icon: <BoltOutlinedIcon />, color: "#8b5cf6" },
    { key: "warning_count", label: "Failures & Overrides", description: "Combined failed and overridden step volume from the visible sessions.", icon: <WarningAmberOutlinedIcon />, color: "#f59e0b" },
  ];

  const summaryData = {
    ...data.summary,
    warning_count: (data.sessions || []).reduce((total, session) => total + Number(session.fail_count || 0) + Number(session.override_count || 0), 0),
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/session-summary");
      const nextData = response.data || {};
      setData(nextData);
      setSelectedSessionId((previous) => previous || nextData.sessions?.[0]?.id || "");
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load session summary");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedSession = useMemo(
    () => (data.sessions || []).find((session) => session.id === selectedSessionId) || data.sessions?.[0] || null,
    [data.sessions, selectedSessionId]
  );

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <StandardPageHeader
        icon={<FactCheckOutlinedIcon />}
        title="Session Summary"
        description="Review completed and active pick sessions, compare pass and fail counts, and inspect per-step verification outcomes after execution."
        primary={theme.palette.primary.main}
      />

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={summaryData} theme={theme} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={getTableCardSx(theme)}>
            <CardContent>
              <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>Session History</Typography>
              <Stack spacing={1.5}>
                {(data.sessions || []).map((session) => (
                  <Box
                    key={session.id}
                    onClick={() => setSelectedSessionId(session.id)}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      cursor: "pointer",
                      border: `1px solid ${selectedSession?.id === session.id ? alpha(theme.palette.primary.main, 0.4) : alpha(theme.palette.divider, 1)}`,
                      backgroundColor: selectedSession?.id === session.id ? alpha(theme.palette.primary.main, 0.08) : "background.paper",
                    }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography fontWeight={800}>{session.wo_number}</Typography>
                        <Chip size="small" label={session.is_complete ? "Completed" : "Active"} color={session.is_complete ? "success" : "info"} />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {session.product_name} • {session.station_name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {String(session.started_at).slice(0, 16).replace("T", " ")}
                      </Typography>
                    </Stack>
                  </Box>
                ))}
                {!data.sessions?.length ? <Alert severity="info" variant="outlined">No session history found yet.</Alert> : null}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 8 }}>
          <Card sx={getTableCardSx(theme)}>
            <CardContent>
              {selectedSession ? (
                <Stack spacing={2.5}>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between">
                    <Box>
                      <Typography variant="h5" fontWeight={800}>{selectedSession.wo_number}</Typography>
                      <Typography color="text.secondary">
                        {selectedSession.product_name} • {selectedSession.sequence_name} • {selectedSession.station_name}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Chip size="small" label={selectedSession.shift || "No shift"} variant="outlined" />
                      <Chip size="small" label={selectedSession.is_complete ? "Completed" : "Active"} color={selectedSession.is_complete ? "success" : "info"} />
                    </Stack>
                  </Stack>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 3 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#10b981", 0.28)}`, backgroundColor: alpha("#10b981", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Passed</Typography>
                        <Typography variant="h4" fontWeight={800}>{selectedSession.pass_count || 0}</Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 12, md: 3 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#ef4444", 0.28)}`, backgroundColor: alpha("#ef4444", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Failed</Typography>
                        <Typography variant="h4" fontWeight={800}>{selectedSession.fail_count || 0}</Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 12, md: 3 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#f59e0b", 0.28)}`, backgroundColor: alpha("#f59e0b", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Overrides</Typography>
                        <Typography variant="h4" fontWeight={800}>{selectedSession.override_count || 0}</Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 12, md: 3 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#8b5cf6", 0.28)}`, backgroundColor: alpha("#8b5cf6", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Avg Pick Time</Typography>
                        <Typography variant="h4" fontWeight={800}>{selectedSession.average_response_time_ms || 0} ms</Typography>
                      </Box>
                    </Grid>
                  </Grid>

                  <LinearProgress variant="determinate" value={selectedSession.total_steps ? (selectedSession.completed_steps / selectedSession.total_steps) * 100 : 0} />
                  <Typography variant="body2" color="text.secondary">
                    Completed {selectedSession.completed_steps}/{selectedSession.total_steps} steps • Failed {selectedSession.failed_steps} • Overridden {selectedSession.overridden_steps}
                  </Typography>

                  <StandardTableCard
                    title="Step Verification Events"
                    subtitle="Per-step outcomes and verification details for the selected session."
                    theme={theme}
                    columns={[
                      { key: "step", label: "Step", width: 130 },
                      { key: "part", label: "Part", width: 240 },
                      { key: "result", label: "Result", width: 150 },
                      { key: "verification", label: "Verification", width: 260 },
                      { key: "response", label: "Response", width: 140 },
                    ]}
                    rows={(selectedSession.events || []).map((event) => (
                      <TableRow key={event.id} hover>
                        <TableCell>
                          <Typography fontWeight={700}>#{event.step_no}</Typography>
                          <Typography variant="body2" color="text.secondary">{event.step_name || "Step"}</Typography>
                        </TableCell>
                        <TableCell>{event.part_name}</TableCell>
                        <TableCell>
                          <Chip size="small" label={event.pick_result} color={event.pick_result === "pass" ? "success" : event.pick_result === "override" ? "warning" : "error"} />
                        </TableCell>
                        <TableCell>
                          <Typography>{event.verification_method}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            RFID {event.rfid_match === null ? "NA" : event.rfid_match ? "match" : "mismatch"}
                          </Typography>
                        </TableCell>
                        <TableCell>{event.response_time_ms || 0} ms</TableCell>
                      </TableRow>
                    ))}
                    emptyMessage="No pick events captured for this session yet."
                    minWidth={980}
                  />
                </Stack>
              ) : (
                <Alert severity="info" variant="outlined">Select a session to inspect its summary.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
}

export default SessionSummary;
