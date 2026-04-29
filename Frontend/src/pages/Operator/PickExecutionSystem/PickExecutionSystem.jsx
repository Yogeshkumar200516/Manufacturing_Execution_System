import React, { useEffect, useMemo, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined";
import SensorsOutlinedIcon from "@mui/icons-material/SensorsOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import TaskAltOutlinedIcon from "@mui/icons-material/TaskAltOutlined";
import PrecisionManufacturingOutlinedIcon from "@mui/icons-material/PrecisionManufacturingOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, getTableCardSx } from "../../../utils/uiHelpers";

function PickExecutionSystem() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({ sessions: [], available_work_orders: [], summary: {} });
  const [startForm, setStartForm] = useState({ wo_id: "", unit_serial_no: "", notes: "" });
  const [eventForms, setEventForms] = useState({});

  const summaryCards = [
    { key: "active_sessions", label: "Active Sessions", description: "Live pick sessions currently in progress for the operator.", icon: <PlayArrowOutlinedIcon />, color: "#2563eb" },
    { key: "override_count", label: "Overrides", description: "Override requests linked to the operator's execution flow.", icon: <WarningAmberOutlinedIcon />, color: "#f59e0b" },
    { key: "assigned_orders", label: "Assigned Orders", description: "Released work orders available to start from the operator queue.", icon: <PrecisionManufacturingOutlinedIcon />, color: "#8b5cf6" },
    { key: "ready_steps", label: "Ready Steps", description: "Total completed plus remaining steps in the currently active session.", icon: <SensorsOutlinedIcon />, color: "#10b981" },
  ];

  const summaryData = {
    ...data.summary,
    assigned_orders: (data.available_work_orders || []).length,
    ready_steps: (data.sessions || []).find((session) => !session.is_complete)?.total_steps || 0,
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/pick-execution");
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load pick execution data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeSession = useMemo(
    () => (data.sessions || []).find((session) => !session.is_complete) || null,
    [data.sessions]
  );

  const currentStep = activeSession?.current_step || null;

  const startSession = async () => {
    try {
      const response = await apiFetch("/api/pick-execution/sessions", {
        method: "POST",
        body: JSON.stringify(startForm),
      });
      setMessage(response.message || "Pick session started");
      setStartForm({ wo_id: "", unit_serial_no: "", notes: "" });
      loadData();
    } catch (startError) {
      setError(startError.message || "Failed to start pick session");
    }
  };

  const updateEventForm = (stepId, field, value) => {
    setEventForms((prev) => ({
      ...prev,
      [stepId]: {
        actual_weight_g: "",
        rfid_scanned: "",
        barcode_scanned: "",
        ir_triggered: false,
        camera_result: "",
        camera_confidence: "",
        camera_snapshot_url: "",
        verification_method: "combined",
        pick_result: "pass",
        override_reason: "",
        override_notes: "",
        ...prev[stepId],
        [field]: value,
      },
    }));
  };

  const submitEvent = async (step) => {
    if (!activeSession) return;

    try {
      const form = eventForms[step.id] || {
        verification_method: "combined",
        pick_result: "pass",
      };

      const response = await apiFetch(`/api/pick-execution/sessions/${activeSession.id}/events`, {
        method: "POST",
        body: JSON.stringify({
          step_id: step.id,
          ...form,
        }),
      });
      setMessage(response.message || "Pick event recorded");
      loadData();
    } catch (submitError) {
      setError(submitError.message || "Failed to record pick event");
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <StandardPageHeader
        icon={<PlayArrowOutlinedIcon />}
        title="Pick Execution"
        description="Run active production sessions step by step, follow slot and part instructions, and record weight, RFID, barcode, and sensor verification outcomes for each pick."
        primary={theme.palette.primary.main}
      />

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={summaryData} theme={theme} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={getTableCardSx(theme)}>
            <CardContent>
              <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>Start Assigned Work Order</Typography>
              <Stack spacing={2}>
                <TextField select label="Assigned Work Order" value={startForm.wo_id} onChange={(event) => setStartForm((prev) => ({ ...prev, wo_id: event.target.value }))} fullWidth size="small">
                  {(data.available_work_orders || []).map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.wo_number} - {item.product_name} ({item.status})
                    </MenuItem>
                  ))}
                </TextField>
                <TextField label="Unit Serial Number" value={startForm.unit_serial_no} onChange={(event) => setStartForm((prev) => ({ ...prev, unit_serial_no: event.target.value }))} fullWidth size="small" />
                <TextField label="Notes" value={startForm.notes} onChange={(event) => setStartForm((prev) => ({ ...prev, notes: event.target.value }))} fullWidth multiline minRows={3} size="small" />
                <Button variant="contained" startIcon={<PlayArrowOutlinedIcon />} onClick={startSession}>
                  Start Pick Session
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 8 }}>
          {activeSession ? (
            <Card sx={getTableCardSx(theme)}>
              <CardContent>
                <Stack spacing={2.5}>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between">
                    <Box>
                      <Typography variant="h5" fontWeight={800}>{activeSession.wo_number}</Typography>
                      <Typography color="text.secondary">
                        {activeSession.product_name} • {activeSession.sequence_name} • {activeSession.station_name}
                      </Typography>
                    </Box>
                    <Chip label={`${activeSession.completed_steps}/${activeSession.total_steps} steps`} color="info" />
                  </Stack>

                  <LinearProgress variant="determinate" value={activeSession.total_steps ? (activeSession.completed_steps / activeSession.total_steps) * 100 : 0} />

                  {currentStep ? (
                    <Box
                      sx={{
                        p: { xs: 2, md: 3 },
                        borderRadius: 2,
                        border: `1px solid ${alpha(theme.palette.primary.main, 0.18)}`,
                        backgroundColor: alpha(theme.palette.primary.main, 0.05),
                      }}
                    >
                      <Stack spacing={2}>
                        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between">
                          <Box>
                            <Typography variant="h6" fontWeight={800}>Step {currentStep.step_no}: {currentStep.step_name || currentStep.part_name}</Typography>
                            <Typography color="text.secondary">{currentStep.instruction_text}</Typography>
                          </Box>
                          <Stack direction="row" spacing={1} flexWrap="wrap">
                            <Chip label={currentStep.slot_code || "No slot"} />
                            <Chip label={`${currentStep.led_color} / ${currentStep.led_blink_pattern}`} variant="outlined" />
                            {currentStep.is_critical ? <Chip label="Critical" color="warning" /> : null}
                          </Stack>
                        </Stack>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#2563eb", 0.28)}`, backgroundColor: alpha("#2563eb", 0.08) }}>
                              <Typography variant="body2" color="text.secondary">Part</Typography>
                              <Typography fontWeight={700}>{currentStep.part_name}</Typography>
                              <Typography variant="body2" color="text.secondary">{currentStep.part_number}</Typography>
                            </Box>
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#10b981", 0.28)}`, backgroundColor: alpha("#10b981", 0.08) }}>
                              <Typography variant="body2" color="text.secondary">Expected Quantity</Typography>
                              <Typography fontWeight={700}>{currentStep.expected_quantity}</Typography>
                            </Box>
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#8b5cf6", 0.28)}`, backgroundColor: alpha("#8b5cf6", 0.08) }}>
                              <Typography variant="body2" color="text.secondary">Voice / Display</Typography>
                              <Typography fontWeight={700}>{currentStep.display_text || currentStep.voice_prompt || "Standard instruction"}</Typography>
                            </Box>
                          </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField label="Actual Weight (g)" type="number" value={eventForms[currentStep.id]?.actual_weight_g || ""} onChange={(event) => updateEventForm(currentStep.id, "actual_weight_g", event.target.value)} fullWidth size="small" />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField label="RFID Scanned" value={eventForms[currentStep.id]?.rfid_scanned || ""} onChange={(event) => updateEventForm(currentStep.id, "rfid_scanned", event.target.value)} fullWidth size="small" />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField label="Barcode Scanned" value={eventForms[currentStep.id]?.barcode_scanned || ""} onChange={(event) => updateEventForm(currentStep.id, "barcode_scanned", event.target.value)} fullWidth size="small" />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField select label="Verification Method" value={eventForms[currentStep.id]?.verification_method || "combined"} onChange={(event) => updateEventForm(currentStep.id, "verification_method", event.target.value)} fullWidth size="small">
                              {(data.verification_methods || []).map((method) => (
                                <MenuItem key={method} value={method}>{method}</MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField select label="Pick Result" value={eventForms[currentStep.id]?.pick_result || "pass"} onChange={(event) => updateEventForm(currentStep.id, "pick_result", event.target.value)} fullWidth size="small">
                              {(data.pick_results || []).map((result) => (
                                <MenuItem key={result} value={result}>{result}</MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField label="Camera Result" value={eventForms[currentStep.id]?.camera_result || ""} onChange={(event) => updateEventForm(currentStep.id, "camera_result", event.target.value)} fullWidth size="small" />
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField label="Camera Confidence" type="number" value={eventForms[currentStep.id]?.camera_confidence || ""} onChange={(event) => updateEventForm(currentStep.id, "camera_confidence", event.target.value)} fullWidth size="small" />
                          </Grid>
                        </Grid>

                        {(eventForms[currentStep.id]?.pick_result || "pass") === "override" ? (
                          <Grid container spacing={2}>
                            <Grid size={{ xs: 12, md: 4 }}>
                              <TextField label="Override Reason" value={eventForms[currentStep.id]?.override_reason || ""} onChange={(event) => updateEventForm(currentStep.id, "override_reason", event.target.value)} fullWidth size="small" />
                            </Grid>
                            <Grid size={{ xs: 12, md: 8 }}>
                              <TextField label="Override Notes" value={eventForms[currentStep.id]?.override_notes || ""} onChange={(event) => updateEventForm(currentStep.id, "override_notes", event.target.value)} fullWidth size="small" />
                            </Grid>
                          </Grid>
                        ) : null}

                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                          <Button variant="contained" startIcon={<TaskAltOutlinedIcon />} onClick={() => submitEvent(currentStep)}>
                            Confirm Step
                          </Button>
                          <Button variant="outlined" color="warning" href="/operator/override-request">
                            Request Override
                          </Button>
                        </Stack>
                      </Stack>
                    </Box>
                  ) : (
                    <Alert severity="success">This session has no remaining steps.</Alert>
                  )}
                </Stack>
              </CardContent>
            </Card>
          ) : (
            <Card sx={getTableCardSx(theme)}>
              <CardContent>
                <Stack spacing={2} alignItems="flex-start">
                  <Typography variant="h6" fontWeight={800}>No Active Session</Typography>
                  <Typography color="text.secondary">
                    Start a released work order assigned to you to begin the guided pick flow.
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    <Chip icon={<SensorsOutlinedIcon />} label={`${data.summary?.active_sessions || 0} active`} />
                    <Chip icon={<WarningAmberOutlinedIcon />} label={`${data.summary?.override_count || 0} overrides`} />
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>
    </Stack>
  );
}

export default PickExecutionSystem;
