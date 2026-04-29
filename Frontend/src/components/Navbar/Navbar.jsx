import React, { useState, useEffect } from "react";
import { styled, useTheme } from "@mui/material/styles";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useThemeMode } from "../../context/ThemeContext";
import Box from "@mui/material/Box";
import MuiDrawer from "@mui/material/Drawer";
import MuiAppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Button from "@mui/material/Button";
import LogoutIcon from "@mui/icons-material/Logout";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import List from "@mui/material/List";
import CssBaseline from "@mui/material/CssBaseline";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import MenuOpenRoundedIcon from "@mui/icons-material/MenuOpenRounded";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import useMediaQuery from "@mui/material/useMediaQuery";
import Divider from "@mui/material/Divider";

// ── Icons ──
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import DeviceHubOutlinedIcon from "@mui/icons-material/DeviceHubOutlined";
import MonitorHeartOutlinedIcon from "@mui/icons-material/MonitorHeartOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import SwapHorizOutlinedIcon from "@mui/icons-material/SwapHorizOutlined";
import SummarizeOutlinedIcon from "@mui/icons-material/SummarizeOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutlined";
import PendingActionsOutlinedIcon from "@mui/icons-material/PendingActionsOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import CorporateFareOutlinedIcon from "@mui/icons-material/CorporateFareOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";

const logo = "/favicon.svg";

// ── All pages per role, matching AppLayout.jsx routes exactly ──
const navItemsByRole = {
  plant_manager: [
    {
      text: "Dashboard",
      icon: <DashboardRoundedIcon />,
      path: "/plant-manager/dashboard",
    },
    {
      text: "BOM Approval",
      icon: <CheckCircleOutlineIcon />,
      path: "/plant-manager/bom-approval",
    },
    {
      text: "Organization",
      icon: <CorporateFareOutlinedIcon />,
      path: "/plant-manager/organization-management",
    },
    {
      text: "Reports & Audits",
      icon: <AssessmentOutlinedIcon />,
      path: "/plant-manager/reports-audits",
    },
    {
      text: "System Settings",
      icon: <SettingsOutlinedIcon />,
      path: "/plant-manager/system-settings",
    },
    {
      text: "User Management",
      icon: <ManageAccountsOutlinedIcon />,
      path: "/plant-manager/user-management",
    },
  ],

  production_engineer: [
    {
      text: "Assembly Sequence",
      icon: <AccountTreeOutlinedIcon />,
      path: "/production-engineer/assembly-sequence",
    },
    {
      text: "BOM Management",
      icon: <ExtensionOutlinedIcon />,
      path: "/production-engineer/bom-management",
    },
    {
      text: "Config Rules",
      icon: <TuneOutlinedIcon />,
      path: "/production-engineer/configuration-rules",
    },
    {
      text: "Parts Management",
      icon: <DeviceHubOutlinedIcon />,
      path: "/production-engineer/parts-management",
    },
    {
      text: "Hardware Mapping",
      icon: <FactCheckOutlinedIcon />,
      path: "/production-engineer/hardware-mapping",
    },
  ],

  line_supervisor: [
    {
      text: "Live Dashboard",
      icon: <MonitorHeartOutlinedIcon />,
      path: "/line-supervisor/live-dashboard",
    },
    {
      text: "Error Logs",
      icon: <ErrorOutlineOutlinedIcon />,
      path: "/line-supervisor/error-logs",
    },
    {
      text: "Operator Assignment",
      icon: <GroupOutlinedIcon />,
      path: "/line-supervisor/operator-assignment",
    },
    {
      text: "Override Management",
      icon: <SwapHorizOutlinedIcon />,
      path: "/line-supervisor/override-management",
    },
    {
      text: "Shift Reports",
      icon: <SummarizeOutlinedIcon />,
      path: "/line-supervisor/shift-reports",
    },
    {
      text: "Work Management",
      icon: <AssignmentOutlinedIcon />,
      path: "/line-supervisor/work-management",
    },
  ],

  operator: [
    {
      text: "Pick Execution",
      icon: <PlayCircleOutlineIcon />,
      path: "/operator/pick-execution",
    },
    {
      text: "Override Request",
      icon: <PendingActionsOutlinedIcon />,
      path: "/operator/override-request",
    },
    {
      text: "Session Summary",
      icon: <FactCheckOutlinedIcon />,
      path: "/operator/session-summary",
    },
  ],
};

const drawerWidth = 250;

