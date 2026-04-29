import React, { useEffect, useState } from "react";
import { alpha, useTheme } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  Container,
  FormControl,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";

import LoginOutlinedIcon from "@mui/icons-material/LoginOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import PasswordOutlinedIcon from "@mui/icons-material/PasswordOutlined";
import RssFeedOutlinedIcon from "@mui/icons-material/RssFeedOutlined";
import PinOutlinedIcon from "@mui/icons-material/PinOutlined";

import { apiFetch } from "../../utils/api";

const logo = "/favicon.svg";

const Login = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const isDark = theme.palette.mode === "dark";

  const [tab, setTab] = useState("password");
  const [form, setForm] = useState({
    username: "",
    password: "",
    rfidTag: "",
    pin: "",
    stationId: "",
  });

  const [stations, setStations] = useState([]);
  const [loadingStations, setLoadingStations] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // 🔹 Load stations
  useEffect(() => {
    const loadStations = async () => {
      try {
        const res = await apiFetch("/api/auth/stations");
        setStations(res.data || []);
      } catch {
        setStations([]);
      } finally {
        setLoadingStations(false);
      }
    };
    loadStations();
  }, []);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const payload =
        tab === "password"
          ? {
              loginMethod: "password",
              username: form.username,
              password: form.password,
              stationId: form.stationId || null,
            }
          : {
              loginMethod: "rfid",
              rfidTag: form.rfidTag,
              pin: form.pin,
              stationId: form.stationId || null,
            };

      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      navigate("/");
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  // 🔴 Red star for required fields
  const requiredStar = (
    <Box component="span" sx={{ color: theme.palette.error.main }}>
      {" *"}
    </Box>
  );

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "background.default",
        backgroundImage: `radial-gradient(circle at top, ${alpha(
          theme.palette.primary.main,
          isDark ? 0.15 : 0.08
        )}, transparent 40%)`,
      }}
    >
      <Container maxWidth="sm">
        <Card
          sx={{
            p: 4,
            borderRadius: 3,
            border: `1px solid ${theme.palette.primary.main}`,
            boxShadow: `0px 10px 30px ${theme.palette.primary.main}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center", // ensures inner centering
          }}
        >
          <Stack spacing={3} sx={{ width: "100%" }}>
            
            {/* 🔥 LOGO + TITLE (PERFECT CENTER) */}
            <Stack
  spacing={1}
  sx={{
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  }}
>
  <Box
    component="img"
    src={logo}
    alt="logo"
    sx={{
      width: 90,
      height: 90,
      display: "block",      // 🔥 important
      margin: "0 auto",      // 🔥 force horizontal center
    }}
  />

  <Typography
    sx={{
      fontSize: "1.8rem",
      fontWeight: 800,       // 🔥 force bold
      textAlign: "center",
      width: "100%",
      color: theme.palette.primary.main,
    }}
  >
    Smart Pick System
  </Typography>
</Stack>

            {/* 🔥 FULL WIDTH TABS */}
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="fullWidth"
              sx={{
                backgroundColor: alpha(theme.palette.primary.main, 0.08),
                borderRadius: 2,
                p: 0.5,
                "& .MuiTabs-indicator": {
                  display: "none",
                },
              }}
            >
              <Tab
                label="Username"
                value="password"
                sx={{
                  borderRadius: 2,
                  fontWeight: 600,
                  "&.Mui-selected": {
                    backgroundColor: theme.palette.primary.main,
                    color: "#fff",
                  },
                }}
              />
              <Tab
                label="RFID"
                value="rfid"
                sx={{
                  borderRadius: 2,
                  fontWeight: 600,
                  "&.Mui-selected": {
                    backgroundColor: theme.palette.primary.main,
                    color: "#fff",
                  },
                }}
              />
            </Tabs>

            {error && <Alert severity="error">{error}</Alert>}

            {/* 🔥 FORM */}
            <Box component="form" onSubmit={handleSubmit}>
              <Stack spacing={2.5}>
                
                {/* Station (OPTIONAL) */}
                <Box>
                  <Typography fontWeight={600}>
                    Station
                  </Typography>
                  <FormControl fullWidth>
                    <Select
                      value={form.stationId}
                      onChange={handleChange("stationId")}
                      displayEmpty
                      disabled={loadingStations}
                    >
                      <MenuItem value="">
                        <em>Select Station (Optional)</em>
                      </MenuItem>
                      {stations.map((s) => (
                        <MenuItem key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Box>

                {/* PASSWORD LOGIN */}
                {tab === "password" ? (
                  <>
                    <Box>
                      <Typography fontWeight={600}>
                        Username{requiredStar}
                      </Typography>
                      <TextField
                        placeholder="Enter username"
                        value={form.username}
                        onChange={handleChange("username")}
                        fullWidth
                        required
                        InputProps={{
                          startAdornment: <PersonOutlineOutlinedIcon />,
                        }}
                      />
                    </Box>

                    <Box>
                      <Typography fontWeight={600}>
                        Password{requiredStar}
                      </Typography>
                      <TextField
                        placeholder="Enter password"
                        type="password"
                        value={form.password}
                        onChange={handleChange("password")}
                        fullWidth
                        required
                        InputProps={{
                          startAdornment: <PasswordOutlinedIcon />,
                        }}
                      />
                    </Box>
                  </>
                ) : (
                  <>
                    <Box>
                      <Typography fontWeight={600}>
                        RFID Tag{requiredStar}
                      </Typography>
                      <TextField
                        placeholder="Scan or enter RFID"
                        value={form.rfidTag}
                        onChange={handleChange("rfidTag")}
                        fullWidth
                        required
                        InputProps={{
                          startAdornment: <RssFeedOutlinedIcon />,
                        }}
                      />
                    </Box>

                    <Box>
                      <Typography fontWeight={600}>
                        PIN / Password{requiredStar}
                      </Typography>
                      <TextField
                        placeholder="Enter PIN"
                        type="password"
                        value={form.pin}
                        onChange={handleChange("pin")}
                        fullWidth
                        required
                        InputProps={{
                          startAdornment: <PinOutlinedIcon />,
                        }}
                      />
                    </Box>
                  </>
                )}

                {/* BUTTON */}
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  disabled={submitting}
                  startIcon={
                    submitting ? (
                      <CircularProgress size={18} color="inherit" />
                    ) : (
                      <LoginOutlinedIcon />
                    )
                  }
                  sx={{ height: 50 }}
                >
                  {submitting ? "Signing In..." : "Sign In"}
                </Button>
              </Stack>
            </Box>

          </Stack>
        </Card>
      </Container>
    </Box>
  );
};

export default Login;