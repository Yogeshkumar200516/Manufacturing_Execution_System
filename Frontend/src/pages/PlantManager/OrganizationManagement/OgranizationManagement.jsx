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
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import AddCircleOutlineOutlinedIcon from "@mui/icons-material/AddCircleOutlineOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FactoryOutlinedIcon from "@mui/icons-material/FactoryOutlined";
import DeviceHubOutlinedIcon from "@mui/icons-material/DeviceHubOutlined";
import SettingsInputAntennaOutlinedIcon from "@mui/icons-material/SettingsInputAntennaOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import LanOutlinedIcon from "@mui/icons-material/LanOutlined";
import RouterOutlinedIcon from "@mui/icons-material/RouterOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { apiFetch } from "../../../utils/api";

const metricCards = [
  {
    key: "total_plants",
    label: "Plants",
    description: "Registered plant entities in the organization hierarchy.",
    icon: <FactoryOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "total_lines",
    label: "Lines",
    description: "Configured production lines connected to plant records.",
    icon: <DeviceHubOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "total_stations",
    label: "Stations",
    description: "Total stations currently modeled across all production lines.",
    icon: <SettingsInputAntennaOutlinedIcon />,
    color: "#8b5cf6",
  },
  {
    key: "active_stations",
    label: "Active Stations",
    description: "Stations marked as active and available for operational use.",
    icon: <LanOutlinedIcon />,
    color: "#f59e0b",
  },
];

const initialDialogState = { open: false, type: "plant", mode: "create", entity: null };

const createInitialForm = () => ({
  code: "",
  name: "",
  location: "",
  timezone: "Asia/Kolkata",
  plant_id: "",
  line_id: "",
  description: "",
  status: "idle",
  ip_address: "",
  mqtt_topic_prefix: "",
  location_notes: "",
  display_config: '{ "theme": "default", "language": "en" }',
  is_active: true,
});

const customScrollbar = (primaryColor) => ({
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": { background: primaryColor, borderRadius: 8 },
  "&::-webkit-scrollbar-thumb:hover": { background: primaryColor, filter: "brightness(1.2)" },
  scrollbarWidth: "thin",
  scrollbarColor: `${primaryColor} transparent`,
});

