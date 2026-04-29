import React, { useEffect, useMemo, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogContent,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  TableCell,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import WorkOutlineOutlinedIcon from "@mui/icons-material/WorkOutlineOutlined";
import PlayCircleOutlineOutlinedIcon from "@mui/icons-material/PlayCircleOutlineOutlined";
import ChecklistOutlinedIcon from "@mui/icons-material/ChecklistOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import { apiFetch } from "../../../utils/api";
import {
  StandardDialogActions,
  StandardDialogTitle,
  StandardPageHeader,
  StandardTableCard,
  SummaryCardsRow,
  customScrollbar,
  getDialogPaperProps,
} from "../../../utils/uiHelpers";

const initialForm = {
  wo_number: "",
  product_id: "",
  variant_id: "",
  bom_id: "",
  sequence_id: "",
  station_id: "",
  trolley_id: "",
  status: "draft",
  priority: 5,
  target_quantity: 1,
  completed_quantity: 0,
  rejected_quantity: 0,
  shift: "",
  scheduled_start: "",
  scheduled_end: "",
  notes: "",
};

const summaryCards = [
  {
    key: "total_work_orders",
    label: "Total Work Orders",
    description: "All work orders created in the execution planning workspace.",
    icon: <WorkOutlineOutlinedIcon />,
    color: "#2563eb",
  },
  {
    key: "released_work_orders",
    label: "Released",
    description: "Work orders already released to the floor for execution readiness.",
    icon: <SendOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "in_progress_work_orders",
    label: "In Progress",
    description: "Orders currently active on stations and being executed by operators.",
    icon: <PlayCircleOutlineOutlinedIcon />,
    color: "#f59e0b",
  },
  {
    key: "completed_work_orders",
    label: "Completed",
    description: "Orders that have reached planned completion and closure.",
    icon: <ChecklistOutlinedIcon />,
    color: "#8b5cf6",
  },
];

const statusColor = {
  draft: "default",
  released: "info",
  in_progress: "warning",
  paused: "secondary",
  completed: "success",
  cancelled: "error",
  on_hold: "default",
};

function WorkManagement() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingWorkOrder, setEditingWorkOrder] = useState(null);
  const [data, setData] = useState({
    work_orders: [],
    summary: {},
    references: {
      boms: [],
      sequences: [],
      stations: [],
      trolleys: [],
      product_variants: [],
      work_order_statuses: [],
      shift_options: [],
    },
  });
  const [form, setForm] = useState(initialForm);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/work-order-management");
      setData(
        response.data || {
          work_orders: [],
          summary: {},
          references: {
            boms: [],
            sequences: [],
            stations: [],
            trolleys: [],
            product_variants: [],
            work_order_statuses: [],
            shift_options: [],
          },
        }
      );
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load work orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedBom = useMemo(
    () => (data.references?.boms || []).find((bom) => bom.id === form.bom_id) || null,
    [data.references, form.bom_id]
  );

  const matchingSequences = useMemo(
    () => (data.references?.sequences || []).filter((sequence) => !form.bom_id || sequence.bom_id === form.bom_id),
    [data.references, form.bom_id]
  );

  const matchingTrolleys = useMemo(
    () => (data.references?.trolleys || []).filter((trolley) => !form.station_id || trolley.station_id === form.station_id),
    [data.references, form.station_id]
  );

  const matchingVariants = useMemo(() => {
    const productId = selectedBom?.product_id || form.product_id;
    const all = data.references?.product_variants || [];
    if (!productId) return all;
    return all.filter((variant) => variant.product_id === productId);
  }, [data.references, selectedBom, form.product_id]);

  const openCreateDialog = () => {
    setEditingWorkOrder(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  const openEditDialog = (item) => {
    setEditingWorkOrder(item);
    setForm({
      wo_number: item.wo_number || "",
      product_id: item.product_id || "",
      variant_id: item.variant_id || "",
      bom_id: item.bom_id || "",
      sequence_id: item.sequence_id || "",
      station_id: item.station_id || "",
      trolley_id: item.trolley_id || "",
      status: item.status || "draft",
      priority: item.priority || 5,
      target_quantity: item.target_quantity || 1,
      completed_quantity: item.completed_quantity || 0,
      rejected_quantity: item.rejected_quantity || 0,
      shift: item.shift || "",
      scheduled_start: item.scheduled_start ? String(item.scheduled_start).slice(0, 16) : "",
      scheduled_end: item.scheduled_end ? String(item.scheduled_end).slice(0, 16) : "",
      notes: item.notes || "",
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingWorkOrder(null);
    setForm(initialForm);
  };

  const saveWorkOrder = async () => {
    try {
      setSaving(true);
      const path = editingWorkOrder ? `/api/work-order-management/${editingWorkOrder.id}` : "/api/work-order-management";
      const method = editingWorkOrder ? "PUT" : "POST";
      const response = await apiFetch(path, {
        method,
        body: JSON.stringify(form),
      });
      setMessage(response.message || "Work order saved successfully");
      closeDialog();
      loadData();
    } catch (saveError) {
      setError(saveError.message || "Failed to save work order");
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (item, status) => {
    try {
      const response = await apiFetch(`/api/work-order-management/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setMessage(response.message || "Status updated");
      loadData();
    } catch (statusError) {
      setError(statusError.message || "Failed to update status");
    }
  };

  const bulkRelease = async () => {
    try {
      const response = await apiFetch("/api/work-order-management/bulk-release", {
        method: "POST",
        body: JSON.stringify({ ids: selectedIds }),
      });
      setMessage(response.message || "Selected work orders released");
      setSelectedIds([]);
      loadData();
    } catch (bulkError) {
      setError(bulkError.message || "Failed to bulk release work orders");
    }
  };

  const toggleSelected = (id) => {
    setSelectedIds((previous) => (previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id]));
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Stack direction={{ xs: "column", lg: "row" }} spacing={2.5} justifyContent="space-between" alignItems={{ lg: "center" }}>
        <StandardPageHeader
          icon={<AssignmentTurnedInOutlinedIcon />}
          title="Work Order Management"
          description="Create, schedule, release, and track execution-ready work orders linked to BOMs, sequences, stations, and target quantities in one colorful supervisor workspace."
          primary={theme.palette.primary.main}
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button variant="contained" size="large" startIcon={<AddOutlinedIcon />} onClick={openCreateDialog}>
            Create Work Order
          </Button>
          <Button variant="outlined" size="large" startIcon={<SendOutlinedIcon />} disabled={!selectedIds.length} onClick={bulkRelease}>
            Bulk Release
          </Button>
        </Stack>
      </Stack>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <StandardTableCard
        title="Work Order Registry"
        subtitle="Execution work orders with product context, scheduling, progress, and fast release actions."
        theme={theme}
        minWidth={1380}
        columns={[
          { key: "select", label: "", width: 48 },
          { key: "workOrder", label: "Work Order", width: 190 },
          { key: "product", label: "Product & Build", width: 260 },
          { key: "station", label: "Station", width: 180 },
          { key: "schedule", label: "Schedule", width: 220 },
          { key: "progress", label: "Progress", width: 160 },
          { key: "status", label: "Status", width: 170 },
          { key: "actions", label: "Actions", width: 170, align: "right" },
        ]}
        rows={(data.work_orders || []).map((item) => (
          <TableRow key={item.id} hover>
            <TableCell padding="checkbox">
              <Checkbox checked={selectedIds.includes(item.id)} onChange={() => toggleSelected(item.id)} />
            </TableCell>
            <TableCell>
              <Typography fontWeight={800}>{item.wo_number}</Typography>
              <Typography variant="body2" color="text.secondary">
                Priority {item.priority} • Shift {item.shift || "unplanned"}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography fontWeight={700}>{item.product_name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {item.bom_code} • {item.sequence_name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {item.variant_name || item.variant_code || "Base variant"}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography>{item.station_name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {item.station_code} {item.trolley_code ? `• ${item.trolley_code}` : ""}
              </Typography>
            </TableCell>
            <TableCell>
              <Stack direction="row" spacing={1} alignItems="center">
                <ScheduleOutlinedIcon fontSize="small" color="action" />
                <Box>
                  <Typography variant="body2">
                    {item.scheduled_start ? String(item.scheduled_start).slice(0, 16).replace("T", " ") : "Not scheduled"}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    To {item.scheduled_end ? String(item.scheduled_end).slice(0, 16).replace("T", " ") : "open end"}
                  </Typography>
                </Box>
              </Stack>
            </TableCell>
            <TableCell>
              <Typography fontWeight={700}>
                {item.completed_quantity}/{item.target_quantity}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Rejected {item.rejected_quantity} • Assigned {item.active_assignments}
              </Typography>
            </TableCell>
            <TableCell>
              <Stack spacing={0.75}>
                <Chip size="small" label={item.status} color={statusColor[item.status] || "default"} />
                {item.primary_operator_name ? (
                  <Typography variant="body2" color="text.secondary">
                    {item.primary_operator_name}
                  </Typography>
                ) : null}
              </Stack>
            </TableCell>
            <TableCell align="right">
              <Stack direction="row" spacing={1} justifyContent="flex-end">
                <IconButton color="primary" onClick={() => openEditDialog(item)}>
                  <EditOutlinedIcon />
                </IconButton>
                {item.status === "draft" ? (
                  <Button size="small" variant="outlined" onClick={() => updateStatus(item, "released")}>
                    Release
                  </Button>
                ) : null}
                {item.status === "released" ? (
                  <Button size="small" variant="outlined" onClick={() => updateStatus(item, "in_progress")}>
                    Start
                  </Button>
                ) : null}
              </Stack>
            </TableCell>
          </TableRow>
        ))}
        emptyMessage="No work orders created yet."
      />

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="lg" PaperProps={getDialogPaperProps(theme, 1120)}>
        <StandardDialogTitle title={editingWorkOrder ? "Update Work Order" : "Create Work Order"} onClose={closeDialog} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField label="WO Number" value={form.wo_number} onChange={(event) => setForm((prev) => ({ ...prev, wo_number: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="BOM"
                  select
                  value={form.bom_id}
                  onChange={(event) => {
                    const bomId = event.target.value;
                    const bom = (data.references?.boms || []).find((item) => item.id === bomId);
                    setForm((prev) => ({
                      ...prev,
                      bom_id: bomId,
                      product_id: bom?.product_id || "",
                      variant_id: "",
                      sequence_id: "",
                    }));
                  }}
                  fullWidth
                >
                  {(data.references?.boms || []).map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.bom_code} - {item.product_name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Sequence"
                  select
                  value={form.sequence_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, sequence_id: event.target.value }))}
                  fullWidth
                >
                  {matchingSequences.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.sequence_name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Product ID"
                  value={form.product_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, product_id: event.target.value, variant_id: "" }))}
                  fullWidth
                  helperText={selectedBom ? `Linked to: ${selectedBom.product_name}` : "Auto-filled from BOM"}
                  InputProps={{ readOnly: !!selectedBom }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Variant (optional)"
                  select
                  value={form.variant_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, variant_id: event.target.value }))}
                  fullWidth
                  helperText={matchingVariants.length === 0 ? "No variants for this product" : "Select a product variant or leave blank"}
                >
                  <MenuItem value="">No variant (base)</MenuItem>
                  {matchingVariants.map((variant) => (
                    <MenuItem key={variant.id} value={variant.id}>
                      {variant.variant_code}{variant.variant_name ? ` - ${variant.variant_name}` : ""}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Status"
                  select
                  value={form.status}
                  onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}
                  fullWidth
                >
                  {(data.references?.work_order_statuses || []).map((item) => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Station"
                  select
                  value={form.station_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, station_id: event.target.value, trolley_id: "" }))}
                  fullWidth
                >
                  {(data.references?.stations || []).map((station) => (
                    <MenuItem key={station.id} value={station.id}>
                      {station.line_name} - {station.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Trolley"
                  select
                  value={form.trolley_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, trolley_id: event.target.value }))}
                  fullWidth
                >
                  <MenuItem value="">No Trolley</MenuItem>
                  {matchingTrolleys.map((trolley) => (
                    <MenuItem key={trolley.id} value={trolley.id}>
                      {trolley.code} - {trolley.name || "Trolley"}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Shift"
                  select
                  value={form.shift}
                  onChange={(event) => setForm((prev) => ({ ...prev, shift: event.target.value }))}
                  fullWidth
                >
                  <MenuItem value="">No Shift</MenuItem>
                  {(data.references?.shift_options || []).map((shift) => (
                    <MenuItem key={shift} value={shift}>
                      {shift}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField label="Priority" type="number" value={form.priority} onChange={(event) => setForm((prev) => ({ ...prev, priority: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField label="Target Qty" type="number" value={form.target_quantity} onChange={(event) => setForm((prev) => ({ ...prev, target_quantity: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField label="Completed Qty" type="number" value={form.completed_quantity} onChange={(event) => setForm((prev) => ({ ...prev, completed_quantity: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField label="Rejected Qty" type="number" value={form.rejected_quantity} onChange={(event) => setForm((prev) => ({ ...prev, rejected_quantity: event.target.value }))} fullWidth />
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="Scheduled Start"
                  type="datetime-local"
                  value={form.scheduled_start}
                  onChange={(event) => setForm((prev) => ({ ...prev, scheduled_start: event.target.value }))}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="Scheduled End"
                  type="datetime-local"
                  value={form.scheduled_end}
                  onChange={(event) => setForm((prev) => ({ ...prev, scheduled_end: event.target.value }))}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            </Grid>

            <TextField
              label="Notes"
              value={form.notes}
              onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
              fullWidth
              multiline
              minRows={3}
            />
          </Stack>
        </DialogContent>
        <StandardDialogActions
          onCancel={closeDialog}
          onConfirm={saveWorkOrder}
          confirmLabel={editingWorkOrder ? "Update Work Order" : "Create Work Order"}
          savingLabel={saving ? "Saving..." : editingWorkOrder ? "Update Work Order" : "Create Work Order"}
          confirmProps={{ disabled: saving }}
        />
      </Dialog>
    </Stack>
  );
}

export default WorkManagement;
