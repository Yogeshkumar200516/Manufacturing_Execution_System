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
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  Switch,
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
import RuleFolderOutlinedIcon from "@mui/icons-material/RuleFolderOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import LightbulbCircleOutlinedIcon from "@mui/icons-material/LightbulbCircleOutlined";
import RecordVoiceOverOutlinedIcon from "@mui/icons-material/RecordVoiceOverOutlined";
import AutoFixHighOutlinedIcon from "@mui/icons-material/AutoFixHighOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { apiFetch } from "../../../utils/api";

const summaryCards = [
  {
    key: "alert_rules",
    countKey: "alert_rules",
    label: "Alert Rules",
    description: "Severity-based escalation logic for runtime alerts and exception handling.",
    icon: <NotificationsActiveOutlinedIcon />,
    color: "#ef4444",
  },
  {
    key: "active_alert_rules",
    countKey: "active_alert_rules",
    label: "Active Alerts",
    description: "Alert rules that are currently enabled and available during production execution.",
    icon: <AutoFixHighOutlinedIcon />,
    color: "#f59e0b",
  },
  {
    key: "led_rules",
    countKey: "led_rules",
    label: "LED Rules",
    description: "Visual guidance rules controlling LED color, blink pattern, and priority.",
    icon: <LightbulbCircleOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "voice_prompts",
    countKey: "voice_prompts",
    label: "Voice Prompts",
    description: "Operator voice and text prompts used to reinforce station instructions.",
    icon: <RecordVoiceOverOutlinedIcon />,
    color: "#8b5cf6",
  },
];

const initialDialog = { open: false, type: "", item: null, values: {} };

const customScrollbar = (primaryColor) => ({
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": { background: primaryColor, borderRadius: 8 },
  "&::-webkit-scrollbar-thumb:hover": { background: primaryColor, filter: "brightness(1.2)" },
  scrollbarWidth: "thin",
  scrollbarColor: `${primaryColor} transparent`,
});

const toSentenceCase = (value = "") =>
  value
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

