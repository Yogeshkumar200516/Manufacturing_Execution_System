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
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import PlaylistAddCheckCircleOutlinedIcon from "@mui/icons-material/PlaylistAddCheckCircleOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import BuildCircleOutlinedIcon from "@mui/icons-material/BuildCircleOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, StandardDialogTitle, StandardTableCard, getDialogPaperProps, customScrollbar } from "../../../utils/uiHelpers";

const initialLineItem = {
  part_id: "",
  variant_id: "",
  quantity: 1,
  is_critical: false,
  notes: "",
};

const initialForm = {
  bom_code: "",
  version: "1.0",
  description: "",
  is_active: true,
  effective_from: new Date().toISOString().slice(0, 10),
  effective_until: "",
  product_id: "",
  variant_id: "",
  product_number: "",
  product_name: "",
  product_description: "",
  product_category: "",
  product_image_url: "",
  variant_code: "",
  variant_name: "",
  variant_description: "",
  line_items: [{ ...initialLineItem }],
};

const summaryCards = [
  { key: "total_boms", label: "Total BOMs", description: "All bill of materials versions currently managed.", icon: <Inventory2OutlinedIcon />, color: "#2563eb" },
  { key: "approved_boms", label: "Approved", description: "BOM versions already approved by Plant Manager.", icon: <VerifiedOutlinedIcon />, color: "#10b981" },
  { key: "pending_boms", label: "Pending Approval", description: "BOMs currently submitted and awaiting review.", icon: <AssignmentTurnedInOutlinedIcon />, color: "#f59e0b" },
  { key: "active_boms", label: "Active Versions", description: "BOM versions marked active for production planning.", icon: <PlaylistAddCheckCircleOutlinedIcon />, color: "#8b5cf6" },
];

const stateColorMap = {
  approved: "success",
  pending_approval: "warning",
  rejected: "error",
  draft: "default",
};

const safeMessage = (value, fallback) => value || fallback;

const getStateLabel = (value) =>
  value === "pending_approval" ? "Pending Approval" : value?.replaceAll("_", " ")?.replace(/\b\w/g, (char) => char.toUpperCase()) || "Draft";

