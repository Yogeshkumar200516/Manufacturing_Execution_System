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
import SettingsSuggestOutlinedIcon from "@mui/icons-material/SettingsSuggestOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import MemoryOutlinedIcon from "@mui/icons-material/MemoryOutlined";
import NotificationsOutlinedIcon from "@mui/icons-material/NotificationsOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import RecordVoiceOverOutlinedIcon from "@mui/icons-material/RecordVoiceOverOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { apiFetch } from "../../../utils/api";

const sectionCards = [
  {
    key: "settings",
    label: "System Keys",
    description: "Runtime defaults and app-level configuration values available to administrators.",
    icon: <SettingsOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "hardware_thresholds",
    label: "Thresholds",
    description: "Device and station tolerance windows that control breach handling during execution.",
    icon: <MemoryOutlinedIcon />,
    color: "#ef4444",
  },
  {
    key: "alert_rules",
    label: "Alert Rules",
    description: "Escalation definitions, severity routing, and cooldown configuration for notifications.",
    icon: <NotificationsOutlinedIcon />,
    color: "#f59e0b",
  },
  {
    key: "led_rules",
    label: "LED Rules",
    description: "Visual response logic that drives station LEDs for alerts, guidance, and pick states.",
    icon: <LightbulbOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "voice_prompts",
    label: "Voice Prompts",
    description: "Audio and text prompt templates used to reinforce operator instructions.",
    icon: <RecordVoiceOverOutlinedIcon />,
    color: "#8b5cf6",
  },
];

const groupAccentMap = {
  alert: "#ef4444",
  app: "#2563eb",
  pick: "#10b981",
  session: "#8b5cf6",
  shift: "#f59e0b",
  general: "#06b6d4",
};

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

