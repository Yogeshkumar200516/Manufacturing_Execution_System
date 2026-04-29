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
  Grid,
  IconButton,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PendingActionsOutlinedIcon from "@mui/icons-material/PendingActionsOutlined";
import TaskAltOutlinedIcon from "@mui/icons-material/TaskAltOutlined";
import HighlightOffOutlinedIcon from "@mui/icons-material/HighlightOffOutlined";
import RuleOutlinedIcon from "@mui/icons-material/RuleOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { apiFetch } from "../../../utils/api";
import { StandardPageHeader, SummaryCardsRow, StandardDialogTitle, getDialogPaperProps, customScrollbar, getTableCardSx } from "../../../utils/uiHelpers";

const summaryCards = [
  { key: "pending_requests", label: "Pending Requests", description: "Override requests awaiting supervisor review.", icon: <PendingActionsOutlinedIcon />, color: "#f59e0b" },
  { key: "approved_requests", label: "Approved", description: "Override requests approved for controlled continuation.", icon: <TaskAltOutlinedIcon />, color: "#10b981" },
  { key: "rejected_requests", label: "Rejected", description: "Requests returned with corrective action guidance.", icon: <HighlightOffOutlinedIcon />, color: "#ef4444" },
  { key: "total_requests", label: "Total Reviews", description: "All override requests reviewed in the available data set.", icon: <RuleOutlinedIcon />, color: "#2563eb" },
];