function OgranizationManagement() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const primary = theme.palette.primary.main;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({ hierarchy: [], stats: {} });
  const [dialog, setDialog] = useState(initialDialogState);
  const [form, setForm] = useState(createInitialForm());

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

  const loadHierarchy = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/organization-management");
      setData(response.data || { hierarchy: [], stats: {} });
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load organization hierarchy");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHierarchy();
  }, []);

  const plants = useMemo(() => data.hierarchy || [], [data.hierarchy]);
  const allLines = useMemo(() => plants.flatMap((plant) => plant.lines || []), [plants]);

  const openDialog = (type, mode, entity = null, parent = {}) => {
    const nextForm = createInitialForm();

    if (entity) {
      Object.assign(nextForm, {
        code: entity.code || "",
        name: entity.name || "",
        location: entity.location || "",
        timezone: entity.timezone || "Asia/Kolkata",
        plant_id: entity.plant_id || parent.plant_id || "",
        line_id: entity.line_id || parent.line_id || "",
        description: entity.description || "",
        status: entity.status || "idle",
        ip_address: entity.ip_address || "",
        mqtt_topic_prefix: entity.mqtt_topic_prefix || "",
        location_notes: entity.location_notes || "",
        display_config: JSON.stringify(entity.display_config || { theme: "default", language: "en" }, null, 2),
        is_active: entity.is_active ?? true,
      });
    } else if (parent.plant_id || parent.line_id) {
      nextForm.plant_id = parent.plant_id || "";
      nextForm.line_id = parent.line_id || "";
    }

    setForm(nextForm);
    setDialog({ open: true, type, mode, entity });
  };

  const closeDialog = () => {
    setDialog(initialDialogState);
    setForm(createInitialForm());
  };

  const handleSubmit = async () => {
    try {
      setSaving(true);
      setError("");

      const payload =
        dialog.type === "plant"
          ? {
              code: form.code,
              name: form.name,
              location: form.location,
              timezone: form.timezone,
              is_active: form.is_active,
            }
          : dialog.type === "line"
            ? {
                plant_id: form.plant_id,
                code: form.code,
                name: form.name,
                description: form.description,
                is_active: form.is_active,
              }
            : {
                line_id: form.line_id,
                code: form.code,
                name: form.name,
                description: form.description,
                status: form.status,
                ip_address: form.ip_address,
                mqtt_topic_prefix: form.mqtt_topic_prefix,
                location_notes: form.location_notes,
                display_config: JSON.parse(form.display_config || "{}"),
                is_active: form.is_active,
              };

      const endpointMap = {
        plant: "/api/organization-management/plants",
        line: "/api/organization-management/lines",
        station: "/api/organization-management/stations",
      };

      const endpoint = endpointMap[dialog.type];
      const method = dialog.mode === "edit" ? "PUT" : "POST";
      const path = dialog.mode === "edit" ? `${endpoint}/${dialog.entity.id}` : endpoint;

      const response = await apiFetch(path, {
        method,
        body: JSON.stringify(payload),
      });

      setMessage(response.message || "Saved successfully");
      closeDialog();
      loadHierarchy();
    } catch (submitError) {
      setError(submitError.message || "Save failed");
    } finally {
      setSaving(false);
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
        <Stack direction={{ xs: "column", lg: "row" }} spacing={2} justifyContent="space-between" alignItems={{ lg: "center" }}>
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
              <AccountTreeOutlinedIcon />
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
                Organization Management
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 860, fontWeight: 500 }}>
                Build and maintain the plant, line, and station hierarchy that powers assignments, dashboards, work orders, and execution flows.
              </Typography>
            </Box>
          </Stack>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <Button variant="contained" startIcon={<AddCircleOutlineOutlinedIcon />} onClick={() => openDialog("plant", "create")}>
              Add Plant
            </Button>
            <Button variant="outlined" startIcon={<DeviceHubOutlinedIcon />} onClick={() => openDialog("line", "create")}>
              Add Line
            </Button>
            <Button variant="outlined" startIcon={<SettingsInputAntennaOutlinedIcon />} onClick={() => openDialog("station", "create")}>
              Add Station
            </Button>
          </Stack>
        </Stack>
      </Box>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <Grid container spacing={2}>
        {metricCards.map((item) => (
          <Grid key={item.key} size={{ xs: 12, sm: 6, lg: 3 }}>
            <Tooltip
              title={
                <Box>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.25 }}>
                    {item.label}
                  </Typography>
                  <Typography variant="body2">{item.description}</Typography>
                </Box>
              }
              arrow
              placement="top"
              componentsProps={tooltipComponentsProps}
            >
              <Card
                sx={{
                  height: "100%",
                  border: `1.5px solid ${alpha(item.color, 0.58)}`,
                  borderRadius: 1,
                  position: "relative",
                  transition: "box-shadow 0.2s ease, transform 0.2s ease",
                  "&:hover": {
                    boxShadow: `0 8px 24px ${alpha(item.color, 0.2)}`,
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
                      color: item.color,
                      backgroundColor: alpha(item.color, 0.12),
                    }}
                  >
                    {item.icon}
                  </Box>
                  <Typography color="text.secondary" variant="body2" sx={{ mb: 0.5, pr: 6 }}>
                    {item.label}
                  </Typography>
                  <Typography variant="h4" sx={{ color: item.color, fontWeight: 600 }}>
                    {data.stats?.[item.key] || 0}
                  </Typography>
                </CardContent>
              </Card>
            </Tooltip>
          </Grid>
        ))}
      </Grid>

      <Stack spacing={2}>
        {plants.map((plant) => (
          <Card key={plant.id} sx={tableCardSx}>
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack spacing={2.5}>
                <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", md: "center" }} spacing={2}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Typography variant="h5" fontWeight={800}>
                        {plant.name}
                      </Typography>
                      <Chip size="small" label={plant.code} variant="outlined" />
                      <Chip
                        size="small"
                        label={plant.is_active ? "Active" : "Inactive"}
                        sx={{
                          color: plant.is_active ? "#16a34a" : "#64748b",
                          borderColor: alpha(plant.is_active ? "#16a34a" : "#64748b", 0.35),
                          backgroundColor: alpha(plant.is_active ? "#16a34a" : "#64748b", 0.1),
                        }}
                        variant="outlined"
                      />
                    </Stack>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} mt={1}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <LocationOnOutlinedIcon fontSize="small" color="action" />
                        <Typography color="text.secondary">{plant.location || "Location not set"}</Typography>
                      </Stack>
                      <Typography color="text.secondary">Timezone: {plant.timezone}</Typography>
                    </Stack>
                  </Box>

                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <Button variant="outlined" startIcon={<AddCircleOutlineOutlinedIcon />} onClick={() => openDialog("line", "create", null, { plant_id: plant.id })}>
                      Add Line
                    </Button>
                    <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => openDialog("plant", "edit", plant)}>
                      Edit Plant
                    </Button>
                  </Stack>
                </Stack>

                <Grid container spacing={2}>
                  {(plant.lines || []).map((line) => (
                    <Grid key={line.id} size={{ xs: 12 }}>
                      <Card
                        sx={{
                          border: `1px solid ${alpha(primary, 0.14)}`,
                          borderRadius: 1.5,
                          backgroundColor: alpha(primary, 0.025),
                        }}
                      >
                        <CardContent sx={{ p: { xs: 2, md: 2.25 } }}>
                          <Stack spacing={2}>
                            <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" spacing={2} alignItems={{ md: "center" }}>
                              <Box>
                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                  <Typography variant="h6" fontWeight={800}>{line.name}</Typography>
                                  <Chip size="small" label={line.code} variant="outlined" />
                                </Stack>
                                <Typography color="text.secondary" variant="body2" sx={{ mt: 0.75 }}>
                                  {line.description || "No line description yet"}
                                </Typography>
                              </Box>

                              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                                <Button size="small" variant="outlined" onClick={() => openDialog("station", "create", null, { line_id: line.id })}>
                                  Add Station
                                </Button>
                                <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => openDialog("line", "edit", line)}>
                                  Edit Line
                                </Button>
                              </Stack>
                            </Stack>

                            {renderTableCard(
                              `${line.name} Stations`,
                              "Station records for this production line with connectivity and runtime metadata.",
                              [
                                { key: "station", label: "Station", width: 230 },
                                { key: "status", label: "Status", width: 140 },
                                { key: "network", label: "Network", width: 260 },
                                { key: "topic", label: "MQTT Topic", width: 220 },
                                { key: "action", label: "Action", width: 100 },
                              ],
                              (line.stations || []).map((station) => (
                                <TableRow key={station.id} hover>
                                  <TableCell>
                                    <Typography fontWeight={700}>{station.name}</Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      {station.code} • {station.description || "No station description"}
                                    </Typography>
                                  </TableCell>
                                  <TableCell>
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
                                  </TableCell>
                                  <TableCell>
                                    <Stack spacing={0.75}>
                                      <Stack direction="row" spacing={0.75} alignItems="center">
                                        <LanOutlinedIcon fontSize="small" color="action" />
                                        <Typography variant="body2">{station.ip_address || "IP not configured"}</Typography>
                                      </Stack>
                                      <Typography variant="body2" color="text.secondary">
                                        {station.location_notes || "No location notes"}
                                      </Typography>
                                    </Stack>
                                  </TableCell>
                                  <TableCell>
                                    <Stack direction="row" spacing={0.75} alignItems="center">
                                      <RouterOutlinedIcon fontSize="small" color="action" />
                                      <Typography variant="body2">{station.mqtt_topic_prefix || "MQTT topic pending"}</Typography>
                                    </Stack>
                                  </TableCell>
                                  <TableCell>
                                    <Button size="small" variant="outlined" onClick={() => openDialog("station", "edit", station)}>
                                      Edit
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              )),
                              "No stations configured for this line yet."
                            )}
                          </Stack>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}

                  {!plant.lines?.length ? (
                    <Grid size={{ xs: 12 }}>
                      <Alert severity="info" variant="outlined">
                        No production lines have been created for this plant yet.
                      </Alert>
                    </Grid>
                  ) : null}
                </Grid>
              </Stack>
            </CardContent>
          </Card>
        ))}
      </Stack>

      {!loading && !plants.length ? (
        <Alert severity="info" variant="outlined">
          No plant hierarchy found. Start by adding your first plant.
        </Alert>
      ) : null}

      <Dialog
        open={dialog.open}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            width: { xs: "95vw", sm: "100%" },
            maxWidth: { xs: "95vw", sm: 680 },
            m: { xs: "auto", sm: 2 },
            border: `1.5px solid ${primary}`,
            boxShadow: `0 0 0 1px ${primary}`,
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle sx={{ color: "primary.main", fontWeight: 800, fontSize: "1.15rem", pr: 6 }}>
          {dialog.mode === "edit" ? "Edit" : "Create"} {dialog.type === "plant" ? "Plant" : dialog.type === "line" ? "Production Line" : "Station"}
          <IconButton
            onClick={closeDialog}
            size="small"
            sx={{ position: "absolute", top: 12, right: 12, color: "text.secondary" }}
          >
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(primary) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {dialog.type !== "plant" ? (
              <TextField
                select
                label="Plant"
                value={form.plant_id}
                onChange={(event) => setForm((prev) => ({ ...prev, plant_id: event.target.value, line_id: "" }))}
                fullWidth
                size="small"
                disabled={dialog.type === "station"}
              >
                {plants.map((plant) => (
                  <MenuItem key={plant.id} value={plant.id}>
                    {plant.name}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}

            {dialog.type === "station" ? (
              <TextField
                select
                label="Production Line"
                value={form.line_id}
                onChange={(event) => setForm((prev) => ({ ...prev, line_id: event.target.value }))}
                fullWidth
                size="small"
              >
                {allLines.map((line) => (
                  <MenuItem key={line.id} value={line.id}>
                    {line.name} ({line.code})
                  </MenuItem>
                ))}
              </TextField>
            ) : null}

            <TextField label="Code" value={form.code} onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value }))} fullWidth size="small" />
            <TextField label="Name" value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} fullWidth size="small" />

            {dialog.type === "plant" ? (
              <>
                <TextField label="Location" value={form.location} onChange={(event) => setForm((prev) => ({ ...prev, location: event.target.value }))} fullWidth size="small" />
                <TextField label="Timezone" value={form.timezone} onChange={(event) => setForm((prev) => ({ ...prev, timezone: event.target.value }))} fullWidth size="small" />
              </>
            ) : null}

            {dialog.type !== "plant" ? (
              <TextField
                label="Description"
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                fullWidth
                multiline
                minRows={3}
                size="small"
              />
            ) : null}

            {dialog.type === "station" ? (
              <>
                <TextField select label="Status" value={form.status} onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))} fullWidth size="small">
                  {["idle", "active", "error", "maintenance", "offline"].map((status) => (
                    <MenuItem key={status} value={status}>
                      {status}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField label="IP Address" value={form.ip_address} onChange={(event) => setForm((prev) => ({ ...prev, ip_address: event.target.value }))} fullWidth size="small" />
                <TextField
                  label="MQTT Topic Prefix"
                  value={form.mqtt_topic_prefix}
                  onChange={(event) => setForm((prev) => ({ ...prev, mqtt_topic_prefix: event.target.value }))}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Location Notes"
                  value={form.location_notes}
                  onChange={(event) => setForm((prev) => ({ ...prev, location_notes: event.target.value }))}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Display Config JSON"
                  value={form.display_config}
                  onChange={(event) => setForm((prev) => ({ ...prev, display_config: event.target.value }))}
                  fullWidth
                  multiline
                  minRows={4}
                  size="small"
                />
              </>
            ) : null}

            <TextField
              select
              label="Active"
              value={form.is_active ? "true" : "false"}
              onChange={(event) => setForm((prev) => ({ ...prev, is_active: event.target.value === "true" }))}
              fullWidth
              size="small"
            >
              <MenuItem value="true">Active</MenuItem>
              <MenuItem value="false">Inactive</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={closeDialog} color="inherit">Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" disabled={saving}>
            {saving ? "Saving..." : dialog.mode === "edit" ? "Update" : "Create"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default OgranizationManagement;
