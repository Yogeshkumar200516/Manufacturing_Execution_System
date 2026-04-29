import React, { useEffect, useMemo, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Alert,
  Avatar,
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
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import SensorsOutlinedIcon from "@mui/icons-material/SensorsOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import AddToPhotosIcon from "@mui/icons-material/AddToPhotos";
import { apiFetch } from "../../../utils/api";

// ─── Constants ────────────────────────────────────────────────────────────────

const roleOptions = ["plant_manager", "production_engineer", "line_supervisor", "operator"];
const statusOptions = ["active", "inactive", "suspended"];

const initialForm = {
  employee_id: "",
  username: "",
  email: "",
  password: "",
  full_name: "",
  role: "operator",
  status: "active",
  rfid_tag: "",
  phone: "",
  avatar_url: "",
};

const summaryCards = [
  {
    key: "total_users",
    label: "Total Users",
    icon: <GroupOutlinedIcon />,
    description: "Total number of registered users across all roles in the system.",
    color: "#2196f3",
  },
  {
    key: "active_users",
    label: "Active Users",
    icon: <CheckCircleOutlineOutlinedIcon />,
    description: "Users with an active status who can currently log in.",
    color: "#4caf50",
  },
  {
    key: "operators",
    label: "Operators",
    icon: <ManageAccountsOutlinedIcon />,
    description: "Users assigned the Operator role for shop-floor access.",
    color: "#ff9800",
  },
  {
    key: "rfid_linked",
    label: "RFID Linked",
    icon: <SensorsOutlinedIcon />,
    description: "Users with an RFID tag linked for rapid station-level authentication.",
    color: "#9c27b0",
  },
];

const roleHexMap = {
  plant_manager: "#f44336",
  production_engineer: "#2196f3",
  line_supervisor: "#ff9800",
  operator: "#4caf50",
};

// ─── Sortable column definitions ──────────────────────────────────────────────
// `sortKey` maps to the user object field used for comparison.
// Columns without a sortKey (S.No) are not sortable.
const columns = [
  { label: "S.No",        width: 64,  sortKey: null },
  { label: "User",        width: 300, sortKey: "full_name" },
  { label: "Employee ID", width: 120, sortKey: "employee_id" },
  { label: "Role",        width: 170, sortKey: "role" },
  { label: "Status",      width: 130, sortKey: "status" },
  { label: "RFID",        width: 140, sortKey: "rfid_tag" },
  { label: "Actions",     width: 80,  sortKey: null, align: "center" },
  { label: "Contact",     width: 190, sortKey: "email" },
  { label: "Last Login",  width: 200, sortKey: "last_login_at" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toSentenceCase = (str = "") =>
  str.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const formatLastLogin = (iso) => {
  if (!iso) return "Never";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const timeStr = d
    .toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
    .replace(/am|pm/gi, (m) => m.toUpperCase());
  return `${dd}-${mm}-${yyyy}, ${timeStr}`;
};

/** Injects a 6 px primary-coloured custom scrollbar */
const customScrollbar = (primaryColor) => ({
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": { background: primaryColor, borderRadius: 8 },
  "&::-webkit-scrollbar-thumb:hover": {
    background: primaryColor,
    filter: "brightness(1.25)",
  },
  scrollbarWidth: "thin",
  scrollbarColor: `${primaryColor} transparent`,
});

/**
 * Generic comparator: handles strings, numbers, dates (ISO strings), and nulls.
 * Nulls / empty values always sort to the bottom regardless of direction.
 */
const compareValues = (a, b, key) => {
  const av = a[key] ?? "";
  const bv = b[key] ?? "";

  // Always push nullish values to the bottom
  if (av === "" && bv !== "") return 1;
  if (bv === "" && av !== "") return -1;
  if (av === "" && bv === "") return 0;

  // ISO date strings
  if (key === "last_login_at") {
    return new Date(av) - new Date(bv);
  }

  // Numbers
  if (typeof av === "number" && typeof bv === "number") return av - bv;

  // Strings (case-insensitive)
  return String(av).toLowerCase().localeCompare(String(bv).toLowerCase());
};

// ─── Component ────────────────────────────────────────────────────────────────

function UserManagement() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const primary = theme.palette.primary.main;

  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [error, setError]           = useState("");
  const [message, setMessage]       = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm]             = useState(initialForm);
  const [data, setData]             = useState({ users: [], summary: {} });
  const [page, setPage]             = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // ── Search & Sort state ──────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState("");
  const [sortConfig, setSortConfig]   = useState({ key: null, direction: "asc" });

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/api/user-management");
      setData(response.data || { users: [], summary: {} });
      setError("");
    } catch (fetchError) {
      setError(fetchError.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  // ── Sorting handler: cycles none → asc → desc → none ────────────────────
  const handleSort = (key) => {
    if (!key) return;
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc")  return { key, direction: "desc" };
      // desc → reset (no sort)
      return { key: null, direction: "asc" };
    });
    setPage(0);
  };

  // ── Derived: filter → sort → paginate ───────────────────────────────────
  const allUsers = useMemo(() => data.users || [], [data.users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter((u) =>
      [u.full_name, u.username, u.email, u.employee_id, u.role, u.status, u.rfid_tag, u.phone]
        .some((v) => v && String(v).toLowerCase().includes(q))
    );
  }, [allUsers, searchQuery]);

  const sortedUsers = useMemo(() => {
    if (!sortConfig.key) return filteredUsers;
    const sorted = [...filteredUsers].sort((a, b) =>
      compareValues(a, b, sortConfig.key)
    );
    return sortConfig.direction === "desc" ? sorted.reverse() : sorted;
  }, [filteredUsers, sortConfig]);

  const paginatedUsers = useMemo(
    () => sortedUsers.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [sortedUsers, page, rowsPerPage]
  );

  // ── Dialog helpers ────────────────────────────────────────────────────────
  const openCreateDialog = () => {
    setEditingUser(null);
    setForm(initialForm);
    setDialogOpen(true);
  };

  const openEditDialog = (user) => {
    setEditingUser(user);
    setForm({
      employee_id: user.employee_id || "",
      username:    user.username    || "",
      email:       user.email       || "",
      password:    "",
      full_name:   user.full_name   || "",
      role:        user.role        || "operator",
      status:      user.status      || "active",
      rfid_tag:    user.rfid_tag    || "",
      phone:       user.phone       || "",
      avatar_url:  user.avatar_url  || "",
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingUser(null);
    setForm(initialForm);
  };

  const handleFormChange = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async () => {
    try {
      setSaving(true);
      const path   = editingUser ? `/api/user-management/${editingUser.id}` : "/api/user-management";
      const method = editingUser ? "PUT" : "POST";
      const payload = { ...form, password: form.password || undefined };
      const response = await apiFetch(path, { method, body: JSON.stringify(payload) });
      setMessage(response.message || "User saved successfully");
      closeDialog();
      loadUsers();
    } catch (submitError) {
      setError(submitError.message || "Failed to save user");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusToggle = async (user) => {
    const newStatus = user.status === "active" ? "inactive" : "active";
    try {
      await apiFetch(`/api/user-management/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setMessage(`${user.full_name} marked as ${newStatus}`);
      loadUsers();
    } catch (statusError) {
      setError(statusError.message || "Failed to update user status");
    }
  };

  // ── Tooltip shared props ──────────────────────────────────────────────────
  const tooltipComponentsProps = {
    tooltip: {
      sx: {
        bgcolor: isDark ? "#111111" : "#ffffff",
        color:   isDark ? "#ffffff" : "#111111",
        border:  `1.5px solid ${primary}`,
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

  return (
    <Stack spacing={3} sx={{ width: "100%", minWidth: 0, overflowX: "hidden" }}>
      {/* ── 1. Header ── */}
      <Box>
        <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
          User Management
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 800, fontWeight: 500 }}>
          Create role-based accounts, attach RFID tags, and control secure access across the plant hierarchy.
        </Typography>
        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
          <Button variant="contained" startIcon={<AddToPhotosIcon />} onClick={openCreateDialog}>
            Add User
          </Button>
        </Box>
      </Box>

      {loading  ? <LinearProgress /> : null}
      {error    ? <Alert severity="error"   onClose={() => setError("")}>{error}</Alert>     : null}
      {message  ? <Alert severity="success" onClose={() => setMessage("")}>{message}</Alert> : null}

      {/* ── 2. Summary Cards ── */}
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
                  border: `1.5px solid ${alpha(card.color, 0.55)}`,
                  borderRadius: 1,
                  position: "relative",
                  cursor: "default",
                  transition: "box-shadow 0.2s",
                  "&:hover": { boxShadow: `0 4px 24px ${alpha(card.color, 0.28)}` },
                }}
              >
                <CardContent sx={{ pb: "16px !important" }}>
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
                  <Typography variant="h4" sx={{ color: card.color, fontWeight: 500 }}>
                    {data.summary?.[card.key] ?? 0}
                  </Typography>
                </CardContent>
              </Card>
            </Tooltip>
          </Grid>
        ))}
      </Grid>

      {/* ── 3. Full-width Search Bar ── */}
      <Box sx={{ position: "relative", width: "100%" }}>
        {/* Search icon — always visible on the left */}
        <Box
          sx={{
            position: "absolute",
            left: 20,
            top: "50%",
            transform: "translateY(-50%)",
            display: "flex",
            alignItems: "center",
            pointerEvents: "none",
            zIndex: 1,
            color: primary,
          }}
        >
          <SearchIcon fontSize="small" />
        </Box>

        <TextField
          fullWidth
          size="small"
          placeholder="Search by name, username, email, employee ID, role, status, RFID, or phone…"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(0);
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              borderRadius: 1,
              paddingLeft: "50px",   // space for the search icon
              paddingRight: "36px",  // space for the clear icon
              "& fieldset": { borderColor: primary },
              "&:hover fieldset": { borderColor: primary },
              "&.Mui-focused fieldset": {
                borderColor: primary,
                borderWidth: "1.5px",
              },
            },
            "& .MuiOutlinedInput-input": {
              paddingLeft: 0,
            },
          }}
        />

        {/* Clear icon — visible only when there is text */}
        {searchQuery && (
          <Box
            sx={{
              position: "absolute",
              right: 6,
              top: "50%",
              transform: "translateY(-50%)",
              display: "flex",
              alignItems: "center",
              zIndex: 1,
            }}
          >
            <IconButton
              size="small"
              onClick={() => { setSearchQuery(""); setPage(0); }}
              sx={{ color: "text.secondary", p: 0.5 }}
            >
              <ClearIcon fontSize="small" />
            </IconButton>
          </Box>
        )}
      </Box>

      {/* ── 4. Table ── */}
      <Card
        sx={{
          border: `1.5px solid ${primary}`,
          borderRadius: 1,
          minWidth: 0,
          maxWidth: "100%",
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            width: "100%",
            overflowX: "auto",
            overflowY: "visible",
            ...customScrollbar(primary),
          }}
        >
          <Table sx={{ minWidth: 1100, tableLayout: "fixed" }}>
            <colgroup>
              {columns.map((col) => (
                <col key={col.label} style={{ width: col.width }} />
              ))}
            </colgroup>

            <TableHead>
              <TableRow sx={{ backgroundColor: alpha(primary, isDark ? 0.18 : 0.07) }}>
                {columns.map((col) => (
                  <TableCell
                    key={col.label}
                    align={col.align || "left"}
                    sx={{ fontWeight: 700, whiteSpace: "nowrap", py: 1.25 }}
                    sortDirection={
                      col.sortKey && sortConfig.key === col.sortKey
                        ? sortConfig.direction
                        : false
                    }
                  >
                    {col.sortKey ? (
                      <TableSortLabel
                        active={sortConfig.key === col.sortKey}
                        direction={
                          sortConfig.key === col.sortKey ? sortConfig.direction : "asc"
                        }
                        onClick={() => handleSort(col.sortKey)}
                        sx={{
                          // Always show icon on hover; keep it coloured when active
                          "& .MuiTableSortLabel-icon": {
                            opacity: sortConfig.key === col.sortKey ? 1 : 0,
                            transition: "opacity 0.2s",
                          },
                          "&:hover .MuiTableSortLabel-icon": { opacity: 1 },
                          "&.Mui-active": { color: primary },
                          "&.Mui-active .MuiTableSortLabel-icon": { color: primary },
                        }}
                      >
                        {col.label}
                      </TableSortLabel>
                    ) : (
                      col.label
                    )}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {paginatedUsers.map((user, idx) => {
                const globalIdx   = page * rowsPerPage + idx + 1;
                const isActive    = user.status === "active";
                const roleColor   = roleHexMap[user.role] || primary;
                const statusColor = isActive ? "#4caf50" : "#f44336";

                return (
                  <TableRow key={user.id} hover>
                    {/* S.No */}
                    <TableCell sx={{ color: "text.secondary", fontWeight: 600, textAlign: "center" }}>
                      {globalIdx}
                    </TableCell>

                    {/* User */}
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar
                          src={user.avatar_url || undefined}
                          sx={{ bgcolor: alpha(primary, 0.18), width: 34, height: 34, flexShrink: 0 }}
                        >
                          {user.full_name?.[0] || "U"}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography fontWeight={700} noWrap>{user.full_name}</Typography>
                          <Typography variant="body2" color="text.secondary" noWrap>
                            {user.username}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>

                    {/* Employee ID */}
                    <TableCell>
                      <Typography variant="body2" noWrap>{user.employee_id}</Typography>
                    </TableCell>

                    {/* Role */}
                    <TableCell>
                      <Chip
                        label={toSentenceCase(user.role)}
                        size="small"
                        sx={{
                          fontWeight: 600,
                          fontSize: "0.72rem",
                          color: roleColor,
                          borderColor: alpha(roleColor, 0.55),
                          backgroundColor: alpha(roleColor, 0.1),
                        }}
                        variant="outlined"
                      />
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      <Tooltip
                        title={isActive ? "Click to deactivate" : "Click to activate"}
                        arrow
                        componentsProps={tooltipComponentsProps}
                      >
                        <Chip
                          icon={
                            isActive
                              ? <CheckCircleIcon sx={{ fontSize: "14px !important", color: `${statusColor} !important` }} />
                              : <CancelIcon     sx={{ fontSize: "14px !important", color: `${statusColor} !important` }} />
                          }
                          label={toSentenceCase(user.status)}
                          size="small"
                          onClick={() => handleStatusToggle(user)}
                          sx={{
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: "0.72rem",
                            color: statusColor,
                            borderColor: alpha(statusColor, 0.5),
                            backgroundColor: alpha(statusColor, 0.1),
                            "&:hover": { backgroundColor: alpha(statusColor, 0.2) },
                          }}
                          variant="outlined"
                        />
                      </Tooltip>
                    </TableCell>

                    {/* RFID */}
                    <TableCell>
                      {user.rfid_tag ? (
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <BadgeOutlinedIcon fontSize="small" color="action" />
                          <Typography variant="body2" noWrap>{user.rfid_tag}</Typography>
                        </Stack>
                      ) : (
                        <Typography variant="body2" color="text.secondary">Not linked</Typography>
                      )}
                    </TableCell>

                    {/* Actions */}
                    <TableCell align="center">
                      <IconButton color="primary" size="small" onClick={() => openEditDialog(user)}>
                        <EditOutlinedIcon fontSize="small" />
                      </IconButton>
                    </TableCell>

                    {/* Contact */}
                    <TableCell>
                      <Typography variant="body2" noWrap>{user.email || "No email"}</Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {user.phone || "No phone"}
                      </Typography>
                    </TableCell>

                    {/* Last Login */}
                    <TableCell>
                      <Typography variant="body2" noWrap>
                        {formatLastLogin(user.last_login_at)}
                      </Typography>
                    </TableCell>
                  </TableRow>
                );
              })}

              {!paginatedUsers.length && (
                <TableRow>
                  <TableCell colSpan={9}>
                    <Alert severity="info" variant="outlined">
                      {searchQuery
                        ? `No users match "${searchQuery}". Try a different search term.`
                        : "No users found. Create the first account to begin access provisioning."}
                    </Alert>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>

        {/* Pagination */}
        <TablePagination
          component="div"
          count={sortedUsers.length}
          page={page}
          onPageChange={(_e, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25, 50]}
          sx={{
            borderTop: `1px solid ${alpha(primary, 0.18)}`,
            ".MuiTablePagination-select": { fontWeight: 600 },
          }}
        />
      </Card>

      {/* ── 5. Add / Edit Dialog ── */}
      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            width:    { xs: "95vw", sm: "100%" },
            maxWidth: { xs: "95vw", sm: 600 },
            m:        { xs: "auto", sm: 2 },
            border:   `1.5px solid ${primary}`,
            boxShadow: 
              `0 0 0 1px ${primary}`,
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle
          sx={{ color: "primary.main", fontWeight: 800, fontSize: "1.15rem", pr: 6 }}
        >
          {editingUser ? "Edit User" : "Create User"}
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
            <TextField
              label="Full Name"
              value={form.full_name}
              onChange={handleFormChange("full_name")}
              fullWidth
              size="small"
            />

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Employee ID"
                  value={form.employee_id}
                  onChange={handleFormChange("employee_id")}
                  fullWidth
                  size="small"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Username"
                  value={form.username}
                  onChange={handleFormChange("username")}
                  fullWidth
                  size="small"
                />
              </Grid>
            </Grid>

            <TextField
              label="Email"
              value={form.email}
              onChange={handleFormChange("email")}
              fullWidth
              size="small"
            />

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  label="Role"
                  value={form.role}
                  onChange={handleFormChange("role")}
                  fullWidth
                  size="small"
                >
                  {roleOptions.map((role) => (
                    <MenuItem key={role} value={role}>{toSentenceCase(role)}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  label="Status"
                  value={form.status}
                  onChange={handleFormChange("status")}
                  fullWidth
                  size="small"
                >
                  {statusOptions.map((status) => (
                    <MenuItem key={status} value={status}>{toSentenceCase(status)}</MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            <TextField
              label={editingUser ? "Reset Password (optional)" : "Password"}
              type="password"
              value={form.password}
              onChange={handleFormChange("password")}
              fullWidth
              size="small"
              helperText={
                editingUser
                  ? "Leave blank to keep the current password."
                  : "Used for direct login comparison."
              }
            />

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="RFID Tag"
                  value={form.rfid_tag}
                  onChange={handleFormChange("rfid_tag")}
                  fullWidth
                  size="small"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Phone"
                  value={form.phone}
                  onChange={handleFormChange("phone")}
                  fullWidth
                  size="small"
                />
              </Grid>
            </Grid>

            <TextField
              label="Avatar URL"
              value={form.avatar_url}
              onChange={handleFormChange("avatar_url")}
              fullWidth
              size="small"
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={closeDialog} color="inherit">Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" disabled={saving}>
            {saving ? "Saving…" : editingUser ? "Update User" : "Create User"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default UserManagement;