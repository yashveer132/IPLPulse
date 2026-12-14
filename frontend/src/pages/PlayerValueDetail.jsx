import { useParams, useNavigate } from "react-router-dom";
import { Box, Typography, Paper, Button, IconButton, Alert, useMediaQuery } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { usePlayerValueBreakdown } from "../hooks/useAnalytics.js";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useTheme } from "@mui/material/styles";
import { PageSkeleton } from "../components/common/LoadingSkeleton.jsx";
import DataTable from "../components/common/DataTable.jsx";
import { getPlayerDisplayName } from "../utils/playerHelpers.js";

function PlayerValueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const { data, isLoading, isError, refetch } = usePlayerValueBreakdown(id);

  if (isLoading)
    return (
      <PageSkeleton
        title="Player Valuation Details"
        message="Calculating fair value and historical auction listings..."
      />
    );
  if (isError)
    return (
      <Alert
        severity="error"
        sx={{ borderRadius: 2 }}
        action={
          <Button color="inherit" size="small" onClick={() => refetch()}>
            Retry
          </Button>
        }
      >
        Failed to load player valuation breakdown.
      </Alert>
    );
  if (!data) return <Typography>Player not found</Typography>;

  const { player, lifetimeAnalytics, seasons } = data;

  const chartData = seasons.map((s) => ({
    season: s.season,
    score: Math.round(s.valueScore),
  }));

  const columns = [
    {
      id: "season",
      label: "Season",
      render: (val, row) => `${val} (${row.team})`,
    },
    {
      id: "battingContribution",
      label: "Batting Value",
      render: (val) => Math.round(val),
    },
    {
      id: "bowlingContribution",
      label: "Bowling Value",
      render: (val) => Math.round(val),
    },
    {
      id: "consistencyContribution",
      label: "Consistency",
      render: (val) => Math.round(val),
    },
    {
      id: "awardContribution",
      label: "Awards",
      render: (val) => Math.round(val),
    },
    {
      id: "valueScore",
      label: "Total Value",
      render: (val) => (
        <Typography fontWeight={700} color="primary">
          {Math.round(val)}
        </Typography>
      ),
    },
  ];

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 2,
          mb: 3,
        }}
      >
        <IconButton onClick={() => navigate(-1)}>
          <ArrowBackIcon />
        </IconButton>
        <Box>
          <Typography variant="h4" fontWeight={800}>
            {getPlayerDisplayName(player)}
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            {player.role} • {player.nationality}
          </Typography>
        </Box>
        <Box sx={{ ml: "auto", display: "flex", alignItems: "center", gap: 3 }}>
          <Button
            variant="outlined"
            size="small"
            onClick={() => navigate(`/analytics/player-intelligence/${id}`)}
            sx={{ borderRadius: 2, textTransform: "none", fontWeight: 700 }}
          >
            360° Player Profile
          </Button>
          <Box sx={{ textAlign: "right" }}>
            <Typography variant="overline" color="text.secondary">
              Lifetime Value
            </Typography>
            <Typography variant="h3" fontWeight={800} color="primary.main">
              {Math.round(lifetimeAnalytics?.lifetimeValueScore || 0)}
            </Typography>
          </Box>
        </Box>
      </Box>

      <Paper sx={{ p: 3, borderRadius: 2, mb: 4 }}>
        <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>
          Value Trend
        </Typography>
        <Box sx={{ height: { xs: 250, sm: 300, md: 350 }, width: "100%", overflowX: "auto" }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={isMobile ? 300 : undefined}>
            <LineChart
              data={chartData}
              margin={{
                top: 5,
                right: isMobile ? 5 : 20,
                left: isMobile ? -10 : 0,
                bottom: 5,
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={theme.palette.divider}
                vertical={false}
              />
              <XAxis
                dataKey="season"
                stroke={theme.palette.text.secondary}
                tick={{ fontSize: isMobile ? 10 : 12 }}
                angle={isMobile ? -45 : 0}
                textAnchor={isMobile ? "end" : "middle"}
                height={isMobile ? 50 : 30}
              />
              <YAxis
                stroke={theme.palette.text.secondary}
                domain={[0, 100]}
                tick={{ fontSize: isMobile ? 10 : 12 }}
                width={isMobile ? 30 : 60}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: theme.palette.background.paper,
                  borderRadius: 8,
                }}
                formatter={(value) => [`${value} / 100`, "Value Score"]}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke={theme.palette.primary.main}
                strokeWidth={3}
                activeDot={{ r: 8 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Paper>

      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
        Season Breakdown
      </Typography>
      <DataTable columns={columns} data={seasons} />
    </Box>
  );
}

export default PlayerValueDetail;
