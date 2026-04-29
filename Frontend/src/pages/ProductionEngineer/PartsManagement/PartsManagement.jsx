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
  Grid,
  IconButton,
  LinearProgress,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import ScaleOutlinedIcon from "@mui/icons-material/ScaleOutlined";
import ViewInArOutlinedIcon from "@mui/icons-material/ViewInArOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, StandardDialogTitle, StandardTableCard, getDialogPaperProps, customScrollbar } from "../../../utils/uiHelpers";

const initialForm = {
  part_number: "",
  part_name: "",
  description: "",
  category: "",
  sub_category: "",
  unit_of_measure: "pcs",
  nominal_weight_g: "",
  weight_tolerance_pct: "5",
  rfid_tag_default: "",
  barcode: "",
  image_url: "",
  cad_reference: "",
  hazardous: false,
  is_active: true,
  metadata: '{ "verification": "combined" }',
  variants: [],
};

const summaryCards = [
  { key: "total_parts", label: "Total Parts", description: "All parts registered in the master catalogue.", icon: <Inventory2OutlinedIcon />, color: "#2563eb" },
  { key: "active_parts", label: "Active Parts", description: "Parts currently active and available for downstream use.", icon: <CategoryOutlinedIcon />, color: "#10b981" },
  { key: "hazardous_parts", label: "Hazardous Parts", description: "Parts marked with hazardous handling requirements.", icon: <ScaleOutlinedIcon />, color: "#ef4444" },
  { key: "total_variants", label: "Variants", description: "All part variants currently maintained in master data.", icon: <ViewInArOutlinedIcon />, color: "#8b5cf6" },
];

const newVariant = () => ({
  variant_code: "",
  variant_name: "",
  nominal_weight_g: "",
  rfid_tag: "",
  barcode: "",
  attributes: '{ "color": "", "size": "" }',
  is_active: true,
});

