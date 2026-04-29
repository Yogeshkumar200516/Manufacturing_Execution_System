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
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import PlayCircleOutlineOutlinedIcon from "@mui/icons-material/PlayCircleOutlineOutlined";
import MoveUpOutlinedIcon from "@mui/icons-material/MoveUpOutlined";
import MoveDownOutlinedIcon from "@mui/icons-material/MoveDownOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import RouteOutlinedIcon from "@mui/icons-material/RouteOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import SensorsOutlinedIcon from "@mui/icons-material/SensorsOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, StandardDialogTitle, getDialogPaperProps, customScrollbar, getTableCardSx } from "../../../utils/uiHelpers";

const initialStep = {
  step_name: "",
  instruction_text: "",
  instruction_image: "",
  instruction_video: "",
  part_id: "",
  variant_id: "",
  bom_line_id: "",
  slot_id: "",
  expected_quantity: 1,
  expected_weight_g: "",
  weight_tolerance_pct: 5,
  expected_rfid: "",
  led_color: "green",
  led_blink_pattern: "solid",
  display_text: "",
  voice_prompt: "",
  timeout_seconds: 60,
  is_critical: false,
  allow_override: true,
  notes: "",
};

const initialForm = {
  bom_id: "",
  station_id: "",
  sequence_name: "",
  version: "1.0",
  estimated_cycle_time_sec: "",
  is_active: true,
  steps: [{ ...initialStep }],
};

const summaryCards = [
  { key: "total_sequences", label: "Total Sequences", description: "All assembly sequences currently configured for execution.", icon: <AccountTreeOutlinedIcon />, color: "#2563eb" },
  { key: "active_sequences", label: "Active Sequences", description: "Sequences currently active and available for use in production.", icon: <RouteOutlinedIcon />, color: "#10b981" },
  { key: "approved_boms", label: "Approved BOMs", description: "Approved BOMs available to drive sequence design.", icon: <VerifiedUserOutlinedIcon />, color: "#8b5cf6" },
  { key: "mapped_slots", label: "Mapped Slots", description: "Configured slots already tied into pick-step routing.", icon: <SensorsOutlinedIcon />, color: "#f59e0b" },
];

const stateColorMap = {
  approved: "success",
  pending_approval: "warning",
  rejected: "error",
  draft: "default",
};

const getStateLabel = (value) =>
  value === "pending_approval" ? "Pending Approval" : value?.replaceAll("_", " ")?.replace(/\b\w/g, (char) => char.toUpperCase()) || "Draft";