function SystemSettings() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const primary = theme.palette.primary.main;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({
    settings: [],
    hardware_thresholds: [],
    alert_rules: [],
    led_rules: [],
    voice_prompts: [],
    device_options: [],
    station_options: [],
    role_options: [],
    severity_options: [],
    led_color_options: [],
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

  const tableHeadRowSx = {
    backgroundColor: alpha(primary, isDark ? 0.18 : 0.07),
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/system-settings");
      setData(response.data || {});
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load system settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const groupedSettings = useMemo(
    () =>
      (data.settings || []).reduce((accumulator, setting) => {
        const group = (setting.key || "general").split(".")[0] || "general";
        if (!accumulator[group]) accumulator[group] = [];
        accumulator[group].push(setting);
        return accumulator;
      }, {}),
    [data.settings]
  );

  const thresholdGroups = useMemo(
    () =>
      Object.entries(groupedSettings)
        .sort(([groupA], [groupB]) => groupA.localeCompare(groupB))
        .map(([group, settings]) => ({
          group,
          settings,
          color: groupAccentMap[group] || primary,
        })),
    [groupedSettings, primary]
  );

  const openDialog = (type, item) => {
    let values = {};

    if (type === "setting") values = { value: item.value ?? "" };
    if (type === "threshold") {
      values = {
        min_value: item.min_value ?? "",
        max_value: item.max_value ?? "",
        unit: item.unit ?? "",
        action_on_breach: item.action_on_breach ?? "",
        is_active: Boolean(item.is_active),
      };
    }
    if (type === "alert") {
      values = {
        severity_threshold: item.severity_threshold ?? "",
        cooldown_seconds: item.cooldown_seconds ?? 60,
        notify_roles: item.notify_roles ?? [],
        is_active: Boolean(item.is_active),
      };
    }
    if (type === "led") {
      values = {
        led_color: item.led_color ?? "green",
        blink_pattern: item.blink_pattern ?? "solid",
        duration_ms: item.duration_ms ?? "",
        priority: item.priority ?? 5,
        is_active: Boolean(item.is_active),
      };
    }
    if (type === "voice") {
      values = {
        language: item.language ?? "en",
        text_template: item.text_template ?? "",
        audio_url: item.audio_url ?? "",
        is_active: Boolean(item.is_active),
      };
    }

    setDialog({ open: true, type, item, values });
  };

  const handleSave = async () => {
    if (!dialog.item) return;

    const endpointMap = {
      setting: `/api/system-settings/setting/${dialog.item.id}`,
      threshold: `/api/system-settings/hardware-threshold/${dialog.item.id}`,
      alert: `/api/system-settings/alert-rule/${dialog.item.id}`,
      led: `/api/system-settings/led-rule/${dialog.item.id}`,
      voice: `/api/system-settings/voice-prompt/${dialog.item.id}`,
    };

    try {
      setSaving(true);
      const response = await apiFetch(endpointMap[dialog.type], {
        method: "PATCH",
        body: JSON.stringify(dialog.values),
      });
      setMessage(response.message || "Configuration updated successfully");
      setDialog(initialDialog);
      loadData();
    } catch (actionError) {
      setError(actionError.message || "Failed to update configuration");
    } finally {
      setSaving(false);
    }
  };

  const renderDialogContent = () => {
    switch (dialog.type) {
      case "setting":
        return (
          <TextField
            label="Value"
            value={dialog.values.value ?? ""}
            onChange={(event) =>
              setDialog((prev) => ({
                ...prev,
                values: { ...prev.values, value: event.target.value },
              }))
            }
            fullWidth
            size="small"
          />
        );
      case "threshold":
        return (
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Min Value"
                value={dialog.values.min_value}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, min_value: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Max Value"
                value={dialog.values.max_value}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, max_value: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Unit"
                value={dialog.values.unit}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, unit: event.target.value },
                  }))
                }
                fullWidth
                size="small"
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                label="Action on Breach"
                value={dialog.values.action_on_breach}
                onChange={(event) =>
                  setDialog((prev) => ({
                    ...prev,
                    values: { ...prev.values, action_on_breach: event.target.value },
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
                label="Threshold Active"
              />
            </Grid>
          </Grid>
        );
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
              <TableRow sx={tableHeadRowSx}>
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
            <SettingsSuggestOutlinedIcon />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
              System Settings
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 860, fontWeight: 500 }}>
              Manage operational defaults, hardware thresholds, alert routing, LED behavior, and voice prompts with a consistent audit-ready control surface.
            </Typography>
          </Box>
        </Stack>
      </Box>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <Grid container spacing={2}>
        {sectionCards.map((card) => (
          <Grid key={card.key} size={{ xs: 12, sm: 6, xl: 2.4 }}>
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
                  cursor: "default",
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
                    {data[card.key]?.length || 0}
                  </Typography>
                </CardContent>
              </Card>
            </Tooltip>
          </Grid>
        ))}
      </Grid>

      <Card
        sx={{
          border: `1.5px solid ${alpha(primary, 0.22)}`,
          borderRadius: 1,
          overflow: "hidden",
        }}
      >
        <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
            <TuneOutlinedIcon sx={{ color: "primary.main" }} />
            <Box>
              <Typography variant="h6" fontWeight={800}>
                General Thresholds
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Grouped runtime categories with colorful alignment for app-wide operational defaults.
              </Typography>
            </Box>
          </Stack>

          <Grid container spacing={2}>
            {thresholdGroups.map(({ group, settings, color }) => (
              <Grid key={group} size={{ xs: 12, sm: 6, xl: 4 }}>
                <Box
                  sx={{
                    height: "100%",
                    p: 2,
                    borderRadius: 1.5,
                    border: `1.5px solid ${alpha(color, 0.5)}`,
                    background: `linear-gradient(135deg, ${alpha(color, 0.14)}, ${alpha(color, 0.03)})`,
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="flex-start">
                    <Box>
                      <Typography fontWeight={800} sx={{ color }}>
                        {toSentenceCase(group)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {settings.length} configuration key{settings.length === 1 ? "" : "s"}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={`${settings.length} items`}
                      sx={{
                        fontWeight: 700,
                        color,
                        borderColor: alpha(color, 0.45),
                        backgroundColor: alpha(color, 0.1),
                      }}
                      variant="outlined"
                    />
                  </Stack>

                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
                    {settings.slice(0, 4).map((setting) => (
                      <Chip
                        key={setting.id}
                        size="small"
                        label={setting.key.split(".").slice(1).join(".") || setting.key}
                        sx={{
                          color,
                          borderColor: alpha(color, 0.38),
                          backgroundColor: alpha(color, 0.08),
                        }}
                        variant="outlined"
                      />
                    ))}
                    {settings.length > 4 ? (
                      <Chip
                        size="small"
                        label={`+${settings.length - 4} more`}
                        sx={{
                          color: "text.secondary",
                          borderColor: alpha(theme.palette.text.secondary, 0.25),
                        }}
                        variant="outlined"
                      />
                    ) : null}
                  </Stack>
                </Box>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {renderTableCard(
        "Settings Registry",
        "All system-level keys with their current values and descriptions.",
        [
          { key: "setting", label: "Setting", width: 280 },
          { key: "value", label: "Current Value", width: 220 },
          { key: "type", label: "Type", width: 130 },
          { key: "description", label: "Description", width: 270 },
          { key: "action", label: "Action", width: 100, align: "right" },
        ],
        (data.settings || []).map((setting) => (
          <TableRow key={setting.id} hover>
            <TableCell>
              <Typography fontWeight={700}>{setting.key}</Typography>
              <Typography variant="body2" color="text.secondary">
                Group {toSentenceCase((setting.key || "general").split(".")[0] || "general")}
              </Typography>
            </TableCell>
            <TableCell>
              <Chip
                size="small"
                label={String(setting.value ?? "") || "Empty"}
                color="primary"
                variant="outlined"
              />
            </TableCell>
            <TableCell>
              <Chip size="small" label={setting.data_type || "text"} variant="outlined" />
            </TableCell>
            <TableCell>
              <Typography variant="body2" color="text.secondary">
                {setting.description || "No description available"}
              </Typography>
            </TableCell>
            <TableCell align="right">
              <Button size="small" variant="outlined" onClick={() => openDialog("setting", setting)}>
                Edit
              </Button>
            </TableCell>
          </TableRow>
        )),
        "No system settings are available yet."
      )}

      {renderTableCard(
        "Hardware Thresholds",
        "Threshold ranges for connected devices and stations.",
        [
          { key: "name", label: "Hardware Threshold", width: 300 },
          { key: "range", label: "Range", width: 250 },
          { key: "status", label: "Status", width: 140 },
          { key: "action", label: "Action", width: 100, align: "right" },
        ],
        (data.hardware_thresholds || []).map((threshold) => (
          <TableRow key={threshold.id} hover>
            <TableCell>
              <Typography fontWeight={700}>{threshold.threshold_name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {threshold.device_code || "No device"} • {threshold.station_name || "No station"}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">
                {threshold.min_value ?? "—"} to {threshold.max_value ?? "—"} {threshold.unit || ""}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {threshold.action_on_breach || "No action configured"}
              </Typography>
            </TableCell>
            <TableCell>
              <Chip
                size="small"
                label={threshold.is_active ? "Active" : "Inactive"}
                sx={{
                  fontWeight: 600,
                  color: threshold.is_active ? "#16a34a" : "#ef4444",
                  borderColor: alpha(threshold.is_active ? "#16a34a" : "#ef4444", 0.45),
                  backgroundColor: alpha(threshold.is_active ? "#16a34a" : "#ef4444", 0.1),
                }}
                variant="outlined"
              />
            </TableCell>
            <TableCell align="right">
              <Button size="small" variant="outlined" onClick={() => openDialog("threshold", threshold)}>
                Edit
              </Button>
            </TableCell>
          </TableRow>
        )),
        "No hardware thresholds are configured yet."
      )}

      {renderTableCard(
        "Alert Rules",
        "Severity thresholds, cooldowns, and role-based routing for alerts.",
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
            "Color, pattern, duration, and priority settings for station LEDs.",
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
            "Language-specific prompt templates used for operator guidance.",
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
          Update Configuration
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
              Update the selected configuration and save it with full audit traceability.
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

export default SystemSettings;
