import { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Tabs,
  Tab,
  Paper,
  Chip,
  Button,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import LoadingCard from "../components/common/LoadingCard.jsx";
import { useNavigate } from "react-router-dom";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import CloseIcon from "@mui/icons-material/Close";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WhatshotIcon from "@mui/icons-material/Whatshot";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import TimelineIcon from "@mui/icons-material/Timeline";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import CalculateIcon from "@mui/icons-material/Calculate";
import { usePlayerValueRankings } from "../hooks/useAnalytics.js";
import { analyticsApi } from "../api/index.js";
import DataTable from "../components/common/DataTable.jsx";
import PageHeader from "../components/common/PageHeader.jsx";
import { getPlayerDisplayName } from "../utils/playerHelpers.js";

const ROLES = ["all", "batters", "bowlers", "all-rounders"];

function PlayerValueRankings() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const isXs = useMediaQuery(theme.breakpoints.down("sm"));
  const [tab, setTab] = useState(0);
  const [params, setParams] = useState({ page: 1, limit: 50 });
  const [isExporting, setIsExporting] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [alertState, setAlertState] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const role = ROLES[tab];
  const { data, isLoading, isError, refetch } = usePlayerValueRankings({
    role,
    ...params,
  });

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const res = await analyticsApi.getPlayerValueRankings({
        role,
        page: 1,
        limit: 2000,
      });

      const playersToExport = res?.players || [];
      if (playersToExport.length === 0) {
        setAlertState({
          open: true,
          message: "No data available to export.",
          severity: "warning",
        });
        return;
      }

      const csvHeaders = [
        "Rank",
        "Player Name",
        "Role",
        "Batting Value Score",
        "Bowling Value Score",
        "Consistency Score",
        "Normalized Value Score",
      ];

      const csvRows = playersToExport.map((row) => {
        const displayScore = Math.round(row.lifetimeValueScore);
        return [
          row.rank,
          `"${getPlayerDisplayName(row.player).replace(/"/g, '""')}"`,
          `"${row.player.role}"`,
          Math.round(row.battingValueScore),
          Math.round(row.bowlingValueScore),
          Math.round(row.consistencyScore || 0),
          displayScore,
        ].join(",");
      });

      const csvContent = [csvHeaders.join(","), ...csvRows].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `IPL_Player_Value_Rankings_${role.toUpperCase()}.csv`,
      );
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Export failed:", error);
      setAlertState({
        open: true,
        message: "Failed to export rankings. Please try again.",
        severity: "error",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const columns = [
    {
      id: "rank",
      label: "Rank",
      align: "center",
      headerAlign: "center",
      render: (val) => {
        let rankColor = "text.primary";
        let rankBg = "transparent";
        if (val === 1) {
          rankColor = "#FFE000";
          rankBg = "rgba(255, 224, 0, 0.15)";
        } else if (val === 2) {
          rankColor = "#C0C0C0";
          rankBg = "rgba(192, 192, 192, 0.15)";
        } else if (val === 3) {
          rankColor = "#CD7F32";
          rankBg = "rgba(205, 127, 50, 0.15)";
        }
        return (
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 32,
              height: 32,
              borderRadius: "50%",
              bgcolor: rankBg,
              color: rankColor,
              fontWeight: 800,
            }}
          >
            {val}
          </Box>
        );
      },
    },
    {
      id: "player",
      label: "Player",
      align: "center",
      headerAlign: "center",
      render: (_, row) => (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Typography variant="body2" fontWeight={750} color="text.primary">
            {getPlayerDisplayName(row.player)}
          </Typography>
          <Chip
            label={row.player.role}
            size="small"
            sx={{
              fontSize: "0.65rem",
              height: 16,
              mt: 0.5,
              fontWeight: 700,
              bgcolor: "action.hover",
              color: "text.secondary",
            }}
          />
        </Box>
      ),
    },
    {
      id: "bat",
      label: isXs ? "Batting" : "Batting Value",
      align: "center",
      headerAlign: "center",
      render: (_, row) => (
        <Typography variant="body2" fontWeight={600} color="text.secondary">
          {Math.round(row.battingValueScore)}
        </Typography>
      ),
    },
    {
      id: "bowl",
      label: isXs ? "Bowling" : "Bowling Value",
      align: "center",
      headerAlign: "center",
      render: (_, row) => (
        <Typography variant="body2" fontWeight={600} color="text.secondary">
          {Math.round(row.bowlingValueScore)}
        </Typography>
      ),
    },
    {
      id: "consistency",
      label: isXs ? "Consist." : "Consistency",
      align: "center",
      headerAlign: "center",
      render: (_, row) => (
        <Typography variant="body2" fontWeight={600} color="text.secondary">
          {Math.round(row.consistencyScore || 0)}
        </Typography>
      ),
    },
    {
      id: "total",
      label: isXs ? "Score" : "Value Score",
      align: "center",
      headerAlign: "center",
      render: (_, row) => {
        const displayScore = Math.round(row.lifetimeValueScore);
        const isDark = theme.palette.mode === "dark";
        let bg = isDark ? "rgba(148, 163, 184, 0.16)" : "rgba(100, 116, 139, 0.12)";
        let fg = isDark ? "#cbd5e1" : "#334155";
        let border = isDark ? "rgba(148, 163, 184, 0.3)" : "rgba(100, 116, 139, 0.25)";
        if (displayScore >= 85) {
          bg = isDark ? "rgba(16, 185, 129, 0.18)" : "rgba(16, 185, 129, 0.14)";
          fg = isDark ? "#34d399" : "#047857";
          border = isDark ? "rgba(52, 211, 153, 0.4)" : "rgba(5, 150, 105, 0.35)";
        } else if (displayScore >= 75) {
          bg = isDark ? "rgba(59, 130, 246, 0.18)" : "rgba(37, 99, 235, 0.12)";
          fg = isDark ? "#60a5fa" : "#1d4ed8";
          border = isDark ? "rgba(96, 165, 250, 0.4)" : "rgba(37, 99, 235, 0.3)";
        }
        return (
          <Chip
            label={displayScore}
            size="small"
            sx={{
              fontWeight: 800,
              bgcolor: bg,
              color: fg,
              border: "1px solid",
              borderColor: border,
              px: 1,
              borderRadius: 1.5,
              minWidth: 48,
            }}
          />
        );
      },
    },
  ];

  return (
    <Box sx={{ pb: 6 }}>
      <PageHeader
        title="Player Value & ROI"
        subtitle="All-time and role-adjusted career valuation scores on a 100-point scale"
      />
      <Box sx={{ display: "flex", justifyContent: "center", mb: 3, mt: -1.5 }}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<InfoOutlinedIcon />}
          onClick={() => setInfoOpen(true)}
          sx={{
            borderRadius: 2,
            textTransform: "none",
            fontWeight: 600,
          }}
        >
          How Score Works
        </Button>
      </Box>

      {isError && (
        <Alert
          severity="error"
          sx={{ mb: 3, borderRadius: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => refetch()}>
              Retry
            </Button>
          }
        >
          Failed to load player value rankings. Please try again.
        </Alert>
      )}

      <Paper
        sx={{
          mb: 4,
          bgcolor: "background.paper",
          borderRadius: 3,
          overflow: "hidden",
          border: "1px solid",
          borderColor: "divider",
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          p: { xs: 2, md: 0 },
        }}
      >
        <Tabs
          value={tab}
          onChange={(e, v) => {
            setTab(v);
            setParams({ ...params, page: 1 });
          }}
          variant={isMobile ? "scrollable" : "standard"}
          scrollButtons={isMobile ? "auto" : undefined}
          allowScrollButtonsMobile={isMobile ? true : undefined}
          centered={!isMobile}
          indicatorColor="primary"
          textColor="primary"
          sx={{
            width: "100%",
            "& .MuiTab-root": {
              fontWeight: 700,
              textTransform: "none",
              fontSize: { xs: "0.85rem", sm: "0.95rem" },
              py: 2,
              minWidth: { xs: 100, sm: 120 },
            },
          }}
        >
          <Tab label="Overall Rankings" />
          <Tab label="Batters" />
          <Tab label="Bowlers" />
          <Tab label="All-Rounders" />
        </Tabs>

        <Button
          variant="contained"
          color="primary"
          startIcon={
            isExporting ? (
              <LoadingCard compact size="small" transparent message="" />
            ) : (
              <FileDownloadIcon />
            )
          }
          onClick={handleExport}
          disabled={isExporting || isLoading}
          sx={{
            fontWeight: 700,
            textTransform: "none",
            borderRadius: 2,
            px: 2.5,
            py: 1,
            position: { xs: "static", md: "absolute" },
            right: { md: 16 },
            top: { md: "50%" },
            transform: { md: "translateY(-50%)" },
            mt: { xs: 2, md: 0 },
            width: { xs: "100%", md: "auto" },
          }}
        >
          {isExporting ? "Exporting..." : "Export to Excel"}
        </Button>
      </Paper>

      {isLoading && !data ? (
        <LoadingCard
          title="Calculating Value Rankings"
          message="Analyzing historical salaries and player performance..."
          minHeight="50vh"
        />
      ) : (
        <DataTable
          columns={columns}
          data={data?.players}
          isLoading={isLoading}
          loadingMessage="Compiling player value score rankings..."
          onRowClick={(row) =>
            navigate(`/analytics/player-value/${row.playerId}`)
          }
          total={data?.pagination?.total}
          page={params.page}
          limit={params.limit}
          onPageChange={(p) => setParams({ ...params, page: p })}
          onLimitChange={(l) => setParams({ ...params, limit: l, page: 1 })}
          minWidth={isXs ? 340 : 450}
        />
      )}

      <Dialog
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            fontWeight: 800,
            textAlign: "center",
            px: 5,
          }}
        >
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
            <CalculateIcon color="primary" />
            <span>How Value Score Is Calculated</span>
          </Box>
          <IconButton
            onClick={() => setInfoOpen(false)}
            size="small"
            sx={{ position: "absolute", right: 12 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 2.5, textAlign: "center" }}
          >
            Each player with match history is scored on a 0–100 scale using five weighted pillars derived from PostgreSQL match and season records:
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
            {[
              {
                label: "40% Career Performance",
                desc: "Role-adjusted batting, bowling, or all-rounder career impact.",
                icon: <TrendingUpIcon fontSize="small" color="primary" />,
              },
              {
                label: "25% Peak Season",
                desc: "Highest single-season value relative to the league's 95th percentile.",
                icon: <WhatshotIcon fontSize="small" color="warning" />,
              },
              {
                label: "15% Longevity",
                desc: "60% total matches played + 40% total IPL seasons.",
                icon: <AccessTimeIcon fontSize="small" color="info" />,
              },
              {
                label: "10% Consistency",
                desc: "Season-to-season stability across a player's career.",
                icon: <TimelineIcon fontSize="small" color="success" />,
              },
              {
                label: "10% Match Impact",
                desc: "Player of the Match awards normalized against league leaders.",
                icon: <EmojiEventsIcon fontSize="small" sx={{ color: "#f59e0b" }} />,
              },
            ].map((item) => (
              <Paper
                key={item.label}
                elevation={0}
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  border: "1px solid",
                  borderColor: "divider",
                  textAlign: "center",
                }}
              >
                <Box
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 0.75,
                    mb: 0.25,
                  }}
                >
                  {item.icon}
                  <Typography variant="subtitle2" fontWeight={700}>
                    {item.label}
                  </Typography>
                </Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block" }}
                >
                  {item.desc}
                </Typography>
              </Paper>
            ))}
          </Box>
        </DialogContent>
      </Dialog>

      <Snackbar
        open={alertState.open}
        autoHideDuration={4000}
        onClose={() => setAlertState((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          onClose={() => setAlertState((prev) => ({ ...prev, open: false }))}
          severity={alertState.severity}
          variant="filled"
          sx={{ borderRadius: 2, fontWeight: 600 }}
        >
          {alertState.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default PlayerValueRankings;