function BomManagement() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({ summary: {}, products: [], parts: [], boms: [] });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBom, setEditingBom] = useState(null);
  const [form, setForm] = useState(initialForm);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/bom-management");
      setData(response.data || { summary: {}, products: [], parts: [], boms: [] });
      setError("");
    } catch (fetchError) {
      setError(safeMessage(fetchError.message, "Failed to load BOM management data"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const products = data.products || [];
  const parts = data.parts || [];
  const boms = data.boms || [];

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === form.product_id) || null,
    [products, form.product_id]
  );

  const availableProductVariants = selectedProduct?.variants || [];

  const openCreateDialog = () => {
    setEditingBom(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  const openEditDialog = (bom) => {
    setEditingBom(bom);
    setForm({
      bom_code: bom.bom_code || "",
      version: bom.version || "1.0",
      description: bom.description || "",
      is_active: bom.is_active ?? true,
      effective_from: bom.effective_from ? String(bom.effective_from).slice(0, 10) : "",
      effective_until: bom.effective_until ? String(bom.effective_until).slice(0, 10) : "",
      product_id: bom.product_id || "",
      variant_id: bom.variant_id || "",
      product_number: "",
      product_name: "",
      product_description: "",
      product_category: "",
      product_image_url: "",
      variant_code: "",
      variant_name: "",
      variant_description: "",
      line_items:
        bom.line_items?.map((item) => ({
          part_id: item.part_id || "",
          variant_id: item.variant_id || "",
          quantity: item.quantity || 1,
          is_critical: item.is_critical ?? false,
          notes: item.notes || "",
        })) || [{ ...initialLineItem }],
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingBom(null);
    setForm(initialForm);
  };

  const updateForm = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const updateLineItem = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      line_items: previous.line_items.map((item, lineIndex) =>
        lineIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const addLineItem = () => {
    setForm((previous) => ({
      ...previous,
      line_items: [...previous.line_items, { ...initialLineItem }],
    }));
  };

  const removeLineItem = (index) => {
    setForm((previous) => ({
      ...previous,
      line_items: previous.line_items.filter((_, lineIndex) => lineIndex !== index),
    }));
  };

  const saveBom = async () => {
    try {
      setSaving(true);

      const payload = {
        ...form,
        line_items: form.line_items.map((item, index) => ({
          ...item,
          sequence_no: index + 1,
          quantity: Number(item.quantity || 1),
        })),
      };

      const path = editingBom ? `/api/bom-management/${editingBom.id}` : "/api/bom-management";
      const method = editingBom ? "PUT" : "POST";
      const response = await apiFetch(path, {
        method,
        body: JSON.stringify(payload),
      });

      setMessage(safeMessage(response.message, "BOM saved successfully"));
      closeDialog();
      loadData();
    } catch (saveError) {
      setError(safeMessage(saveError.message, "Failed to save BOM"));
    } finally {
      setSaving(false);
    }
  };

  const submitForApproval = async (bom) => {
    try {
      const response = await apiFetch(`/api/bom-management/${bom.id}/submit`, {
        method: "PATCH",
        body: JSON.stringify({ comment: `Submitted ${bom.bom_code} for Plant Manager approval` }),
      });
      setMessage(safeMessage(response.message, "BOM submitted for approval"));
      loadData();
    } catch (submitError) {
      setError(safeMessage(submitError.message, "Failed to submit BOM for approval"));
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Stack direction={{ xs: "column", lg: "row" }} spacing={2.5} justifyContent="space-between" alignItems={{ lg: "center" }}>
        <StandardPageHeader
          icon={<BuildCircleOutlinedIcon />}
          title="BOM Management"
          description="Create production-ready bill of materials, manage version history, maintain part quantities, and submit each BOM for Plant Manager approval."
          primary={theme.palette.primary.main}
        />
        <Button variant="contained" size="large" startIcon={<AddOutlinedIcon />} onClick={openCreateDialog}>
          Create BOM
        </Button>
      </Stack>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <StandardTableCard
        title="BOM Registry"
        subtitle="Managed BOM versions with product context, approval state, and line-item visibility."
        theme={theme}
        minWidth={1200}
        columns={[
          { key: "bom", label: "BOM", width: 240 },
          { key: "product", label: "Product", width: 230 },
          { key: "window", label: "Effective Window", width: 180 },
          { key: "items", label: "Line Items", width: 240 },
          { key: "state", label: "Approval State", width: 220 },
          { key: "actions", label: "Actions", width: 160, align: "right" },
        ]}
        rows={boms.map((bom) => (
                  <TableRow key={bom.id} hover>
                    <TableCell>
                      <Typography fontWeight={700}>{bom.bom_code}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Version {bom.version}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {bom.description || "No description provided"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography fontWeight={700}>{bom.product?.product_name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {bom.product?.product_number}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {bom.product_variant?.variant_name || bom.product_variant?.variant_code || "Base product"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{bom.effective_from ? String(bom.effective_from).slice(0, 10) : "Immediate"}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Until {bom.effective_until ? String(bom.effective_until).slice(0, 10) : "Open-ended"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography fontWeight={700}>{bom.line_items?.length || 0} items</Typography>
                      <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ mt: 0.5 }}>
                        {bom.line_items?.slice(0, 3).map((item) => (
                          <Chip
                            key={item.id}
                            size="small"
                            variant="outlined"
                            label={`${item.part_number} x${item.quantity}`}
                          />
                        ))}
                        {bom.line_items?.length > 3 ? <Chip size="small" label={`+${bom.line_items.length - 3} more`} /> : null}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={1}>
                        <Chip
                          size="small"
                          label={getStateLabel(bom.workflow_state)}
                          color={stateColorMap[bom.workflow_state] || "default"}
                        />
                        <Typography variant="body2" color="text.secondary">
                          {bom.workflow_comment || "Awaiting engineer action"}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Tooltip title="Edit BOM">
                          <IconButton color="primary" onClick={() => openEditDialog(bom)}>
                            <EditOutlinedIcon />
                          </IconButton>
                        </Tooltip>
                        {bom.workflow_state !== "pending_approval" ? (
                          <Button
                            variant="outlined"
                            startIcon={<SendOutlinedIcon />}
                            onClick={() => submitForApproval(bom)}
                          >
                            Submit
                          </Button>
                        ) : null}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
        emptyMessage="No BOMs created yet. Start by selecting a product or creating one inline from this page."
      />

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="lg" PaperProps={getDialogPaperProps(theme, 1100)}>
        <StandardDialogTitle title={editingBom ? "Update BOM" : "Create BOM"} onClose={closeDialog} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField label="BOM Code" value={form.bom_code} onChange={(event) => updateForm("bom_code", event.target.value)} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField label="Version" value={form.version} onChange={(event) => updateForm("version", event.target.value)} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  label="Effective From"
                  type="date"
                  value={form.effective_from}
                  onChange={(event) => updateForm("effective_from", event.target.value)}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  label="Effective Until"
                  type="date"
                  value={form.effective_until}
                  onChange={(event) => updateForm("effective_until", event.target.value)}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            </Grid>

            <TextField
              label="Description"
              value={form.description}
              onChange={(event) => updateForm("description", event.target.value)}
              fullWidth
              multiline
              minRows={3}
            />

            <Divider />

            <Typography variant="h6" fontWeight={700}>
              Product Selection
            </Typography>

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="Existing Product"
                  select
                  value={form.product_id}
                  onChange={(event) => {
                    updateForm("product_id", event.target.value);
                    updateForm("variant_id", "");
                  }}
                  fullWidth
                  helperText="Pick an existing product or leave blank to create a new product inline."
                >
                  <MenuItem value="">Create New Product</MenuItem>
                  {products.map((product) => (
                    <MenuItem key={product.id} value={product.id}>
                      {product.product_number} - {product.product_name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="Existing Variant"
                  select
                  value={form.variant_id}
                  onChange={(event) => updateForm("variant_id", event.target.value)}
                  fullWidth
                  disabled={!form.product_id || !availableProductVariants.length}
                  helperText={form.product_id ? "Optional: choose an existing variant." : "Select a product first to use existing variants."}
                >
                  <MenuItem value="">No Existing Variant</MenuItem>
                  {availableProductVariants.map((variant) => (
                    <MenuItem key={variant.id} value={variant.id}>
                      {variant.variant_code} - {variant.variant_name || "Unnamed Variant"}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            {!form.product_id ? (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Product Number" value={form.product_number} onChange={(event) => updateForm("product_number", event.target.value)} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Product Name" value={form.product_name} onChange={(event) => updateForm("product_name", event.target.value)} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Product Category" value={form.product_category} onChange={(event) => updateForm("product_category", event.target.value)} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Product Image URL" value={form.product_image_url} onChange={(event) => updateForm("product_image_url", event.target.value)} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField label="Product Description" value={form.product_description} onChange={(event) => updateForm("product_description", event.target.value)} fullWidth />
                </Grid>
              </Grid>
            ) : null}

            {form.product_id && !form.variant_id ? (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="New Variant Code" value={form.variant_code} onChange={(event) => updateForm("variant_code", event.target.value)} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="New Variant Name" value={form.variant_name} onChange={(event) => updateForm("variant_name", event.target.value)} fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField label="Variant Description" value={form.variant_description} onChange={(event) => updateForm("variant_description", event.target.value)} fullWidth />
                </Grid>
              </Grid>
            ) : null}

            <Divider />

            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ md: "center" }}>
              <Typography variant="h6" fontWeight={700}>
                BOM Line Items
              </Typography>
              <Button variant="outlined" startIcon={<AddOutlinedIcon />} onClick={addLineItem}>
                Add Line Item
              </Button>
            </Stack>

            <Stack spacing={2}>
              {form.line_items.map((item, index) => {
                const selectedPart = parts.find((part) => part.id === item.part_id);
                const partVariants = selectedPart?.variants || [];

                return (
                  <Card key={`line-item-${index}`} variant="outlined">
                    <CardContent>
                      <Stack spacing={2}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography fontWeight={700}>Line Item {index + 1}</Typography>
                          {form.line_items.length > 1 ? (
                            <IconButton color="error" onClick={() => removeLineItem(index)}>
                              <DeleteOutlineOutlinedIcon />
                            </IconButton>
                          ) : null}
                        </Stack>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <TextField
                              label="Part"
                              select
                              value={item.part_id}
                              onChange={(event) => updateLineItem(index, "part_id", event.target.value)}
                              fullWidth
                            >
                              {parts.map((part) => (
                                <MenuItem key={part.id} value={part.id}>
                                  {part.part_number} - {part.part_name}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <TextField
                              label="Variant"
                              select
                              value={item.variant_id}
                              onChange={(event) => updateLineItem(index, "variant_id", event.target.value)}
                              fullWidth
                              disabled={!item.part_id || !partVariants.length}
                            >
                              <MenuItem value="">Base Part</MenuItem>
                              {partVariants.map((variant) => (
                                <MenuItem key={variant.id} value={variant.id}>
                                  {variant.variant_code} - {variant.variant_name || "Variant"}
                                </MenuItem>
                              ))}
                            </TextField>
                          </Grid>
                          <Grid size={{ xs: 12, md: 2 }}>
                            <TextField
                              label="Quantity"
                              type="number"
                              value={item.quantity}
                              onChange={(event) => updateLineItem(index, "quantity", event.target.value)}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <FormControlLabel
                              control={
                                <Switch
                                  checked={item.is_critical}
                                  onChange={(event) => updateLineItem(index, "is_critical", event.target.checked)}
                                />
                              }
                              label="Critical Part"
                            />
                          </Grid>
                        </Grid>

                        <TextField
                          label="Line Notes"
                          value={item.notes}
                          onChange={(event) => updateLineItem(index, "notes", event.target.value)}
                          fullWidth
                        />
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })}
            </Stack>

            <FormControlLabel
              control={<Switch checked={form.is_active} onChange={(event) => updateForm("is_active", event.target.checked)} />}
              label="Keep this BOM active after save"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button onClick={saveBom} variant="contained" disabled={saving}>
            {saving ? "Saving..." : editingBom ? "Update BOM" : "Create BOM"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default BomManagement;