function AssemblySequence() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({
    summary: {},
    boms: [],
    stations: [],
    slots: [],
    parts: [],
    sequences: [],
    led_colors: [],
    blink_patterns: [],
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSequence, setEditingSequence] = useState(null);
  const [form, setForm] = useState(initialForm);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/assembly-sequence");
      setData(response.data || initialForm);
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load assembly sequence data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedBom = useMemo(() => data.boms?.find((bom) => bom.id === form.bom_id) || null, [data.boms, form.bom_id]);

  const openCreateDialog = () => {
    setEditingSequence(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  const openEditDialog = (sequence) => {
    setEditingSequence(sequence);
    setForm({
      bom_id: sequence.bom_id || "",
      station_id: sequence.station_id || "",
      sequence_name: sequence.sequence_name || "",
      version: sequence.version || "1.0",
      estimated_cycle_time_sec: sequence.estimated_cycle_time_sec || "",
      is_active: sequence.is_active ?? true,
      steps:
        sequence.steps?.map((step) => ({
          step_name: step.step_name || "",
          instruction_text: step.instruction_text || "",
          instruction_image: step.instruction_image || "",
          instruction_video: step.instruction_video || "",
          part_id: step.part_id || "",
          variant_id: step.variant_id || "",
          bom_line_id: step.bom_line_id || "",
          slot_id: step.slot_id || "",
          expected_quantity: step.expected_quantity || 1,
          expected_weight_g: step.expected_weight_g || "",
          weight_tolerance_pct: step.weight_tolerance_pct || 5,
          expected_rfid: step.expected_rfid || "",
          led_color: step.led_color || "green",
          led_blink_pattern: step.led_blink_pattern || "solid",
          display_text: step.display_text || "",
          voice_prompt: step.voice_prompt || "",
          timeout_seconds: step.timeout_seconds || 60,
          is_critical: step.is_critical ?? false,
          allow_override: step.allow_override ?? true,
          notes: step.notes || "",
        })) || [{ ...initialStep }],
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingSequence(null);
    setForm(initialForm);
  };

  const updateForm = (field, value) => setForm((previous) => ({ ...previous, [field]: value }));

  const updateStep = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      steps: previous.steps.map((step, stepIndex) => (stepIndex === index ? { ...step, [field]: value } : step)),
    }));
  };

  const addStep = () => setForm((previous) => ({ ...previous, steps: [...previous.steps, { ...initialStep }] }));

  const removeStep = (index) => {
    setForm((previous) => ({
      ...previous,
      steps: previous.steps.filter((_, stepIndex) => stepIndex !== index),
    }));
  };

  const moveStep = (index, direction) => {
    setForm((previous) => {
      const nextSteps = [...previous.steps];
      const targetIndex = index + direction;

      if (targetIndex < 0 || targetIndex >= nextSteps.length) return previous;

      [nextSteps[index], nextSteps[targetIndex]] = [nextSteps[targetIndex], nextSteps[index]];
      return { ...previous, steps: nextSteps };
    });
  };

  const saveSequence = async () => {
    try {
      setSaving(true);

      const payload = {
        ...form,
        estimated_cycle_time_sec: form.estimated_cycle_time_sec || null,
        steps: form.steps.map((step) => ({
          ...step,
          expected_quantity: Number(step.expected_quantity || 1),
          expected_weight_g: step.expected_weight_g || null,
          weight_tolerance_pct: Number(step.weight_tolerance_pct || 5),
          timeout_seconds: Number(step.timeout_seconds || 60),
        })),
      };

      const path = editingSequence ? `/api/assembly-sequence/${editingSequence.id}` : "/api/assembly-sequence";
      const method = editingSequence ? "PUT" : "POST";

      const response = await apiFetch(path, {
        method,
        body: JSON.stringify(payload),
      });

      setMessage(response.message || "Assembly sequence saved successfully");
      closeDialog();
      loadData();
    } catch (saveError) {
      setError(saveError.message || "Failed to save assembly sequence");
    } finally {
      setSaving(false);
    }
  };

  const runTest = async (sequence) => {
    try {
      const response = await apiFetch(`/api/assembly-sequence/${sequence.id}/test-run`, {
        method: "POST",
      });
      const result = response.data;
      setMessage(`Validation ${result.overall_status === "pass" ? "passed" : "completed with warnings"}: ${result.warnings || 0} warnings across ${result.total_checks} checks.`);
      loadData();
    } catch (testError) {
      setError(testError.message || "Failed to run sequence validation");
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Stack direction={{ xs: "column", lg: "row" }} spacing={2} justifyContent="space-between" alignItems={{ lg: "center" }}>
        <StandardPageHeader
          icon={<AccountTreeOutlinedIcon />}
          title="Assembly Sequence Builder"
          description="Design the exact pick order for each BOM, assign slots, configure LED and verification rules, and validate that every step is ready for production execution."
          primary={theme.palette.primary.main}
        />
        <Button variant="contained" size="large" startIcon={<AddOutlinedIcon />} onClick={openCreateDialog}>
          New Sequence
        </Button>
      </Stack>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <Grid container spacing={2}>
        {(data.sequences || []).map((sequence) => (
          <Grid key={sequence.id} size={{ xs: 12, xl: 6 }}>
            <Card sx={{ ...getTableCardSx(theme), height: "100%" }}>
              <CardContent>
                <Stack spacing={2}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: "flex-start" }}>
                    <Box>
                      <Typography variant="h6" fontWeight={800}>
                        {sequence.sequence_name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {sequence.bom?.bom_code} • {sequence.station?.name} • Version {sequence.version}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Chip size="small" label={getStateLabel(sequence.bom?.workflow_state)} color={stateColorMap[sequence.bom?.workflow_state] || "default"} />
                      <Chip size="small" label={sequence.is_active ? "Active" : "Inactive"} color={sequence.is_active ? "success" : "default"} />
                    </Stack>
                  </Stack>

                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Card variant="outlined">
                        <CardContent>
                          <Typography variant="body2" color="text.secondary">
                            Product
                          </Typography>
                          <Typography fontWeight={700}>{sequence.bom?.product_name}</Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Card variant="outlined">
                        <CardContent>
                          <Typography variant="body2" color="text.secondary">
                            Total Steps
                          </Typography>
                          <Typography fontWeight={700}>{sequence.total_steps}</Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Card variant="outlined">
                        <CardContent>
                          <Typography variant="body2" color="text.secondary">
                            Cycle Time
                          </Typography>
                          <Typography fontWeight={700}>{sequence.estimated_cycle_time_sec || "NA"} sec</Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  </Grid>

                  <Stack spacing={1}>
                    {sequence.steps?.slice(0, 4).map((step) => (
                      <Box
                        key={step.id || `${sequence.id}-${step.step_no}`}
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          border: `1px solid ${alpha(theme.palette.divider, 0.9)}`,
                          backgroundColor: alpha(theme.palette.primary.main, 0.04),
                        }}
                      >
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between">
                          <Box>
                            <Typography fontWeight={700}>
                              Step {step.step_no}: {step.step_name || step.part_name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {step.instruction_text}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={0.75} flexWrap="wrap">
                            <Chip size="small" label={step.slot_code || "No Slot"} />
                            <Chip size="small" label={`${step.led_color} / ${step.led_blink_pattern}`} variant="outlined" />
                          </Stack>
                        </Stack>
                      </Box>
                    ))}
                    {sequence.steps?.length > 4 ? (
                      <Typography variant="body2" color="text.secondary">
                        +{sequence.steps.length - 4} more steps configured
                      </Typography>
                    ) : null}
                  </Stack>

                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => openEditDialog(sequence)}>
                      Edit
                    </Button>
                    <Button variant="contained" startIcon={<PlayCircleOutlineOutlinedIcon />} onClick={() => runTest(sequence)}>
                      Test Run
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
        {!data.sequences?.length ? (
          <Grid size={{ xs: 12 }}>
            <Alert severity="info" variant="outlined">
              No assembly sequences created yet. Start from an approved or in-progress BOM and map each step to a slot.
            </Alert>
          </Grid>
        ) : null}
      </Grid>

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="lg" PaperProps={getDialogPaperProps(theme, 1100)}>
        <StandardDialogTitle title={editingSequence ? "Update Assembly Sequence" : "Create Assembly Sequence"} onClose={closeDialog} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Sequence Name"
                  value={form.sequence_name}
                  onChange={(event) => updateForm("sequence_name", event.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  label="BOM"
                  select
                  value={form.bom_id}
                  onChange={(event) => updateForm("bom_id", event.target.value)}
                  fullWidth
                >
                  {(data.boms || []).map((bom) => (
                    <MenuItem key={bom.id} value={bom.id}>
                      {bom.bom_code} - {bom.product_name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  label="Station"
                  select
                  value={form.station_id}
                  onChange={(event) => updateForm("station_id", event.target.value)}
                  fullWidth
                >
                  {(data.stations || []).map((station) => (
                    <MenuItem key={station.id} value={station.id}>
                      {station.line_name} - {station.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField label="Version" value={form.version} onChange={(event) => updateForm("version", event.target.value)} fullWidth />
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Estimated Cycle Time (sec)"
                  type="number"
                  value={form.estimated_cycle_time_sec}
                  onChange={(event) => updateForm("estimated_cycle_time_sec", event.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 8 }}>
                <FormControlLabel
                  control={<Switch checked={form.is_active} onChange={(event) => updateForm("is_active", event.target.checked)} />}
                  label="Keep this sequence active"
                />
              </Grid>
            </Grid>

            <Divider />

            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ md: "center" }}>
              <Typography variant="h6" fontWeight={700}>
                Sequence Steps
              </Typography>
              <Button variant="outlined" startIcon={<AddOutlinedIcon />} onClick={addStep}>
                Add Step
              </Button>
            </Stack>

            <Stack spacing={2}>
              {form.steps.map((step, index) => {
                const selectedPart = data.parts?.find((part) => part.id === step.part_id);
                const availableVariants = selectedPart?.variants || [];

                return (
                  <Card key={`sequence-step-${index}`} variant="outlined">
                    <CardContent>
                      <Stack spacing={2}>
                        <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between" alignItems={{ md: "center" }}>
                          <Typography fontWeight={800}>Step {index + 1}</Typography>
                          <Stack direction="row" spacing={1}>
                            <IconButton disabled={index === 0} onClick={() => moveStep(index, -1)}>
                              <MoveUpOutlinedIcon />
                            </IconButton>
                            <IconButton disabled={index === form.steps.length - 1} onClick={() => moveStep(index, 1)}>
                              <MoveDownOutlinedIcon />
                            </IconButton>
                            {form.steps.length > 1 ? (
                              <IconButton color="error" onClick={() => removeStep(index)}>
                                <DeleteOutlineOutlinedIcon />
                              </IconButton>
                            ) : null}
                          </Stack>
                        </Stack>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField label="Step Name" value={step.step_name} onChange={(event) => updateStep(index, "step_name", event.target.value)} fullWidth />
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField
                              label="BOM Line"
                              select
                              value={step.bom_line_id}
                              onChange={(event) => {
                                const value = event.target.value;
                                updateStep(index, "bom_line_id", value);
                                const selectedLine = selectedBom?.line_items?.find((line) => line.id === value);
                                if (selectedLine) {
                                  updateStep(index, "part_id", selectedLine.part_id);
                                  updateStep(index, "variant_id", selectedLine.variant_id || "");
                                  updateStep(index, "expected_quantity", selectedLine.quantity || 1);
                                }
                              }}
                              fullWidth
                              disabled={!selectedBom}
                            >
                              <MenuItem value="">No Linked BOM Line</MenuItem>
                              {(selectedBom?.line_items || []).map((line) => (
                                <MenuItem key={line.id} value={line.id}>
                                  #{line.sequence_no} {line.part_number} x{line.quantity}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField
                              label="Slot"
                              select
                              value={step.slot_id}
                              onChange={(event) => updateStep(index, "slot_id", event.target.value)}
                              fullWidth
                            >
                              {(data.slots || []).map((slot) => (
                                <MenuItem key={slot.id} value={slot.id}>
                                  {slot.trolley_code} / {slot.pallet_code} / {slot.slot_code}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                        </Grid>

                        <TextField
                          label="Instruction Text"
                          value={step.instruction_text}
                          onChange={(event) => updateStep(index, "instruction_text", event.target.value)}
                          fullWidth
                          multiline
                          minRows={2}
                        />

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField
                              label="Part"
                              select
                              value={step.part_id}
                              onChange={(event) => updateStep(index, "part_id", event.target.value)}
                              fullWidth
                            >
                              {(data.parts || []).map((part) => (
                                <MenuItem key={part.id} value={part.id}>
                                  {part.part_number} - {part.part_name}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField
                              label="Variant"
                              select
                              value={step.variant_id}
                              onChange={(event) => updateStep(index, "variant_id", event.target.value)}
                              fullWidth
                              disabled={!step.part_id || !availableVariants.length}
                            >
                              <MenuItem value="">Base Part</MenuItem>
                              {availableVariants.map((variant) => (
                                <MenuItem key={variant.id} value={variant.id}>
                                  {variant.variant_code} - {variant.variant_name || "Variant"}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField
                              label="Expected Quantity"
                              type="number"
                              value={step.expected_quantity}
                              onChange={(event) => updateStep(index, "expected_quantity", event.target.value)}
                              fullWidth
                            />
                          </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                              label="Expected Weight (g)"
                              type="number"
                              value={step.expected_weight_g}
                              onChange={(event) => updateStep(index, "expected_weight_g", event.target.value)}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                              label="Tolerance %"
                              type="number"
                              value={step.weight_tolerance_pct}
                              onChange={(event) => updateStep(index, "weight_tolerance_pct", event.target.value)}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                              label="Expected RFID"
                              value={step.expected_rfid}
                              onChange={(event) => updateStep(index, "expected_rfid", event.target.value)}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                              label="Timeout (sec)"
                              type="number"
                              value={step.timeout_seconds}
                              onChange={(event) => updateStep(index, "timeout_seconds", event.target.value)}
                              fullWidth
                            />
                          </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                              label="LED Color"
                              select
                              value={step.led_color}
                              onChange={(event) => updateStep(index, "led_color", event.target.value)}
                              fullWidth
                            >
                              {(data.led_colors || []).map((color) => (
                                <MenuItem key={color} value={color}>
                                  {color}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                              label="Blink Pattern"
                              select
                              value={step.led_blink_pattern}
                              onChange={(event) => updateStep(index, "led_blink_pattern", event.target.value)}
                              fullWidth
                            >
                              {(data.blink_patterns || []).map((pattern) => (
                                <MenuItem key={pattern} value={pattern}>
                                  {pattern}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField label="Display Text" value={step.display_text} onChange={(event) => updateStep(index, "display_text", event.target.value)} fullWidth />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField label="Voice Prompt" value={step.voice_prompt} onChange={(event) => updateStep(index, "voice_prompt", event.target.value)} fullWidth />
                          </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <TextField label="Instruction Image URL" value={step.instruction_image} onChange={(event) => updateStep(index, "instruction_image", event.target.value)} fullWidth />
                          </Grid>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <TextField label="Instruction Video URL" value={step.instruction_video} onChange={(event) => updateStep(index, "instruction_video", event.target.value)} fullWidth />
                          </Grid>
                        </Grid>

                        <TextField label="Step Notes" value={step.notes} onChange={(event) => updateStep(index, "notes", event.target.value)} fullWidth />

                        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                          <FormControlLabel
                            control={<Switch checked={step.is_critical} onChange={(event) => updateStep(index, "is_critical", event.target.checked)} />}
                            label="Critical Step"
                          />
                          <FormControlLabel
                            control={<Switch checked={step.allow_override} onChange={(event) => updateStep(index, "allow_override", event.target.checked)} />}
                            label="Allow Override"
                          />
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button onClick={saveSequence} variant="contained" disabled={saving}>
            {saving ? "Saving..." : editingSequence ? "Update Sequence" : "Create Sequence"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default AssemblySequence;