function ConfigurationRules() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const primary = theme.palette.primary.main;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({
    alert_rules: [],
    led_rules: [],
    voice_prompts: [],
    role_options: [],
    severity_options: [],
    led_color_options: [],
    summary: {},
  });
  const [dialog, setDialog] = useState(initialDialog);

  const tooltipComponentsProps = {
    tooltip: {
      sx: {
        bgcolor: isDark ? "#111111" : "#ffffff",
        color: isDark ? "#ffffff" : "#111111",
        border: `1.5px solid ${primary}`,
        borderRadius: 1.5,
        boxShadow: `0 4px 20px ${alpha(primary, 0.22)}`,
        maxWidth: 280,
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
      const response = await apiFetch("/api/configuration-rules");
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load configuration rules");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openDialog = (type, item) => {
    if (type === "alert") {
      setDialog({
        open: true,
        type,
        item,
        values: {
          severity_threshold: item.severity_threshold ?? "",
          cooldown_seconds: item.cooldown_seconds ?? 60,
          notify_roles: item.notify_roles ?? [],
          is_active: Boolean(item.is_active),
        },
      });
      return;
    }

    if (type === "led") {
      setDialog({
        open: true,
        type,
        item,
        values: {
          led_color: item.led_color ?? "green",
          blink_pattern: item.blink_pattern ?? "solid",
          duration_ms: item.duration_ms ?? "",
          priority: item.priority ?? 5,
          is_active: Boolean(item.is_active),
        },
      });
      return;
    }

    setDialog({
      open: true,
      type,
      item,
      values: {
        language: item.language ?? "en",
        text_template: item.text_template ?? "",
        audio_url: item.audio_url ?? "",
        is_active: Boolean(item.is_active),
      },
    });
  };

  const handleSave = async () => {
    if (!dialog.item) return;

    const endpointMap = {
      alert: `/api/configuration-rules/alert-rule/${dialog.item.id}`,
      led: `/api/configuration-rules/led-rule/${dialog.item.id}`,
      voice: `/api/configuration-rules/voice-prompt/${dialog.item.id}`,
    };

    try {
      setSaving(true);
      const response = await apiFetch(endpointMap[dialog.type], {
        method: "PATCH",
        body: JSON.stringify(dialog.values),
      });
      setMessage(response.message || "Configuration rule updated successfully");
      setDialog(initialDialog);
      loadData();
    } catch (actionError) {
      setError(actionError.message || "Failed to update configuration rule");
    } finally {
      setSaving(false);
    }
  };

  const renderDialogContent = () => {
    switch (dialog.type) {
      case "alert":
        return (
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                label="Severity Threshold"
                value={dialog.values.severity_threshold}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, severity_threshold: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              >
                <MenuItem value="">None</MenuItem>
                {(data.severity_options || []).map((option) => (
                  <MenuItem key={option} value={option}>
                    {toSentenceCase(option)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Cooldown Seconds"
                type="number"
                value={dialog.values.cooldown_seconds}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, cooldown_seconds: Number(event.target.value) },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                select
                label="Notify Roles"
                value={dialog.values.notify_roles || []}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, notify_roles: event.target.value },
                  }))
                }
                SelectProps={{ multiple: true }}
                fullWidth
                size="small"
              >
                {(data.role_options || []).map((role) => (
                  <MenuItem key={role} value={role}>
                    {toSentenceCase(role)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(dialog.values.is_active)}
                    onChange={(event) =>
                      setDialog((prev) => ({
                        ...prev,
                        values: { ...prev.values, is_active: event.target.checked },
                      }))
                    }
                  />
                }
                label="Alert Rule Active"
              />
            </Grid>
          </Grid>
        );
      case "led":
        return (
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                label="LED Color"
                value={dialog.values.led_color}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, led_color: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              >
                {(data.led_color_options || []).map((option) => (
                  <MenuItem key={option} value={option}>
                    {toSentenceCase(option)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Blink Pattern"
                value={dialog.values.blink_pattern}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, blink_pattern: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Duration (ms)"
                type="number"
                value={dialog.values.duration_ms}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, duration_ms: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Priority"
                type="number"
                value={dialog.values.priority}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, priority: Number(event.target.value) },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(dialog.values.is_active)}
                    onChange={(event) =>
                      setDialog((prev) => ({
                        ...prev,
                        values: { ...prev.values, is_active: event.target.checked },
                      }))
                    }
                  />
                }
                label="LED Rule Active"
              />
            </Grid>
          </Grid>
        );
      case "voice":
        return (
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                label="Language"
                value={dialog.values.language}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, language: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12, md: 8 }}>
              <TextField
                label="Audio URL"
                value={dialog.values.audio_url}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, audio_url: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Text Template"
                value={dialog.values.text_template}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, text_template: event.target.value },
                  }))
                }
                fullWidth
                multiline
                minRows={4}
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(dialog.values.is_active)}
                    onChange={(event) =>
                      setDialog((prev) => ({
                        ...prev,
                        values: { ...prev.values, is_active: event.target.checked },
                      }))
                    }
                  />
                }
                label="Voice Prompt Active"
              />
            </Grid>
          </Grid>
        );
      default:
        return null;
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
          <Table sx={{ minWidth: 980, tableLayout: "fixed" }}>
            <TableHead>
              <TableRow sx={{ backgroundColor: alpha(primary, isDark ? 0.18 : 0.07) }}>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    align={column.align || "left"}
                    sx={{ fontWeight: 700, whiteSpace: "nowrap", py: 1.25, width: column.width }}
                  >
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
            <RuleFolderOutlinedIcon />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
              Configuration Rules
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 860, fontWeight: 500 }}>
              Refine the engineering rules that drive alert escalation, LED guidance, and voice prompts without changing runtime code.
            </Typography>
          </Box>
        </Stack>
      </Box>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <Grid container spacing={2}>
        {summaryCards.map((card) => (
          <Grid key={card.key} size={{ xs: 12, sm: 6, lg: 3 }}>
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
                  border: `1.5px solid ${alpha(card.color, 0.6)}`,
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
                    {data.summary?.[card.countKey] ?? 0}
                  </Typography>
                </CardContent>
              </Card>
            </Tooltip>
          </Grid>
        ))}
      </Grid>

      {renderTableCard(
        "Alert Rules",
        "Engineer-managed escalation rules for severity, routing, and cooldown behavior.",
        [
          { key: "rule", label: "Alert Rule", width: 280 },
          { key: "routing", label: "Routing", width: 340 },
          { key: "status", label: "Status", width: 140 },
          { key: "action", label: "Action", width: 100, align: "right" },
        ],
        (data.alert_rules || []).map((rule) => (
          <TableRow key={rule.id} hover>
            <TableCell>
              <Typography fontWeight={700}>{rule.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {rule.description || rule.alert_type || "No description"}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">
                {rule.severity_threshold ? toSentenceCase(rule.severity_threshold) : "No severity threshold"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Cooldown {rule.cooldown_seconds || 0}s • Roles {(rule.notify_roles || []).join(", ") || "None"}
              </Typography>
            </TableCell>
            <TableCell>
              <Chip
                size="small"
                label={rule.is_active ? "Active" : "Inactive"}
                sx={{
                  fontWeight: 600,
                  color: rule.is_active ? "#16a34a" : "#ef4444",
                  borderColor: alpha(rule.is_active ? "#16a34a" : "#ef4444", 0.45),
                  backgroundColor: alpha(rule.is_active ? "#16a34a" : "#ef4444", 0.1),
                }}
                variant="outlined"
              />
            </TableCell>
            <TableCell align="right">
              <Button size="small" variant="outlined" onClick={() => openDialog("alert", rule)}>
                Edit
              </Button>
            </TableCell>
          </TableRow>
        )),
        "No alert rules are configured yet."
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 6 }}>
          {renderTableCard(
            "LED Rules",
            "LED response logic for event-driven station guidance.",
            [
              { key: "rule", label: "LED Rule", width: 240 },
              { key: "behavior", label: "Behavior", width: 280 },
              { key: "status", label: "Status", width: 120 },
              { key: "action", label: "Action", width: 100, align: "right" },
            ],
            (data.led_rules || []).map((rule) => (
              <TableRow key={rule.id} hover>
                <TableCell>
                  <Typography fontWeight={700}>{rule.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {rule.trigger_event}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {toSentenceCase(rule.led_color)} • {toSentenceCase(rule.blink_pattern)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Duration {rule.duration_ms || "—"} ms • Priority {rule.priority}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={rule.is_active ? "Active" : "Inactive"}
                    sx={{
                      fontWeight: 600,
                      color: rule.is_active ? "#16a34a" : "#ef4444",
                      borderColor: alpha(rule.is_active ? "#16a34a" : "#ef4444", 0.45),
                      backgroundColor: alpha(rule.is_active ? "#16a34a" : "#ef4444", 0.1),
                    }}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell align="right">
                  <Button size="small" variant="outlined" onClick={() => openDialog("led", rule)}>
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            )),
            "No LED rules are available."
          )}
        </Grid>

        <Grid size={{ xs: 12, xl: 6 }}>
          {renderTableCard(
            "Voice Prompts",
            "Prompt templates used to reinforce instructions across production scenarios.",
            [
              { key: "prompt", label: "Voice Prompt", width: 220 },
              { key: "template", label: "Template", width: 320 },
              { key: "status", label: "Status", width: 120 },
              { key: "action", label: "Action", width: 100, align: "right" },
            ],
            (data.voice_prompts || []).map((prompt) => (
              <TableRow key={prompt.id} hover>
                <TableCell>
                  <Typography fontWeight={700}>{prompt.trigger_event}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {prompt.language}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{prompt.text_template}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {prompt.audio_url || "No audio URL"}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={prompt.is_active ? "Active" : "Inactive"}
                    sx={{
                      fontWeight: 600,
                      color: prompt.is_active ? "#16a34a" : "#ef4444",
                      borderColor: alpha(prompt.is_active ? "#16a34a" : "#ef4444", 0.45),
                      backgroundColor: alpha(prompt.is_active ? "#16a34a" : "#ef4444", 0.1),
                    }}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell align="right">
                  <Button size="small" variant="outlined" onClick={() => openDialog("voice", prompt)}>
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            )),
            "No voice prompts are configured yet."
          )}
        </Grid>
      </Grid>

      <Dialog
        open={dialog.open}
        onClose={() => setDialog(initialDialog)}
        fullWidth
        maxWidth="md"
        PaperProps={{
          sx: {
            width: { xs: "95vw", sm: "100%" },
            maxWidth: { xs: "95vw", sm: 760 },
            m: { xs: "auto", sm: 2 },
            border: `1.5px solid ${primary}`,
            boxShadow: `0 0 0 1px ${primary}`,
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle sx={{ color: "primary.main", fontWeight: 800, fontSize: "1.15rem", pr: 6 }}>
          Update Configuration Rule
          <IconButton
            onClick={() => setDialog(initialDialog)}
            size="small"
            sx={{ position: "absolute", top: 12, right: 12, color: "text.secondary" }}
          >
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(primary) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">
              Update the selected engineer-facing configuration rule and keep the changes fully auditable.
            </Typography>
            {renderDialogContent()}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialog(initialDialog)} color="inherit">
            Cancel
          </Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default ConfigurationRules;
