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
import ApprovalOutlinedIcon from "@mui/icons-material/ApprovalOutlined";
import PendingActionsOutlinedIcon from "@mui/icons-material/PendingActionsOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import HighlightOffOutlinedIcon from "@mui/icons-material/HighlightOffOutlined";
import ChecklistOutlinedIcon from "@mui/icons-material/ChecklistOutlined";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbDownOutlinedIcon from "@mui/icons-material/ThumbDownOutlined";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { apiFetch } from "../../../utils/api";

const summaryCards = [
  {
    key: "pending_boms",
    label: "Pending Review",
    description: "BOM versions waiting for plant manager review before release.",
    icon: <PendingActionsOutlinedIcon />,
    color: "#f59e0b",
  },
  {
    key: "approved_boms",
    label: "Approved BOMs",
    description: "BOM versions already approved and available for downstream planning.",
    icon: <VerifiedOutlinedIcon />,
    color: "#10b981",
  },
  {
    key: "rejected_boms",
    label: "Rejected / Revision",
    description: "BOM versions returned to engineering for correction or clarification.",
    icon: <HighlightOffOutlinedIcon />,
    color: "#ef4444",
  },
  {
    key: "total_line_items",
    label: "Managed Line Items",
    description: "Total BOM line items currently represented in the review dataset.",
    icon: <ChecklistOutlinedIcon />,
    color: "#2563eb",
  },
];

const stateColorMap = {
  approved: "#16a34a",
  pending_approval: "#f59e0b",
  rejected: "#ef4444",
  draft: "#64748b",
};

const customScrollbar = (primaryColor) => ({
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": { background: primaryColor, borderRadius: 8 },
  "&::-webkit-scrollbar-thumb:hover": { background: primaryColor, filter: "brightness(1.2)" },
  scrollbarWidth: "thin",
  scrollbarColor: `${primaryColor} transparent`,
});

const getStateLabel = (value) =>
  value === "pending_approval"
    ? "Pending Approval"
    : value?.replaceAll("_", " ")?.replace(/\b\w/g, (char) => char.toUpperCase()) || "Draft";

