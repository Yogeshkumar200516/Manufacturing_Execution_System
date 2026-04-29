import React, { useEffect, useMemo, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  Switch,
  TableCell,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import MemoryOutlinedIcon from "@mui/icons-material/MemoryOutlined";
import PrecisionManufacturingOutlinedIcon from "@mui/icons-material/PrecisionManufacturingOutlined";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import AltRouteOutlinedIcon from "@mui/icons-material/AltRouteOutlined";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import ViewInArOutlinedIcon from "@mui/icons-material/ViewInArOutlined";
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

const initialDeviceForm = {
  station_id: "",
  device_type: "",
  device_code: "",
  label: "",
  mqtt_topic: "",
  status: "unknown",
  firmware_version: "",
  config: "{\n  \"channel\": 1\n}",
  calibration_data: "{\n  \"offset\": 0\n}",
  notes: "",
  is_active: true,
};

const initialTrolleyForm = {
  station_id: "",
  code: "",
  name: "",
  rfid_tag: "",
  barcode: "",
  description: "",
  is_mobile: true,
  is_active: true,
};

const initialPalletForm = {
  trolley_id: "",
  pallet_code: "",
  label: "",
  position: 1,
  rfid_tag: "",
  led_device_id: "",
  is_active: true,
};

const initialSlotForm = {
  pallet_id: "",
  slot_code: "",
  slot_label: "",
  slot_position: 1,
  load_sensor_id: "",
  led_device_id: "",
  ir_sensor_id: "",
  capacity: 1,
  is_active: true,
};

const initialMappingForm = {
  slot_id: "",
  part_id: "",
  variant_id: "",
  quantity: 1,
  rfid_expected: "",
  valid_from: "",
  valid_until: "",
  notes: "",
};

const summaryCards = [
  {
    key: "total_devices",
    label: "Hardware Devices",
    description: "Registered hardware endpoints across stations, pallets, and slot verification points.",
    icon: <MemoryOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "online_devices",
    label: "Online Devices",
    description: "Devices currently reporting healthy online connectivity and status.",
    icon: <PrecisionManufacturingOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "total_trolleys",
    label: "Trolleys",
    description: "Configured trolley assets in the material handling hierarchy.",
    icon: <AltRouteOutlinedIcon />,
    color: "#f59e0b",
  },
  {
    key: "total_slots",
    label: "Configured Slots",
    description: "Mapped slots ready for part association and hardware validation.",
    icon: <WidgetsOutlinedIcon />,
    color: "#8b5cf6",
  },
];

const safeJsonParse = (value) => {
  try {
    return JSON.parse(value || "{}");
  } catch (_error) {
    return {};
  }
};

function HardwareMapping() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState({
    summary: {},
    stations: [],
    devices: [],
    hierarchy: [],
    parts: [],
    device_types: [],
    device_statuses: [],
  });
  const [dialogType, setDialogType] = useState("");
  const [editingItem, setEditingItem] = useState(null);
  const [deviceForm, setDeviceForm] = useState(initialDeviceForm);
  const [trolleyForm, setTrolleyForm] = useState(initialTrolleyForm);
  const [palletForm, setPalletForm] = useState(initialPalletForm);
  const [slotForm, setSlotForm] = useState(initialSlotForm);
  const [mappingForm, setMappingForm] = useState(initialMappingForm);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/hardware-mapping");
      setData(
        response.data || {
          summary: {},
          stations: [],
          devices: [],
          hierarchy: [],
          parts: [],
          device_types: [],
          device_statuses: [],
        }
      );
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load hardware mapping data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const ledDevices = useMemo(
    () => (data.devices || []).filter((device) => device.device_type === "led_strip" || device.device_type === "display"),
    [data.devices]
  );
  const loadSensors = useMemo(() => (data.devices || []).filter((device) => device.device_type === "load_sensor"), [data.devices]);
  const irSensors = useMemo(() => (data.devices || []).filter((device) => device.device_type === "ir_sensor"), [data.devices]);

  const openDialog = (type, item = null, context = {}) => {
    setDialogType(type);
    setEditingItem(item);

    if (type === "device") {
      setDeviceForm(
        item
          ? {
              station_id: item.station_id || "",
              device_type: item.device_type || "",
              device_code: item.device_code || "",
              label: item.label || "",
              mqtt_topic: item.mqtt_topic || "",
              status: item.status || "unknown",
              firmware_version: item.firmware_version || "",
              config: JSON.stringify(item.config || { channel: 1 }, null, 2),
              calibration_data: JSON.stringify(item.calibration_data || { offset: 0 }, null, 2),
              notes: item.notes || "",
              is_active: item.is_active ?? true,
            }
          : initialDeviceForm
      );
    }

    if (type === "trolley") {
      setTrolleyForm(
        item
          ? {
              station_id: item.station_id || "",
              code: item.code || "",
              name: item.name || "",
              rfid_tag: item.rfid_tag || "",
              barcode: item.barcode || "",
              description: item.description || "",
              is_mobile: item.is_mobile ?? true,
              is_active: item.is_active ?? true,
            }
          : { ...initialTrolleyForm, station_id: context.station_id || "" }
      );
    }

    if (type === "pallet") {
      setPalletForm(
        item
          ? {
              trolley_id: item.trolley_id || "",
              pallet_code: item.pallet_code || "",
              label: item.label || "",
              position: item.position || 1,
              rfid_tag: item.rfid_tag || "",
              led_device_id: item.led_device_id || "",
              is_active: item.is_active ?? true,
            }
          : { ...initialPalletForm, trolley_id: context.trolley_id || "" }
      );
    }

    if (type === "slot") {
      setSlotForm(
        item
          ? {
              pallet_id: item.pallet_id || "",
              slot_code: item.slot_code || "",
              slot_label: item.slot_label || "",
              slot_position: item.slot_position || 1,
              load_sensor_id: item.load_sensor_id || "",
              led_device_id: item.led_device_id || "",
              ir_sensor_id: item.ir_sensor_id || "",
              capacity: item.capacity || 1,
              is_active: item.is_active ?? true,
            }
          : { ...initialSlotForm, pallet_id: context.pallet_id || "" }
      );
    }

    if (type === "mapping") {
      setMappingForm(
        item?.current_mapping
          ? {
              slot_id: item.id,
              part_id: item.current_mapping.part_id || "",
              variant_id: item.current_mapping.variant_id || "",
              quantity: item.current_mapping.quantity || 1,
              rfid_expected: item.current_mapping.rfid_expected || "",
              valid_from: item.current_mapping.valid_from ? String(item.current_mapping.valid_from).slice(0, 16) : "",
              valid_until: item.current_mapping.valid_until ? String(item.current_mapping.valid_until).slice(0, 16) : "",
              notes: item.current_mapping.notes || "",
            }
          : { ...initialMappingForm, slot_id: item?.id || "" }
      );
    }
  };

  const closeDialog = () => {
    setDialogType("");
    setEditingItem(null);
  };

  const saveDialog = async () => {
    try {
      setSaving(true);

      if (dialogType === "device") {
        const path = editingItem ? `/api/hardware-mapping/devices/${editingItem.id}` : "/api/hardware-mapping/devices";
        const method = editingItem ? "PUT" : "POST";
        await apiFetch(path, {
          method,
          body: JSON.stringify({
            ...deviceForm,
            config: safeJsonParse(deviceForm.config),
            calibration_data: safeJsonParse(deviceForm.calibration_data),
          }),
        });
      }

      if (dialogType === "trolley") {
        const path = editingItem ? `/api/hardware-mapping/trolleys/${editingItem.id}` : "/api/hardware-mapping/trolleys";
        const method = editingItem ? "PUT" : "POST";
        await apiFetch(path, {
          method,
          body: JSON.stringify(trolleyForm),
        });
      }

      if (dialogType === "pallet") {
        const path = editingItem ? `/api/hardware-mapping/pallets/${editingItem.id}` : "/api/hardware-mapping/pallets";
        const method = editingItem ? "PUT" : "POST";
        await apiFetch(path, {
          method,
          body: JSON.stringify({
            ...palletForm,
            position: Number(palletForm.position || 1),
            led_device_id: palletForm.led_device_id || null,
          }),
        });
      }

      if (dialogType === "slot") {
        const path = editingItem ? `/api/hardware-mapping/slots/${editingItem.id}` : "/api/hardware-mapping/slots";
        const method = editingItem ? "PUT" : "POST";
        await apiFetch(path, {
          method,
          body: JSON.stringify({
            ...slotForm,
            slot_position: Number(slotForm.slot_position || 1),
            capacity: Number(slotForm.capacity || 1),
            load_sensor_id: slotForm.load_sensor_id || null,
            led_device_id: slotForm.led_device_id || null,
            ir_sensor_id: slotForm.ir_sensor_id || null,
          }),
        });
      }

      if (dialogType === "mapping") {
        await apiFetch("/api/hardware-mapping/slot-mappings", {
          method: "POST",
          body: JSON.stringify({
            ...mappingForm,
            quantity: Number(mappingForm.quantity || 1),
            variant_id: mappingForm.variant_id || null,
          }),
        });
      }

      setMessage("Configuration saved successfully");
      closeDialog();
      loadData();
    } catch (saveError) {
      setError(saveError.message || "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const currentDialogTitle = {
    device: editingItem ? "Edit Hardware Device" : "Add Hardware Device",
    trolley: editingItem ? "Edit Trolley" : "Add Trolley",
    pallet: editingItem ? "Edit Pallet" : "Add Pallet",
    slot: editingItem ? "Edit Slot" : "Add Slot",
    mapping: "Map Slot to Part",
  }[dialogType];

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Stack direction={{ xs: "column", lg: "row" }} spacing={2.5} justifyContent="space-between" alignItems={{ lg: "center" }}>
        <StandardPageHeader
          icon={<HubOutlinedIcon />}
          title="Hardware Mapping"
          description="Configure the trolley, pallet, and slot hierarchy, register hardware devices, and connect each slot to the correct part and verification equipment with a cleaner responsive layout."
          primary={theme.palette.primary.main}
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button variant="contained" size="large" startIcon={<AddOutlinedIcon />} onClick={() => openDialog("device")}>
            Add Device
          </Button>
          <Button variant="outlined" size="large" startIcon={<AddOutlinedIcon />} onClick={() => openDialog("trolley")}>
            Add Trolley
          </Button>
        </Stack>
      </Stack>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 7 }}>
          <Box sx={{ display: "grid", gap: 2 }}>
            {(data.hierarchy || []).map((trolley, trolleyIndex) => (
              <Box
                key={trolley.id}
                sx={{
                  border: `1.5px solid ${alpha(trolleyIndex % 2 === 0 ? "#2563eb" : "#f59e0b", 0.42)}`,
                  borderRadius: 1,
                  overflow: "hidden",
                  backgroundColor: alpha(trolleyIndex % 2 === 0 ? "#2563eb" : "#f59e0b", 0.03),
                }}
              >
                <Box sx={{ px: 2, py: 1.75, borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.18)}` }}>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ md: "center" }}>
                    <Box>
                      <Typography variant="h6" fontWeight={800}>
                        {trolley.code} {trolley.name ? `• ${trolley.name}` : ""}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {trolley.line_name || "Unassigned line"} • {trolley.station_name || "Unassigned station"}
                      </Typography>
                    </Box>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                      <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => openDialog("trolley", trolley)}>
                        Edit Trolley
                      </Button>
                      <Button size="small" variant="contained" startIcon={<AddOutlinedIcon />} onClick={() => openDialog("pallet", null, { trolley_id: trolley.id })}>
                        Add Pallet
                      </Button>
                    </Stack>
                  </Stack>
                </Box>

                <Box sx={{ p: 2 }}>
                  <Grid container spacing={2}>
                    {(trolley.pallets || []).map((pallet, palletIndex) => (
                      <Grid key={pallet.id} size={{ xs: 12, md: 6 }}>
                        <Box
                          sx={{
                            height: "100%",
                            border: `1.5px solid ${alpha(palletIndex % 2 === 0 ? "#10b981" : "#8b5cf6", 0.4)}`,
                            borderRadius: 1,
                            backgroundColor: alpha(palletIndex % 2 === 0 ? "#10b981" : "#8b5cf6", 0.04),
                            overflow: "hidden",
                          }}
                        >
                          <Box sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.16)}` }}>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between">
                              <Box>
                                <Typography fontWeight={800}>{pallet.pallet_code}</Typography>
                                <Typography variant="body2" color="text.secondary">
                                  Position {pallet.position} {pallet.label ? `• ${pallet.label}` : ""}
                                </Typography>
                              </Box>
                              <Stack direction="row" spacing={1}>
                                <IconButton color="primary" onClick={() => openDialog("pallet", { ...pallet, trolley_id: trolley.id })}>
                                  <EditOutlinedIcon />
                                </IconButton>
                                <Button size="small" variant="outlined" onClick={() => openDialog("slot", null, { pallet_id: pallet.id })}>
                                  Add Slot
                                </Button>
                              </Stack>
                            </Stack>
                          </Box>

                          <Box sx={{ p: 2 }}>
                            <Grid container spacing={1.5}>
                              {(pallet.slots || []).map((slot, slotIndex) => (
                                <Grid key={slot.id} size={{ xs: 12, sm: 6 }}>
                                  <Box
                                    sx={{
                                      height: "100%",
                                      p: 1.5,
                                      border: `1.5px dashed ${alpha(slotIndex % 2 === 0 ? "#2563eb" : "#ec4899", 0.45)}`,
                                      borderRadius: 1,
                                      backgroundColor: alpha(slotIndex % 2 === 0 ? "#2563eb" : "#ec4899", 0.03),
                                    }}
                                  >
                                    <Stack spacing={1}>
                                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                                        <Typography fontWeight={700}>{slot.slot_code}</Typography>
                                        <IconButton size="small" color="primary" onClick={() => openDialog("slot", slot)}>
                                          <EditOutlinedIcon fontSize="small" />
                                        </IconButton>
                                      </Stack>
                                      <Typography variant="body2" color="text.secondary">
                                        {slot.slot_label || "No label"} • Capacity {slot.capacity}
                                      </Typography>
                                      <Stack direction="row" spacing={0.75} flexWrap="wrap">
                                        {slot.hardware?.load_sensor_code ? <Chip size="small" label={`Load ${slot.hardware.load_sensor_code}`} /> : null}
                                        {slot.hardware?.ir_sensor_code ? <Chip size="small" label={`IR ${slot.hardware.ir_sensor_code}`} /> : null}
                                        {slot.hardware?.led_device_code ? <Chip size="small" label={`LED ${slot.hardware.led_device_code}`} /> : null}
                                      </Stack>
                                      <Box sx={{ p: 1.25, borderRadius: 1, backgroundColor: alpha(theme.palette.primary.main, 0.06) }}>
                                        <Typography variant="body2" fontWeight={700}>
                                          {slot.current_mapping ? slot.current_mapping.part_name : "No part mapped"}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                          {slot.current_mapping
                                            ? `${slot.current_mapping.part_number}${slot.current_mapping.variant_code ? ` • ${slot.current_mapping.variant_code}` : ""} • Qty ${slot.current_mapping.quantity}`
                                            : "Use mapping action to attach a part and expected RFID"}
                                        </Typography>
                                      </Box>
                                      <Button size="small" variant="outlined" onClick={() => openDialog("mapping", slot)}>
                                        Map Slot
                                      </Button>
                                    </Stack>
                                  </Box>
                                </Grid>
                              ))}
                              {!pallet.slots?.length ? (
                                <Grid size={{ xs: 12 }}>
                                  <Alert severity="info" variant="outlined">
                                    No slots configured for this pallet yet.
                                  </Alert>
                                </Grid>
                              ) : null}
                            </Grid>
                          </Box>
                        </Box>
                      </Grid>
                    ))}
                    {!trolley.pallets?.length ? (
                      <Grid size={{ xs: 12 }}>
                        <Alert severity="info" variant="outlined">
                          This trolley has no pallets configured yet.
                        </Alert>
                      </Grid>
                    ) : null}
                  </Grid>
                </Box>
              </Box>
            ))}
            {!data.hierarchy?.length ? (
              <Alert severity="info" variant="outlined">
                No trolleys configured yet. Add a trolley to begin building the physical slot map.
              </Alert>
            ) : null}
          </Box>
        </Grid>

        <Grid size={{ xs: 12, xl: 5 }}>
          <StandardTableCard
            title="Hardware Device Registry"
            subtitle="Registered station hardware with status, firmware, and quick edit access."
            theme={theme}
            minWidth={760}
            columns={[
              { key: "device", label: "Device", width: 250 },
              { key: "station", label: "Station", width: 170 },
              { key: "status", label: "Status", width: 130 },
              { key: "firmware", label: "Firmware", width: 120 },
              { key: "actions", label: "Actions", width: 90, align: "right" },
            ]}
            rows={(data.devices || []).map((device) => (
              <TableRow key={device.id} hover>
                <TableCell>
                  <Typography fontWeight={700}>{device.device_code}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {device.device_type} {device.label ? `• ${device.label}` : ""}
                  </Typography>
                </TableCell>
                <TableCell>{device.station_name}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={device.status}
                    color={device.status === "online" ? "success" : device.status === "error" ? "error" : "default"}
                  />
                </TableCell>
                <TableCell>{device.firmware_version || "NA"}</TableCell>
                <TableCell align="right">
                  <IconButton color="primary" onClick={() => openDialog("device", device)}>
                    <EditOutlinedIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            emptyMessage="No hardware devices registered yet."
          />
        </Grid>
      </Grid>

      <Dialog open={Boolean(dialogType)} onClose={closeDialog} fullWidth maxWidth={dialogType === "mapping" ? "sm" : "md"} PaperProps={getDialogPaperProps(theme, dialogType === "mapping" ? 680 : 980)}>
        <StandardDialogTitle title={currentDialogTitle} onClose={closeDialog} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          {dialogType === "device" ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Station" select value={deviceForm.station_id} onChange={(event) => setDeviceForm((prev) => ({ ...prev, station_id: event.target.value }))} fullWidth>
                    {(data.stations || []).map((station) => (
                      <MenuItem key={station.id} value={station.id}>
                        {station.line_name} - {station.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Device Type" select value={deviceForm.device_type} onChange={(event) => setDeviceForm((prev) => ({ ...prev, device_type: event.target.value }))} fullWidth>
                    {(data.device_types || []).map((type) => (
                      <MenuItem key={type} value={type}>
                        {type}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Device Code" value={deviceForm.device_code} onChange={(event) => setDeviceForm((prev) => ({ ...prev, device_code: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Label" value={deviceForm.label} onChange={(event) => setDeviceForm((prev) => ({ ...prev, label: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Status" select value={deviceForm.status} onChange={(event) => setDeviceForm((prev) => ({ ...prev, status: event.target.value }))} fullWidth>
                    {(data.device_statuses || []).map((status) => (
                      <MenuItem key={status} value={status}>
                        {status}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
              <TextField label="MQTT Topic" value={deviceForm.mqtt_topic} onChange={(event) => setDeviceForm((prev) => ({ ...prev, mqtt_topic: event.target.value }))} fullWidth />
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Firmware Version" value={deviceForm.firmware_version} onChange={(event) => setDeviceForm((prev) => ({ ...prev, firmware_version: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <FormControlLabel control={<Switch checked={deviceForm.is_active} onChange={(event) => setDeviceForm((prev) => ({ ...prev, is_active: event.target.checked }))} />} label="Active Device" />
                </Grid>
              </Grid>
              <TextField label="Config JSON" value={deviceForm.config} onChange={(event) => setDeviceForm((prev) => ({ ...prev, config: event.target.value }))} fullWidth multiline minRows={4} />
              <TextField label="Calibration JSON" value={deviceForm.calibration_data} onChange={(event) => setDeviceForm((prev) => ({ ...prev, calibration_data: event.target.value }))} fullWidth multiline minRows={4} />
              <TextField label="Notes" value={deviceForm.notes} onChange={(event) => setDeviceForm((prev) => ({ ...prev, notes: event.target.value }))} fullWidth multiline minRows={2} />
            </Stack>
          ) : null}

          {dialogType === "trolley" ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Station" select value={trolleyForm.station_id} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, station_id: event.target.value }))} fullWidth>
                    {(data.stations || []).map((station) => (
                      <MenuItem key={station.id} value={station.id}>
                        {station.line_name} - {station.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Trolley Code" value={trolleyForm.code} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, code: event.target.value }))} fullWidth />
                </Grid>
              </Grid>
              <TextField label="Name" value={trolleyForm.name} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, name: event.target.value }))} fullWidth />
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="RFID Tag" value={trolleyForm.rfid_tag} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, rfid_tag: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Barcode" value={trolleyForm.barcode} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, barcode: event.target.value }))} fullWidth />
                </Grid>
              </Grid>
              <TextField label="Description" value={trolleyForm.description} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, description: event.target.value }))} fullWidth multiline minRows={3} />
              <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                <FormControlLabel control={<Switch checked={trolleyForm.is_mobile} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, is_mobile: event.target.checked }))} />} label="Mobile Trolley" />
                <FormControlLabel control={<Switch checked={trolleyForm.is_active} onChange={(event) => setTrolleyForm((prev) => ({ ...prev, is_active: event.target.checked }))} />} label="Active" />
              </Stack>
            </Stack>
          ) : null}

          {dialogType === "pallet" ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Trolley" select value={palletForm.trolley_id} onChange={(event) => setPalletForm((prev) => ({ ...prev, trolley_id: event.target.value }))} fullWidth>
                    {(data.hierarchy || []).map((trolley) => (
                      <MenuItem key={trolley.id} value={trolley.id}>
                        {trolley.code} - {trolley.name || trolley.station_name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Pallet Code" value={palletForm.pallet_code} onChange={(event) => setPalletForm((prev) => ({ ...prev, pallet_code: event.target.value }))} fullWidth />
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Label" value={palletForm.label} onChange={(event) => setPalletForm((prev) => ({ ...prev, label: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Position" type="number" value={palletForm.position} onChange={(event) => setPalletForm((prev) => ({ ...prev, position: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="RFID Tag" value={palletForm.rfid_tag} onChange={(event) => setPalletForm((prev) => ({ ...prev, rfid_tag: event.target.value }))} fullWidth />
                </Grid>
              </Grid>
              <TextField label="Pallet LED Device" select value={palletForm.led_device_id} onChange={(event) => setPalletForm((prev) => ({ ...prev, led_device_id: event.target.value }))} fullWidth>
                <MenuItem value="">No Device</MenuItem>
                {ledDevices.map((device) => (
                  <MenuItem key={device.id} value={device.id}>
                    {device.device_code} - {device.label || device.station_name}
                  </MenuItem>
                ))}
              </TextField>
              <FormControlLabel control={<Switch checked={palletForm.is_active} onChange={(event) => setPalletForm((prev) => ({ ...prev, is_active: event.target.checked }))} />} label="Active Pallet" />
            </Stack>
          ) : null}

          {dialogType === "slot" ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Pallet" select value={slotForm.pallet_id} onChange={(event) => setSlotForm((prev) => ({ ...prev, pallet_id: event.target.value }))} fullWidth>
                    {(data.hierarchy || []).flatMap((trolley) =>
                      (trolley.pallets || []).map((pallet) => (
                        <MenuItem key={pallet.id} value={pallet.id}>
                          {trolley.code} / {pallet.pallet_code}
                        </MenuItem>
                      ))
                    )}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Slot Code" value={slotForm.slot_code} onChange={(event) => setSlotForm((prev) => ({ ...prev, slot_code: event.target.value }))} fullWidth />
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Slot Label" value={slotForm.slot_label} onChange={(event) => setSlotForm((prev) => ({ ...prev, slot_label: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Position" type="number" value={slotForm.slot_position} onChange={(event) => setSlotForm((prev) => ({ ...prev, slot_position: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Capacity" type="number" value={slotForm.capacity} onChange={(event) => setSlotForm((prev) => ({ ...prev, capacity: event.target.value }))} fullWidth />
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Load Sensor" select value={slotForm.load_sensor_id} onChange={(event) => setSlotForm((prev) => ({ ...prev, load_sensor_id: event.target.value }))} fullWidth>
                    <MenuItem value="">No Device</MenuItem>
                    {loadSensors.map((device) => (
                      <MenuItem key={device.id} value={device.id}>
                        {device.device_code}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="LED Device" select value={slotForm.led_device_id} onChange={(event) => setSlotForm((prev) => ({ ...prev, led_device_id: event.target.value }))} fullWidth>
                    <MenuItem value="">No Device</MenuItem>
                    {ledDevices.map((device) => (
                      <MenuItem key={device.id} value={device.id}>
                        {device.device_code}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="IR Sensor" select value={slotForm.ir_sensor_id} onChange={(event) => setSlotForm((prev) => ({ ...prev, ir_sensor_id: event.target.value }))} fullWidth>
                    <MenuItem value="">No Device</MenuItem>
                    {irSensors.map((device) => (
                      <MenuItem key={device.id} value={device.id}>
                        {device.device_code}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
              <FormControlLabel control={<Switch checked={slotForm.is_active} onChange={(event) => setSlotForm((prev) => ({ ...prev, is_active: event.target.checked }))} />} label="Active Slot" />
            </Stack>
          ) : null}

          {dialogType === "mapping" ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Alert severity="info" variant="outlined">
                Map the selected slot to the current part and verification identity expected by the sequence builder.
              </Alert>
              <TextField
                label="Part"
                select
                value={mappingForm.part_id}
                onChange={(event) => setMappingForm((prev) => ({ ...prev, part_id: event.target.value, variant_id: "" }))}
                fullWidth
              >
                {(data.parts || []).map((part) => (
                  <MenuItem key={part.id} value={part.id}>
                    {part.part_number} - {part.part_name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Variant"
                select
                value={mappingForm.variant_id}
                onChange={(event) => setMappingForm((prev) => ({ ...prev, variant_id: event.target.value }))}
                fullWidth
                disabled={!mappingForm.part_id}
              >
                <MenuItem value="">Base Part</MenuItem>
                {(data.parts || [])
                  .find((part) => part.id === mappingForm.part_id)
                  ?.variants?.map((variant) => (
                    <MenuItem key={variant.id} value={variant.id}>
                      {variant.variant_code} - {variant.variant_name || "Variant"}
                    </MenuItem>
                  ))}
              </TextField>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Quantity" type="number" value={mappingForm.quantity} onChange={(event) => setMappingForm((prev) => ({ ...prev, quantity: event.target.value }))} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Expected RFID" value={mappingForm.rfid_expected} onChange={(event) => setMappingForm((prev) => ({ ...prev, rfid_expected: event.target.value }))} fullWidth />
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Valid From" type="datetime-local" value={mappingForm.valid_from} onChange={(event) => setMappingForm((prev) => ({ ...prev, valid_from: event.target.value }))} fullWidth InputLabelProps={{ shrink: true }} />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Valid Until" type="datetime-local" value={mappingForm.valid_until} onChange={(event) => setMappingForm((prev) => ({ ...prev, valid_until: event.target.value }))} fullWidth InputLabelProps={{ shrink: true }} />
                </Grid>
              </Grid>
              <TextField label="Notes" value={mappingForm.notes} onChange={(event) => setMappingForm((prev) => ({ ...prev, notes: event.target.value }))} fullWidth multiline minRows={3} />
            </Stack>
          ) : null}
        </DialogContent>
        <StandardDialogActions
          onCancel={closeDialog}
          onConfirm={saveDialog}
          confirmLabel="Save"
          savingLabel={saving ? "Saving..." : "Save"}
          confirmProps={{ disabled: saving }}
        />
      </Dialog>
    </Stack>
  );
}

export default HardwareMapping;