function PartsManagement() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPart, setEditingPart] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [data, setData] = useState({ parts: [], summary: {} });

  const loadParts = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/parts-management");
      setData(response.data || { parts: [], summary: {} });
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load parts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadParts();
  }, []);

  const parts = useMemo(() => data.parts || [], [data.parts]);

  const openCreateDialog = () => {
    setEditingPart(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  const openEditDialog = (part) => {
    setEditingPart(part);
    setForm({
      part_number: part.part_number || "",
      part_name: part.part_name || "",
      description: part.description || "",
      category: part.category || "",
      sub_category: part.sub_category || "",
      unit_of_measure: part.unit_of_measure || "pcs",
      nominal_weight_g: part.nominal_weight_g || "",
      weight_tolerance_pct: part.weight_tolerance_pct || "5",
      rfid_tag_default: part.rfid_tag_default || "",
      barcode: part.barcode || "",
      image_url: part.image_url || "",
      cad_reference: part.cad_reference || "",
      hazardous: part.hazardous ?? false,
      is_active: part.is_active ?? true,
      metadata: JSON.stringify(part.metadata || { verification: "combined" }, null, 2),
      variants: (part.variants || []).map((variant) => ({
        variant_code: variant.variant_code || "",
        variant_name: variant.variant_name || "",
        nominal_weight_g: variant.nominal_weight_g || "",
        rfid_tag: variant.rfid_tag || "",
        barcode: variant.barcode || "",
        attributes: JSON.stringify(variant.attributes || { color: "", size: "" }, null, 2),
        is_active: variant.is_active ?? true,
      })),
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingPart(null);
    setForm(initialForm);
  };

  const savePart = async () => {
    try {
      setSaving(true);

      const payload = {
        ...form,
        nominal_weight_g: form.nominal_weight_g || null,
        weight_tolerance_pct: form.weight_tolerance_pct || 5,
        metadata: JSON.parse(form.metadata || "{}"),
        variants: form.variants.map((variant) => ({
          ...variant,
          nominal_weight_g: variant.nominal_weight_g || null,
          attributes: JSON.parse(variant.attributes || "{}"),
        })),
      };

      const path = editingPart ? `/api/parts-management/${editingPart.id}` : "/api/parts-management";
      const method = editingPart ? "PUT" : "POST";

      const response = await apiFetch(path, {
        method,
        body: JSON.stringify(payload),
      });

      setMessage(response.message || "Part saved successfully");
      closeDialog();
      loadParts();
    } catch (saveError) {
      setError(saveError.message || "Failed to save part");
    } finally {
      setSaving(false);
    }
  };

  const togglePartStatus = async (part) => {
    try {
      await apiFetch(`/api/parts-management/${part.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !part.is_active }),
      });
      setMessage(`${part.part_name} ${part.is_active ? "deactivated" : "activated"}`);
      loadParts();
    } catch (statusError) {
      setError(statusError.message || "Failed to update part status");
    }
  };

  const updateVariant = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [field]: value } : variant
      ),
    }));
  };

  const addVariant = () => {
    setForm((prev) => ({ ...prev, variants: [...prev.variants, newVariant()] }));
  };

  const removeVariant = (index) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, variantIndex) => variantIndex !== index),
    }));
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between" alignItems={{ md: "center" }}>
        <StandardPageHeader
          icon={<Inventory2OutlinedIcon />}
          title="Parts Management"
          description="Maintain the master catalogue for BOMs, sequences, slot mapping, RFID defaults, and part variants."
          primary={theme.palette.primary.main}
        />
        <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={openCreateDialog}>
          Add Part
        </Button>
      </Stack>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <StandardTableCard
        title="Parts Registry"
        subtitle="Master part data used by BOMs, sequences, and hardware mapping."
        theme={theme}
        minWidth={1080}
        columns={[
          { key: "part", label: "Part", width: 300 },
          { key: "category", label: "Category", width: 160 },
          { key: "verification", label: "Verification Data", width: 180 },
          { key: "weight", label: "Weight", width: 160 },
          { key: "variants", label: "Variants", width: 180 },
          { key: "status", label: "Status", width: 140 },
          { key: "actions", label: "Actions", width: 140, align: "right" },
        ]}
        rows={parts.map((part) => (
                  <TableRow key={part.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Box
                          sx={{
                            width: 56,
                            height: 56,
                            borderRadius: 1.5,
                            overflow: "hidden",
                            flexShrink: 0,
                            backgroundColor: alpha(theme.palette.primary.main, 0.08),
                            display: "grid",
                            placeItems: "center",
                          }}
                        >
                          {part.image_url ? (
                            <Box component="img" src={part.image_url} alt={part.part_name} sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          ) : (
                            <Inventory2OutlinedIcon color="primary" />
                          )}
                        </Box>
                        <Box>
                          <Typography fontWeight={700}>{part.part_name}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {part.part_number}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {part.description || "No description"}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{part.category || "General"}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {part.sub_category || "No sub-category"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">RFID: {part.rfid_tag_default || "Not set"}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Barcode: {part.barcode || "Not set"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{part.nominal_weight_g || "N/A"} g</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Tolerance {part.weight_tolerance_pct || 5}%
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} flexWrap="wrap">
                        {(part.variants || []).length ? (
                          part.variants.map((variant) => <Chip key={variant.id || variant.variant_code} label={variant.variant_code} size="small" variant="outlined" />)
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            No variants
                          </Typography>
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={1}>
                        <Chip
                          label={part.is_active ? "Active" : "Inactive"}
                          size="small"
                          color={part.is_active ? "success" : "default"}
                        />
                        {part.hazardous ? <Chip label="Hazardous" size="small" color="warning" /> : null}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button size="small" variant="outlined" onClick={() => togglePartStatus(part)}>
                          {part.is_active ? "Deactivate" : "Activate"}
                        </Button>
                        <IconButton color="primary" onClick={() => openEditDialog(part)}>
                          <EditOutlinedIcon />
                        </IconButton>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
        emptyMessage="No parts available yet. Create the master data needed for BOMs and sequences."
      />

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="md" PaperProps={getDialogPaperProps(theme, 920)}>
        <StandardDialogTitle title={editingPart ? "Edit Part" : "Create Part"} onClose={closeDialog} />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Part Number" value={form.part_number} onChange={(event) => setForm((prev) => ({ ...prev, part_number: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Part Name" value={form.part_name} onChange={(event) => setForm((prev) => ({ ...prev, part_name: event.target.value }))} fullWidth />
              </Grid>
            </Grid>
            <TextField label="Description" value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} fullWidth multiline minRows={3} />
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Category" value={form.category} onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Sub Category" value={form.sub_category} onChange={(event) => setForm((prev) => ({ ...prev, sub_category: event.target.value }))} fullWidth />
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField label="Unit" value={form.unit_of_measure} onChange={(event) => setForm((prev) => ({ ...prev, unit_of_measure: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField label="Nominal Weight (g)" value={form.nominal_weight_g} onChange={(event) => setForm((prev) => ({ ...prev, nominal_weight_g: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField label="Tolerance %" value={form.weight_tolerance_pct} onChange={(event) => setForm((prev) => ({ ...prev, weight_tolerance_pct: event.target.value }))} fullWidth />
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="RFID Default" value={form.rfid_tag_default} onChange={(event) => setForm((prev) => ({ ...prev, rfid_tag_default: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Barcode" value={form.barcode} onChange={(event) => setForm((prev) => ({ ...prev, barcode: event.target.value }))} fullWidth />
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Image URL" value={form.image_url} onChange={(event) => setForm((prev) => ({ ...prev, image_url: event.target.value }))} fullWidth />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="CAD Reference" value={form.cad_reference} onChange={(event) => setForm((prev) => ({ ...prev, cad_reference: event.target.value }))} fullWidth />
              </Grid>
            </Grid>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={3}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Switch checked={form.hazardous} onChange={(event) => setForm((prev) => ({ ...prev, hazardous: event.target.checked }))} />
                <Typography>Hazardous Part</Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Switch checked={form.is_active} onChange={(event) => setForm((prev) => ({ ...prev, is_active: event.target.checked }))} />
                <Typography>Active</Typography>
              </Stack>
            </Stack>

            <TextField
              label="Metadata JSON"
              value={form.metadata}
              onChange={(event) => setForm((prev) => ({ ...prev, metadata: event.target.value }))}
              fullWidth
              multiline
              minRows={4}
            />

            <Divider />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: "center" }}>
              <Typography variant="h6" fontWeight={700}>
                Part Variants
              </Typography>
              <Button variant="outlined" startIcon={<AddOutlinedIcon />} onClick={addVariant}>
                Add Variant
              </Button>
            </Stack>

            <Stack spacing={2}>
              {form.variants.map((variant, index) => (
                <Card key={`${variant.variant_code}-${index}`} variant="outlined">
                  <CardContent>
                    <Stack spacing={2}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography fontWeight={700}>Variant {index + 1}</Typography>
                        <IconButton color="error" onClick={() => removeVariant(index)}>
                          <DeleteOutlineOutlinedIcon />
                        </IconButton>
                      </Stack>
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField label="Variant Code" value={variant.variant_code} onChange={(event) => updateVariant(index, "variant_code", event.target.value)} fullWidth />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField label="Variant Name" value={variant.variant_name} onChange={(event) => updateVariant(index, "variant_name", event.target.value)} fullWidth />
                        </Grid>
                      </Grid>
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField label="Nominal Weight (g)" value={variant.nominal_weight_g} onChange={(event) => updateVariant(index, "nominal_weight_g", event.target.value)} fullWidth />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField label="Variant RFID" value={variant.rfid_tag} onChange={(event) => updateVariant(index, "rfid_tag", event.target.value)} fullWidth />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField label="Variant Barcode" value={variant.barcode} onChange={(event) => updateVariant(index, "barcode", event.target.value)} fullWidth />
                        </Grid>
                      </Grid>
                      <TextField
                        label="Attributes JSON"
                        value={variant.attributes}
                        onChange={(event) => updateVariant(index, "attributes", event.target.value)}
                        fullWidth
                        multiline
                        minRows={3}
                      />
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Switch checked={variant.is_active} onChange={(event) => updateVariant(index, "is_active", event.target.checked)} />
                        <Typography>Variant Active</Typography>
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button onClick={savePart} variant="contained" disabled={saving}>
            {saving ? "Saving..." : editingPart ? "Update Part" : "Create Part"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default PartsManagement;