function OverrideManagement() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState({ requests: [], summary: {} });
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [reviewDialog, setReviewDialog] = useState({ open: false, status: "" });
  const [reviewNotes, setReviewNotes] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/override-management");
      setData(response.data || {});
      setSelectedRequest((previous) => previous || response.data?.requests?.[0] || null);
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load override management data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openReviewDialog = (status) => {
    setReviewDialog({ open: true, status });
    setReviewNotes("");
  };

  const reviewRequest = async () => {
    if (!selectedRequest) return;

    try {
      const response = await apiFetch(`/api/override-management/${selectedRequest.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status: reviewDialog.status, review_notes: reviewNotes }),
      });
      setMessage(response.message || "Override request reviewed");
      setReviewDialog({ open: false, status: "" });
      setReviewNotes("");
      loadData();
    } catch (reviewError) {
      setError(reviewError.message || "Failed to review override request");
    }
  };

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      <StandardPageHeader
        icon={<FactCheckOutlinedIcon />}
        title="Override Management"
        description="Review pending operator override requests, inspect failed pick evidence, and send approvals or rejections back to the station workflow."
        primary={theme.palette.primary.main}
      />

      {loading ? <LinearProgress /> : null}
      {error ? <Alert severity="error" onClose={() => setError("")}>{error}</Alert> : null}
      {message ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      <SummaryCardsRow cards={summaryCards} data={data.summary} theme={theme} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, xl: 4 }}>
          <Card sx={getTableCardSx(theme)}>
            <CardContent>
              <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>Override Queue</Typography>
              <Stack spacing={1.5}>
                {(data.requests || []).map((requestItem) => (
                  <Box
                    key={requestItem.id}
                    onClick={() => setSelectedRequest(requestItem)}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      cursor: "pointer",
                      border: `1px solid ${selectedRequest?.id === requestItem.id ? alpha(theme.palette.primary.main, 0.4) : alpha(theme.palette.divider, 1)}`,
                      backgroundColor: selectedRequest?.id === requestItem.id ? alpha(theme.palette.primary.main, 0.08) : "background.paper",
                    }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography fontWeight={800}>{requestItem.wo_number}</Typography>
                        <Chip size="small" label={requestItem.status} color={requestItem.status === "approved" ? "success" : requestItem.status === "rejected" ? "error" : "warning"} />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {requestItem.requested_by_name} • Step {requestItem.step_no} • {requestItem.station_name}
                      </Typography>
                      <Typography variant="body2">{requestItem.reason}</Typography>
                    </Stack>
                  </Box>
                ))}
                {!data.requests?.length ? <Alert severity="info" variant="outlined">No override requests available.</Alert> : null}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, xl: 8 }}>
          <Card sx={getTableCardSx(theme)}>
            <CardContent>
              {selectedRequest ? (
                <Stack spacing={2.5}>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between">
                    <Box>
                      <Typography variant="h5" fontWeight={800}>{selectedRequest.wo_number}</Typography>
                      <Typography color="text.secondary">
                        Requested by {selectedRequest.requested_by_name} • Session {selectedRequest.session_id}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Chip label={selectedRequest.status} color={selectedRequest.status === "approved" ? "success" : selectedRequest.status === "rejected" ? "error" : "warning"} />
                      <Button variant="contained" color="success" onClick={() => openReviewDialog("approved")}>Approve</Button>
                      <Button variant="outlined" color="error" onClick={() => openReviewDialog("rejected")}>Reject</Button>
                    </Stack>
                  </Stack>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#2563eb", 0.28)}`, backgroundColor: alpha("#2563eb", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Step</Typography>
                        <Typography fontWeight={700}>#{selectedRequest.step_no} {selectedRequest.step_name || "Unnamed step"}</Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#ef4444", 0.28)}`, backgroundColor: alpha("#ef4444", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">Failed Pick Result</Typography>
                        <Typography fontWeight={700}>{selectedRequest.pick_result || "No event linked"}</Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                      <Box sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha("#10b981", 0.28)}`, backgroundColor: alpha("#10b981", 0.08) }}>
                        <Typography variant="body2" color="text.secondary">RFID / Weight</Typography>
                        <Typography fontWeight={700}>{selectedRequest.rfid_scanned || "No RFID"}</Typography>
                        <Typography variant="body2" color="text.secondary">{selectedRequest.actual_weight_g || "No weight"} g</Typography>
                      </Box>
                    </Grid>
                  </Grid>

                  <Box sx={{ p: 2, borderRadius: 2, backgroundColor: alpha(theme.palette.primary.main, 0.05), border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}` }}>
                    <Typography variant="subtitle2" color="text.secondary">Operator Notes</Typography>
                    <Typography sx={{ mt: 0.5 }}>{selectedRequest.notes || "No operator note provided."}</Typography>
                  </Box>

                  <Box sx={{ p: 2, borderRadius: 2, backgroundColor: alpha(theme.palette.secondary.main, 0.05), border: `1px solid ${alpha(theme.palette.secondary.main, 0.12)}` }}>
                    <Typography variant="subtitle2" color="text.secondary">Instruction Context</Typography>
                    <Typography sx={{ mt: 0.5 }}>{selectedRequest.instruction_text || "No instruction text available."}</Typography>
                  </Box>

                  {selectedRequest.review_notes ? (
                    <Alert severity={selectedRequest.status === "approved" ? "success" : "error"}>
                      {selectedRequest.review_notes}
                    </Alert>
                  ) : null}
                </Stack>
              ) : (
                <Alert severity="info" variant="outlined">Select a request from the queue to review it.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={reviewDialog.open} onClose={() => setReviewDialog({ open: false, status: "" })} fullWidth maxWidth="sm" PaperProps={getDialogPaperProps(theme, 640)}>
        <StandardDialogTitle
          title={reviewDialog.status === "approved" ? "Approve Override Request" : "Reject Override Request"}
          onClose={() => setReviewDialog({ open: false, status: "" })}
        />
        <DialogContent dividers sx={{ overflowY: "auto", ...customScrollbar(theme.palette.primary.main) }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">
              {reviewDialog.status === "approved"
                ? "Add approval notes to explain why the operator may proceed."
                : "Add rejection notes so the operator understands what to correct."}
            </Typography>
            <TextField label="Review Notes" value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} fullWidth multiline minRows={4} size="small" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setReviewDialog({ open: false, status: "" })}>Cancel</Button>
          <Button variant="contained" color={reviewDialog.status === "approved" ? "success" : "error"} onClick={reviewRequest}>
            {reviewDialog.status === "approved" ? "Approve" : "Reject"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default OverrideManagement;
