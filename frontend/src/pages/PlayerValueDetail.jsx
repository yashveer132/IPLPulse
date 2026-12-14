import { useParams, useNavigate } from "react-router-dom";
import { Box, Typography, Grid, Paper, Chip, IconButton, useMediaQuery } from "@mui/material";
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

  const { data, isLoading } = usePlayerValueBreakdown(id);

  if (isLoading)
    return (
      <PageSkeleton
        title="Player Valuation Details"
        message="Calculating fair value and historical auction listings..."
      />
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
      <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
        <IconButton onClick={() => navigate(-1)} sx={{ mr: 2 }}>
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
        <Box sx={{ ml: "auto", textAlign: "right" }}>
          <Typography variant="overline" color="text.secondary">
            Lifetime Value
          </Typography>
          <Typography variant="h3" fontWeight={800} color="primary.main">
            {Math.round(lifetimeAnalytics?.lifetimeValueScore || 0)}
          </Typography>
        </Box>
      </Box>

      <Grid container spacing={4} sx={{ mb: 4 }}>
        <Grid item xs={12}>
          <Paper sx={{ p: 3, borderRadius: 2 }}>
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
                    bottom: isMobile ? 5 : 5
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
                    formatter={(value) => [`${value} IQ`, "Value Score"]}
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
        </Grid>
      </Grid>

      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
        Season Breakdown
      </Typography>
      <DataTable columns={columns} data={seasons} onRowClick={(row) => { }} />
    </Box>
  );
}

export default PlayerValueDetail;