function BomApproval() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const primary = theme.palette.primary.main;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({ summary: {}, boms: [] });
  const [selectedBomId, setSelectedBomId] = useState("");
  const [decisionDialog, setDecisionDialog] = useState({ open: false, type: "" });
  const [decisionComment, setDecisionComment] = useState("");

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

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/bom-approval");
      const nextData = response.data || { summary: {}, boms: [] };
      setData(nextData);
      setSelectedBomId((previous) => previous || nextData.boms?.[0]?.id || "");
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load BOM approval data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedBom = useMemo(
    () => data.boms?.find((bom) => bom.id === selectedBomId) || data.boms?.[0] || null,
    [data.boms, selectedBomId]
  );

  const openDecisionDialog = (type) => {
    setDecisionDialog({ open: true, type });
    setDecisionComment("");
  };

  const closeDecisionDialog = () => {
    setDecisionDialog({ open: false, type: "" });
    setDecisionComment("");
  };

  const handleDecision = async () => {
    if (!selectedBom) return;

    try {
      const isApproval = decisionDialog.type === "approve";
      const path = `/api/bom-approval/${selectedBom.id}/${isApproval ? "approve" : "reject"}`;
      const response = await apiFetch(path, {
        method: "PATCH",
        body: JSON.stringify({ comment: decisionComment }),
      });
      setMessage(response.message || `BOM ${isApproval ? "approved" : "rejected"} successfully`);
      closeDecisionDialog();
      loadData();
    } catch (decisionError) {
      setError(decisionError.message || "Failed to process BOM decision");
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
                  <TableCell key={column.key} align={column.align || "left"} sx={{ fontWeight: 700, whiteSpace: "nowrap", py: 1.25, width: column.width }}>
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
              <ApprovalOutlinedIcon />
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
                BOM Approval
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 860, fontWeight: 500 }}>
                Review submitted BOM versions, validate completeness, and approve or return them for engineering revision before production release.
              </Typography>
            </Box>
          </Stack>

          {selectedBom ? (
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <Button variant="contained" color="success" startIcon={<ThumbUpOutlinedIcon />} onClick={() => openDecisionDialog("approve")}>
                Approve
              </Button>
              <Button variant="outlined" color="error" startIcon={<ThumbDownOutlinedIcon />} onClick={() => openDecisionDialog("reject")}>
                Reject
              </Button>
            </Stack>
          ) : null}
        </Stack>
      </Box>

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <Grid container spacing={2}>
        {summaryCards.map((card) => (
          <Grid key={card.key} size={{ xs: 12, sm: 6, xl: 3 }}>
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
                  border: `1.5px solid ${alpha(card.color, 0.58)}`,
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
                    {data.summary?.[card.key] || 0}
                  </Typography>
                </CardContent>
              </Card>
            </Tooltip>
          </Grid>
        ))}
      </Grid>

      {renderTableCard(
        "Review Queue",
        "All BOMs available for approval, with workflow state and latest reviewer context.",
        [
          { key: "bom", label: "BOM", width: 260 },
          { key: "state", label: "Workflow State", width: 180 },
          { key: "product", label: "Product", width: 240 },
          { key: "submitted", label: "Submitted / Updated", width: 240 },
          { key: "action", label: "Review", width: 100, align: "right" },
        ],
        (data.boms || []).map((bom) => (
          <TableRow
            key={bom.id}
            hover
            selected={selectedBom?.id === bom.id}
            onClick={() => setSelectedBomId(bom.id)}
            sx={{ cursor: "pointer" }}
          >
            <TableCell>
              <Typography fontWeight={700}>{bom.bom_code}</Typography>
              <Typography variant="body2" color="text.secondary">
                Version {bom.version}
              </Typography>
            </TableCell>
            <TableCell>
              <Chip
                size="small"
                label={getStateLabel(bom.workflow_state)}
                sx={{
                  color: stateColorMap[bom.workflow_state] || "#64748b",
                  borderColor: alpha(stateColorMap[bom.workflow_state] || "#64748b", 0.35),
                  backgroundColor: alpha(stateColorMap[bom.workflow_state] || "#64748b", 0.1),
                }}
                variant="outlined"
              />
            </TableCell>
            <TableCell>
              <Typography variant="body2">{bom.product_name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {bom.variant_name ? `${bom.variant_name} • ${bom.product_number}` : bom.product_number}
              </Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{bom.created_by_name || "Unknown"}</Typography>
              <Typography variant="body2" color="text.secondary">
                {(bom.workflow_updated_at ? String(bom.workflow_updated_at) : String(bom.created_at)).slice(0, 16).replace("T", " ")}
              </Typography>
            </TableCell>
            <TableCell align="right">
              <Button size="small" variant="outlined" onClick={() => setSelectedBomId(bom.id)}>
                Open
              </Button>
            </TableCell>
          </TableRow>
        )),
        "No BOMs available for review yet."
      )}

      {selectedBom ? (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <Card sx={tableCardSx}>
              <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
                <Stack spacing={2.5}>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ md: "flex-start" }}>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <RateReviewOutlinedIcon sx={{ color: "primary.main" }} />
                        <Typography variant="h5" fontWeight={800}>
                          {selectedBom.bom_code}
                        </Typography>
                        <Chip size="small" label={`Version ${selectedBom.version}`} variant="outlined" />
                      </Stack>
                      <Typography color="text.secondary" sx={{ mt: 1 }}>
                        {selectedBom.product_number} • {selectedBom.product_name} {selectedBom.variant_code ? `• ${selectedBom.variant_code}` : ""}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={1}>
                      <Chip
                        size="small"
                        label={getStateLabel(selectedBom.workflow_state)}
                        sx={{
                          color: stateColorMap[selectedBom.workflow_state] || "#64748b",
                          borderColor: alpha(stateColorMap[selectedBom.workflow_state] || "#64748b", 0.35),
                          backgroundColor: alpha(stateColorMap[selectedBom.workflow_state] || "#64748b", 0.1),
                        }}
                        variant="outlined"
                      />
                      <Chip
                        size="small"
                        label={selectedBom.is_active ? "Active" : "Inactive"}
                        sx={{
                          color: selectedBom.is_active ? "#16a34a" : "#64748b",
                          borderColor: alpha(selectedBom.is_active ? "#16a34a" : "#64748b", 0.35),
                          backgroundColor: alpha(selectedBom.is_active ? "#16a34a" : "#64748b", 0.1),
                        }}
                        variant="outlined"
                      />
                    </Stack>
                  </Stack>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#2563eb", 0.28)}`, backgroundColor: alpha("#2563eb", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Created By</Typography>
                        <Typography fontWeight={700}>{selectedBom.created_by_name || "Unknown"}</Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#10b981", 0.28)}`, backgroundColor: alpha("#10b981", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Effective From</Typography>
                        <Typography fontWeight={700}>{selectedBom.effective_from ? String(selectedBom.effective_from).slice(0, 10) : "Immediate"}</Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#8b5cf6", 0.28)}`, backgroundColor: alpha("#8b5cf6", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Effective Until</Typography>
                        <Typography fontWeight={700}>{selectedBom.effective_until ? String(selectedBom.effective_until).slice(0, 10) : "Open Ended"}</Typography>
                      </Box>
                    </Grid>
                  </Grid>

                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 1.5,
                      backgroundColor: alpha(primary, 0.04),
                      border: `1px solid ${alpha(primary, 0.14)}`,
                    }}
                  >
                    <Typography variant="subtitle2" color="text.secondary">
                      Engineer Notes
                    </Typography>
                    <Typography sx={{ mt: 0.5 }}>{selectedBom.description || "No BOM description provided."}</Typography>
                  </Box>

                  {renderTableCard(
                    "BOM Line Items",
                    "Detailed line items for the selected BOM version.",
                    [
                      { key: "sequence", label: "Sequence", width: 110 },
                      { key: "part", label: "Part", width: 260 },
                      { key: "variant", label: "Variant", width: 160 },
                      { key: "quantity", label: "Quantity", width: 110 },
                      { key: "critical", label: "Critical", width: 120 },
                      { key: "notes", label: "Notes", width: 240 },
                    ],
                    (selectedBom.line_items || []).map((item) => (
                      <TableRow key={item.id} hover>
                        <TableCell>#{item.sequence_no}</TableCell>
                        <TableCell>
                          <Typography fontWeight={700}>{item.part_name}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {item.part_number}
                          </Typography>
                        </TableCell>
                        <TableCell>{item.variant_code || "Base Part"}</TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell>
                          {item.is_critical ? (
                            <Chip
                              size="small"
                              label="Critical"
                              sx={{
                                color: "#f59e0b",
                                borderColor: alpha("#f59e0b", 0.35),
                                backgroundColor: alpha("#f59e0b", 0.1),
                              }}
                              variant="outlined"
                            />
                          ) : (
                            "No"
                          )}
                        </TableCell>
                        <TableCell>{item.notes || "None"}</TableCell>
                      </TableRow>
                    )),
                    "No line items found for this BOM."
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      ) : (
        <Alert severity="info" variant="outlined">
          Select a BOM from the review queue to inspect the details.
        </Alert>
      )}

      <Dialog
        open={decisionDialog.open}
        onClose={closeDecisionDialog}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            width: { xs: "95vw", sm: "100%" },
            maxWidth: { xs: "95vw", sm: 640 },
            m: { xs: "auto", sm: 2 },
            border: `1.5px solid ${primary}`,
            boxShadow: `0 0 0 1px ${primary}`,
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle sx={{ color: "primary.main", fontWeight: 800, fontSize: "1.15rem", pr: 6 }}>
          {decisionDialog.type === "approve" ? "Approve BOM" : "Reject BOM"}
          <IconButton
            onClick={closeDecisionDialog}
            size="small"
            sx={{ position: "absolute", top: 12, right: 12, color: "text.secondary" }}
          >
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(primary) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">
              {decisionDialog.type === "approve"
                ? "Add a short approval note for production traceability."
                : "Add a rejection reason so the Production Engineer can revise this BOM."}
            </Typography>
            <TextField
              label="Comment"
              value={decisionComment}
              onChange={(event) => setDecisionComment(event.target.value)}
              fullWidth
              multiline
              minRows={4}
              size="small"
              placeholder={
                decisionDialog.type === "approve"
                  ? "Approved for release to production planning"
                  : "Please revise the critical line item quantities and notes"
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={closeDecisionDialog} color="inherit">Cancel</Button>
          <Button onClick={handleDecision} variant="contained" color={decisionDialog.type === "approve" ? "success" : "error"}>
            {decisionDialog.type === "approve" ? "Approve BOM" : "Reject BOM"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default BomApproval;