const openedMixin = (theme) => ({
  width: drawerWidth,
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.enteringScreen,
  }),
  overflowX: "hidden",
});

const closedMixin = (theme) => ({
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  overflowX: "hidden",
  width: `calc(${theme.spacing(7)} + 1px)`,
  [theme.breakpoints.up("sm")]: {
    width: `calc(${theme.spacing(8)} + 1px)`,
  },
});

const DrawerHeader = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: theme.spacing(0, 2),
  ...theme.mixins.toolbar,
}));

const AppBar = styled(MuiAppBar, {
  shouldForwardProp: (prop) => prop !== "open",
})(({ theme, open }) => ({
  zIndex: theme.zIndex.drawer + 1,
  backgroundColor: theme.palette.background.paper,
  boxShadow: "none",
  borderBottom: `1px solid ${
    theme.palette.mode === "dark" ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)"
  }`,
  transition: theme.transitions.create(["width", "margin"], {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  ...(open && {
    marginLeft: drawerWidth,
    width: `calc(100% - ${drawerWidth}px)`,
    transition: theme.transitions.create(["width", "margin"], {
      easing: theme.transitions.easing.sharp,
      duration: theme.transitions.duration.enteringScreen,
    }),
  }),
}));

const Drawer = styled(MuiDrawer, {
  shouldForwardProp: (prop) => prop !== "open",
})(({ theme, open }) => ({
  width: drawerWidth,
  flexShrink: 0,
  whiteSpace: "nowrap",
  boxSizing: "border-box",
  ...(open
    ? {
        ...openedMixin(theme),
        "& .MuiDrawer-paper": {
          ...openedMixin(theme),
          backgroundColor: theme.palette.background.paper,
          color: theme.palette.mode === "dark" ? "#fff" : "#000",
          display: "flex",
          flexDirection: "column",
        },
      }
    : {
        ...closedMixin(theme),
        "& .MuiDrawer-paper": {
          ...closedMixin(theme),
          backgroundColor: theme.palette.background.paper,
          color: theme.palette.mode === "dark" ? "#fff" : "#000",
          display: "flex",
          flexDirection: "column",
        },
      }),
}));

// ── Footer for xs / temporary drawer: Logout + stacked branding ──
function MobileDrawerFooter({ isDark, primaryColor, onLogout }) {
  return (
    <Box sx={{ mt: "auto" }}>
      <Divider
        sx={{ borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)" }}
      />

      {/* Logout button — only in mobile drawer */}
      <Box sx={{ px: 2, pt: 2, pb: 3 }}>
        <Button
          onClick={onLogout}
          variant="outlined"
          startIcon={<LogoutIcon />}
          fullWidth
          sx={{
            color: primaryColor,
            borderColor: primaryColor,
            borderRadius: "30px",
            textTransform: "none",
            px: 3,
            fontWeight: "bold",
            fontSize: "0.9rem",
          }}
        >
          Logout
        </Button>
      </Box>

      {/* Stacked branding */}
      <Box
        sx={{
          px: 2,
          pb: 2,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 0.3,
        }}
      >
        <Box
          component="img"
          src={logo}
          alt="Logo"
          sx={{ width: 26, height: 26, opacity: 0.6, mb: 0.2 }}
        />
        <Typography
          sx={{
            color: isDark ? "#f0ebeb" : "#0000007a",
            fontSize: "0.8rem",
            lineHeight: 1.3,
            textAlign: "center",
            fontWeight: "bold",
          }}
        >
          Developed by
        </Typography>
        <Typography
          sx={{
            color: isDark ? "rgba(255,255,255,0.65)" : primaryColor,
            fontSize: "0.8rem",
            fontWeight: 500,
            lineHeight: 1.3,
            mt: 0.7,
          }}
        >
          © Team Tars-99
        </Typography>
      </Box>
    </Box>
  );
}

// ── Footer for permanent drawer (md/lg/xl): inline branding only, NO logout ──
function DesktopDrawerFooter({ open, isDark, primaryColor }) {
  return (
    <Box sx={{ mt: "auto" }}>
      <Divider
        sx={{ borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)" }}
      />

      {open ? (
        // Drawer expanded → logo + text side by side
        <Box
          sx={{
            px: 2,
            py: 1.5,
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 3.2,
            textAlign: "center",
          }}
        >
          <Box
            component="img"
            src={logo}
            alt="Logo"
            sx={{ width: 30, height: 30, opacity: 0.6, flexShrink: 0 }}
          />
          <Box>
            <Typography
              sx={{
                color: isDark ? "#f0ebeb" : "#0000007a",
                fontSize: "0.8rem",
                lineHeight: 1.3,
                textAlign: "center",
                fontWeight: "bold",
              }}
            >
              Developed by
            </Typography>
            <Typography
              sx={{
                color: isDark ? "rgba(255,255,255,0.65)" : primaryColor,
                fontSize: "0.8rem",
                fontWeight: 500,
                lineHeight: 1.3,
                mt: 0.7,
              }}
            >
              © Team Tars-99
            </Typography>
          </Box>
        </Box>
      ) : (
        // Drawer collapsed → logo icon only, centered
        <Box
          sx={{
            py: 1.5,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Tooltip title="Developed by Team Tars-99" placement="right" arrow>
            <Box
              component="img"
              src={logo}
              alt="Logo"
              sx={{ width: 22, height: 22, opacity: 0.5 }}
            />
          </Tooltip>
        </Box>
      )}
    </Box>
  );
}

function Navbar() {
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, toggleTheme } = useThemeMode();
  const isXLarge = useMediaQuery("(min-width:1200px)");
  const isSmall = useMediaQuery("(max-width:600px)");
  const isMedium = useMediaQuery("(min-width:600px) and (max-width:1200px)");
  const isDark = theme.palette.mode === "dark";
  const primaryColor = theme.palette.primary.main;

  const [open, setOpen] = useState(false);
  const [variant, setVariant] = useState("permanent");
  const [user, setUser] = useState(null);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {}
    }
  }, []);

  const userRole = user?.role || "operator";
  const pages = navItemsByRole[userRole] || navItemsByRole["operator"];

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    navigate("/login");
  };

  useEffect(() => {
    if (isSmall) {
      setVariant("temporary");
      setOpen(false);
    } else if (isXLarge) {
      setVariant("permanent");
      setOpen(true);
    } else if (isMedium) {
      setVariant("permanent");
      setOpen(false);
    }
  }, [isXLarge, isMedium, isSmall]);

  const handleDrawerToggle = () => setOpen((prev) => !prev);

  const renderNavItems = (onItemClick) =>
    pages.map(({ text, icon, path }) => {
      const isActive = location.pathname === path;
      return (
        <ListItem key={text} disablePadding sx={{ display: "block" }}>
          <Tooltip
            title={!open && variant !== "temporary" ? text : ""}
            placement="right"
            arrow
          >
            <ListItemButton
              component={Link}
              to={path}
              onClick={onItemClick}
              sx={{
                justifyContent: open ? "initial" : "center",
                px: variant === "temporary" ? 1 : 2,
                margin: variant === "temporary" ? "10px" : "5px",
                borderRadius: "10px",
                backgroundColor: isDark
                  ? isActive
                    ? "#333"
                    : "transparent"
                  : isActive
                  ? "#e3f2fd"
                  : "transparent",
                color: isDark
                  ? isActive
                    ? "#1976d2"
                    : "#fff"
                  : isActive
                  ? primaryColor
                  : "#535353",
                "&:hover": {
                  backgroundColor: isDark ? "#444" : "#bbdefb",
                },
              }}
            >
              <ListItemIcon
                sx={{
                  justifyContent: "center",
                  minWidth: 0,
                  mr: variant === "temporary" ? 2 : open ? 2 : "auto",
                  color: isDark
                    ? isActive
                      ? "#1976d2"
                      : "#fff"
                    : isActive
                    ? primaryColor
                    : "#535353",
                  "& svg": {
                    fontSize: "1.3rem",
                  },
                }}
              >
                {icon}
              </ListItemIcon>

              <ListItemText
                primary={text}
                sx={{
                  opacity: variant === "temporary" ? 1 : open ? 1 : 0,
                  "& .MuiTypography-root": {
                    fontWeight: 700,
                    fontSize: variant === "temporary" ? "15px" : "0.875rem",
                  },
                }}
              />
            </ListItemButton>
          </Tooltip>
        </ListItem>
      );
    });

  return (
    <Box sx={{ display: "flex" }}>
      <CssBaseline />

      {/* ── AppBar ── */}
      <AppBar position="fixed" open={open && variant === "permanent"}>
        <Toolbar sx={{ justifyContent: "space-between" }}>
          <Box sx={{ display: "flex", alignItems: "center" }}>
            {!open && (
              <>
                <IconButton onClick={handleDrawerToggle} edge="start" sx={{ mr: 2 }}>
                  <MenuOpenRoundedIcon
                    sx={{ fontSize: "30px", color: isDark ? "#fff" : "#1989d9" }}
                  />
                </IconButton>
                <Box
                  component="img"
                  src={logo}
                  alt="Logo"
                  sx={{ width: 32, height: 32, mr: 1 }}
                />
                <Typography
                  variant="h6"
                  noWrap
                  component="div"
                  sx={{ color: isDark ? "#fff" : primaryColor, fontWeight: 700 }}
                >
                  SmartPick AI
                </Typography>
              </>
            )}
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Tooltip title={`Switch to ${mode === "dark" ? "Light" : "Dark"} mode`} arrow>
              <IconButton
                onClick={toggleTheme}
                sx={{ color: isDark ? "#ffffff" : primaryColor }}
              >
                {mode === "dark" ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
              </IconButton>
            </Tooltip>

            <Tooltip title="Notifications" arrow>
              <IconButton sx={{ color: isDark ? "#ffffff" : primaryColor }}>
                <NotificationsNoneOutlinedIcon />
              </IconButton>
            </Tooltip>

            {!isMedium && (
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 700,
                  marginRight: "10px",
                  pl: 2,
                  fontSize: "1rem",
                  color: isDark ? "#fff" : "#7490ab",
                  display: { xs: "none", sm: "flex" },
                }}
              >
                {user ? `Welcome, ${user.username}` : "Welcome, Guest"}
              </Typography>
            )}

            {/* Logout in AppBar — hidden on xs since it lives in the mobile drawer */}
            {!isSmall && (
              <Button
                onClick={handleLogout}
                variant="outlined"
                startIcon={<LogoutIcon />}
                sx={{
                  color: primaryColor,
                  borderColor: primaryColor,
                  borderRadius: "30px",
                  textTransform: "none",
                  px: { xs: 2, sm: 3 },
                  fontWeight: "bold",
                  fontSize: { xs: "0.8rem", sm: "0.9rem" },
                }}
              >
                Logout
              </Button>
            )}
          </Box>
        </Toolbar>
      </AppBar>

      {/* ── Temporary Drawer — xs / mobile only ── */}
      {variant === "temporary" ? (
        <MuiDrawer
          variant="temporary"
          open={open}
          onClose={() => setOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            zIndex: theme.zIndex.drawer + 2,
            "& .MuiDrawer-paper": {
              width: drawerWidth,
              backgroundColor: theme.palette.background.paper,
              color: isDark ? "#ffffff" : "#000000",
              display: "flex",
              flexDirection: "column",
            },
          }}
        >
          <DrawerHeader>
            <Box component="img" src={logo} alt="Logo" sx={{ width: 32, height: 32 }} />
            <Typography
              variant="h6"
              noWrap
              sx={{ color: isDark ? "#ffffff" : primaryColor, fontWeight: 700 }}
            >
              SmartPick AI
            </Typography>
            <IconButton onClick={handleDrawerToggle}>
              <MenuOpenRoundedIcon
                sx={{ fontSize: "30px", color: isDark ? "#fff" : "#495f62" }}
              />
            </IconButton>
          </DrawerHeader>

          <List sx={{ flexGrow: 1, overflowY: "auto" }}>
            {renderNavItems(() => setOpen(false))}
          </List>

          {/* Mobile footer: Logout + stacked branding */}
          <MobileDrawerFooter
            isDark={isDark}
            primaryColor={primaryColor}
            onLogout={() => {
              setOpen(false);
              handleLogout();
            }}
          />
        </MuiDrawer>
      ) : (
        /* ── Permanent Drawer — sm / md / lg / xl ── */
        <Drawer variant="permanent" open={open}>
          <DrawerHeader>
            <Box component="img" src={logo} alt="Logo" sx={{ width: 32, height: 32 }} />
            <Typography
              variant="h6"
              noWrap
              sx={{ color: isDark ? "#fff" : primaryColor, fontWeight: 700 }}
            >
              SmartPick AI
            </Typography>
            <IconButton onClick={handleDrawerToggle}>
              <ChevronLeftIcon sx={{ color: "#aaa" }} />
            </IconButton>
          </DrawerHeader>

          <List sx={{ flexGrow: 1, overflowY: "auto" }}>{renderNavItems(undefined)}</List>

          {/* Desktop footer: inline branding only, no logout button */}
          <DesktopDrawerFooter open={open} isDark={isDark} primaryColor={primaryColor} />
        </Drawer>
      )}
    </Box>
  );
}

export default Navbar;