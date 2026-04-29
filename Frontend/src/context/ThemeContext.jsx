import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

const ThemeModeContext = createContext();

export const useThemeMode = () => useContext(ThemeModeContext);

export const CustomThemeProvider = ({ children }) => {

  const [mode, setMode] = useState(() => {
    const savedMode = localStorage.getItem("themeMode");
    return savedMode ? savedMode : "light";
  });

  useEffect(() => {
    localStorage.setItem("themeMode", mode);
  }, [mode]);

  const toggleTheme = () => {
    setMode((prev) => (prev === "light" ? "dark" : "light"));
  };

  const getDesignTokens = (mode) => ({
    palette: {
      mode,
      ...(mode === "light"
        ? {
            primary:    { main: "#1976d2", light: "#42a5f5", dark: "#1565c0" },
            secondary:  { main: "#ff6b35" },
            background: { default: "#f4f6f8", paper: "#ffffff" },
            text:       { primary: "#1a1a1a", secondary: "#555" },
            divider:    "rgba(0,0,0,0.08)",
            action:     { hover: "rgba(25,118,210,0.08)", selected: "rgba(25,118,210,0.12)" },
          }
        : {
            primary:    { main: "#90caf9", light: "#e3f2fd", dark: "#42a5f5" },
            secondary:  { main: "#ff8a65" },
            background: { default: "#0f172a", paper: "#1e293b" },
            text:       { primary: "#e5e7eb", secondary: "#9ca3af" },
            divider:    "rgba(255,255,255,0.08)",
            action:     { hover: "rgba(144,202,249,0.08)", selected: "rgba(144,202,249,0.16)" },
          }),
    },

    typography: {
      fontFamily: "Inter, sans-serif",
      h6:     { fontWeight: 700 },
      button: { textTransform: "none", fontWeight: 600 },
    },

    shape: { borderRadius: 10 },

    components: {
      // ─── Fix 1: html + body must never be wider than the viewport ───────────
      // CssBaseline injects styles on html/body. Overriding it here ensures
      // no descendant can push the page wider than 100vw.
      MuiCssBaseline: {
        styleOverrides: {
          "html, body, #root": {
            maxWidth: "100%",
            overflowX: "hidden",   // page-level safety net
          },
          // Also reset any rogue box-sizing just in case
          "*, *::before, *::after": {
            boxSizing: "border-box",
          },
        },
      },

      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 8, padding: "8px 16px" },
        },
      },

      // ─── Fix 2: Paper (base of Card, TableContainer, etc.) ──────────────────
      // The original override had NO minWidth/maxWidth constraint, so a Paper
      // whose child (a Table with minWidth:1100) was wider than the viewport
      // would happily grow to match it, causing page overflow.
      // Setting maxWidth:"100%" + minWidth:0 prevents that.
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",   // keep dark-mode gradient suppressed
            // ↓ These two lines are the overflow fix ↓
            maxWidth: "100%",
            minWidth: 0,
            boxShadow:
              mode === "light"
                ? "0 8px 30px rgba(0,0,0,0.08)"
                : "0 8px 30px rgba(0,0,0,0.6)",
          },
        },
      },

      // ─── Fix 3: Card inherits Paper – make sure it also constrains itself ───
      MuiCard: {
        styleOverrides: {
          root: {
            maxWidth: "100%",
            minWidth: 0,
            overflow: "hidden",   // clips the inner scroll box so it never bleeds
          },
        },
      },

      // ─── Fix 4: TableContainer is also a Paper – constrain it too ───────────
      MuiTableContainer: {
        styleOverrides: {
          root: {
            maxWidth: "100%",
            minWidth: 0,
            overflowX: "auto",   // scroll lives HERE, not on the page
          },
        },
      },

      MuiAppBar: {
        styleOverrides: {
          root: { backgroundImage: "none" },
        },
      },
    },
  });

  const theme = useMemo(() => createTheme(getDesignTokens(mode)), [mode]);

  return (
    <ThemeModeContext.Provider value={{ mode, toggleTheme }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
};