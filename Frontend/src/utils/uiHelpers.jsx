import React from "react";
import { alpha } from "@mui/material/styles";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";

export const customScrollbar = (primaryColor) => ({
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
  "&::-webkit-scrollbar-thumb": { background: primaryColor, borderRadius: 8 },
  "&::-webkit-scrollbar-thumb:hover": { background: primaryColor, filter: "brightness(1.2)" },
  scrollbarWidth: "thin",
  scrollbarColor: `${primaryColor} transparent`,
});

export const getTooltipComponentsProps = (theme) => {
  const primary = theme.palette.primary.main;
  const isDark = theme.palette.mode === "dark";

  return {
    tooltip: {
      sx: {
        bgcolor: isDark ? "#111111" : "#ffffff",
        color: isDark ? "#ffffff" : "#111111",
        border: `1.5px solid ${primary}`,
        borderRadius: 1.5,
        boxShadow: `0 4px 20px ${alpha(primary, 0.22)}`,
        maxWidth: 280,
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
};

export const getTableCardSx = (theme) => ({
  border: `1.5px solid ${theme.palette.primary.main}`,
  borderRadius: 1,
  minWidth: 0,
  maxWidth: "100%",
  overflow: "hidden",
});

export const getDialogPaperProps = (theme, maxWidth = 760) => ({
  sx: {
    width: { xs: "95vw", sm: "100%" },
    maxWidth: { xs: "95vw", sm: maxWidth },
    m: { xs: "auto", sm: 2 },
    border: `1.5px solid ${theme.palette.primary.main}`,
    boxShadow: `0 0 0 1px ${theme.palette.primary.main}`,
    borderRadius: 3,
  },
});

export function StandardPageHeader({ icon, title, description, primary }) {
  return (
    <Box>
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
          {icon}
        </Box>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: "bold", color: primary }}>
            {title}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 900, fontWeight: 500 }}>
            {description}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}

export function SummaryCardsRow({ cards, data, theme }) {
  const tooltipComponentsProps = getTooltipComponentsProps(theme);

  return (
    <Grid container spacing={2}>
      {cards.map((card) => (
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
                  {data?.[card.key] || 0}{card.suffix || ""}
                </Typography>
              </CardContent>
            </Card>
          </Tooltip>
        </Grid>
      ))}
    </Grid>
  );
}

export function StandardTableCard({ title, subtitle, columns, rows, emptyMessage, theme, minWidth = 980 }) {
  const primary = theme.palette.primary.main;
  const isDark = theme.palette.mode === "dark";

  return (
    <Card sx={getTableCardSx(theme)}>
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
          <Table sx={{ minWidth, tableLayout: "fixed" }}>
            <TableHead>
              <TableRow sx={{ backgroundColor: alpha(primary, isDark ? 0.18 : 0.07) }}>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    align={column.align || "left"}
                    sx={{ fontWeight: 700, whiteSpace: "nowrap", py: 1.25, width: column.width }}
                  >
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
}

export function StandardDialogTitle({ title, onClose }) {
  return (
    <DialogTitle sx={{ color: "primary.main", fontWeight: 800, fontSize: "1.15rem", pr: 6 }}>
      {title}
      <IconButton
        onClick={onClose}
        size="small"
        sx={{ position: "absolute", top: 12, right: 12, color: "text.secondary" }}
      >
        <CloseOutlinedIcon fontSize="small" />
      </IconButton>
    </DialogTitle>
  );
}

export function StandardDialogActions({ onCancel, confirmLabel, onConfirm, confirmProps, savingLabel }) {
  return (
    <Stack direction="row" spacing={1} sx={{ px: 3, py: 2, justifyContent: "flex-end" }}>
      <Button onClick={onCancel} color="inherit">Cancel</Button>
      <Button onClick={onConfirm} variant="contained" {...(confirmProps || {})}>
        {savingLabel || confirmLabel}
      </Button>
    </Stack>
  );
}
