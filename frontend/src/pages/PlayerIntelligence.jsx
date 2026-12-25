import { useState, useMemo } from "react";
import {
  Box,
  Typography,
  Paper,
  Container,
  Autocomplete,
  TextField,
  CircularProgress,
  Chip,
  LinearProgress,
  Tabs,
  Tab,
  Button,
  Skeleton,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useParams, useNavigate } from "react-router-dom";
import { apiClient } from "../api/index.js";
import {
  getPlayerDisplayName,
  deduplicatePlayers,
} from "../utils/playerHelpers.js";
import PageHeader from "../components/common/PageHeader.jsx";
import LoadingCard from "../components/common/LoadingCard.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import DataTable from "../components/common/DataTable.jsx";
import PerformanceChart from "../components/charts/PerformanceChart.jsx";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceArea,
} from "recharts";

const FEATURED_NAMES = [
  "V Kohli",
  "MS Dhoni",
  "RG Sharma",
  "JJ Bumrah",
  "RA Jadeja",
  "Rashid Khan",
  "SP Narine",
  "AB de Villiers",
];

const GlassCard = ({ children, sx = {}, ...props }) => (
  <Paper
    elevation={0}
    sx={{
      p: { xs: 2, sm: 3, md: 3.5 },
      borderRadius: 4,
      border: "1px solid rgba(148, 163, 184, 0.08)",
      bgcolor: "rgba(17, 24, 39, 0.65)",
      backdropFilter: "blur(20px)",
      transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      textAlign: "center",
      width: "100%",
      minWidth: 0,
      boxSizing: "border-box",
      "&:hover": {
        border: "1px solid rgba(148, 163, 184, 0.16)",
        boxShadow: "0 8px 32px rgba(0,0,0,0.28)",
      },
      ...sx,
    }}
    {...props}
  >
    {children}
  </Paper>
);

const formatPrice = (price, isBase = false) => {
  if (price === undefined || price === null) return "-";
  const suffix = isBase ? " (Base)" : "";
  if (price >= 100) {
    const crValue = (price / 100).toFixed(2).replace(/\.?0+$/, "");
    return `₹${crValue} Cr${suffix}`;
  }
  return `₹${price}L${suffix}`;
};

const safeSettled = (res) => (res.status === "fulfilled" ? res.value : null);

async function fetchPlayer360(id) {
  const results = await Promise.allSettled([
    apiClient.get(`/players/${id}`),
    apiClient.get(`/players/${id}/stats`),
    apiClient.get(`/analytics/crazy-stats/${id}`),
    apiClient.get(`/analytics/similar-players/${id}`),
    apiClient.get(`/analytics/historical-rankings/${id}`),
    apiClient.get(`/analytics/career-milestones/${id}`),
    apiClient.get(`/analytics/impact-differential/${id}`),
    apiClient.get(`/analytics/historical-rivalries/${id}`),
    apiClient.get(`/analytics/career-records/${id}`),
    apiClient.get(`/analytics/player-dna/${id}`),
    apiClient.get(`/analytics/career-trajectory/${id}`),
  ]);

  const playerInfo = safeSettled(results[0]);
  if (!playerInfo) {
    throw new Error("Player not found");
  }

  return {
    playerInfo,
    seasonStats: safeSettled(results[1]) || [],
    crazyStats: safeSettled(results[2]),
    similarPlayers: safeSettled(results[3]),
    hof: safeSettled(results[4]),
    milestones: safeSettled(results[5]),
    impact: safeSettled(results[6]),
    rivalries: safeSettled(results[7]),
    records: safeSettled(results[8]),
    playerDna: safeSettled(results[9]),
    trajectory: safeSettled(results[10]),
  };
}

export default function PlayerIntelligence() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [activeTab, setActiveTab] = useState(0);
  const [dropdownLimit, setDropdownLimit] = useState(60);

  const { data: players = [], isLoading: loadingPlayers } = useQuery({
    queryKey: ["players", "directory"],
    queryFn: async () => {
      const res = await apiClient.get("/players?limit=3000");
      const uniquePlayers = deduplicatePlayers(res.players || []);
      return uniquePlayers.map((p) => ({
        ...p,
        displayName: getPlayerDisplayName(p),
      }));
    },
    staleTime: 60 * 60 * 1000,
  });

  const featuredPlayers = useMemo(() => {
    if (!players.length) return [];
    const matched = [];
    FEATURED_NAMES.forEach((target) => {
      const found = players.find(
        (p) =>
          p.name?.toLowerCase() === target.toLowerCase() ||
          p.displayName?.toLowerCase() === target.toLowerCase(),
      );
      if (found) matched.push(found);
    });
    if (matched.length >= 4) return matched;
    return players.slice(0, 8);
  }, [players]);

  const {
    data: profileData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["player360", id],
    queryFn: () => fetchPlayer360(id),
    enabled: Boolean(id),
    staleTime: 30 * 60 * 1000,
  });

  const prefetchPlayer = (playerId) => {
    if (!playerId || playerId === id) return;
    queryClient.prefetchQuery({
      queryKey: ["player360", playerId],
      queryFn: () => fetchPlayer360(playerId),
      staleTime: 30 * 60 * 1000,
    });
  };

  const renderSearchBox = (label = "Search Player (e.g., Virat Kohli)") => (
    <Autocomplete
      options={players}
      getOptionLabel={(option) => option.displayName || option.name || ""}
      filterOptions={(options, state) => {
        const query = (state.inputValue || "").trim().toLowerCase();
        if (!query) return options.slice(0, dropdownLimit);
        return options.filter((option) =>
          (option?.displayName || option?.name || "")
            .toLowerCase()
            .includes(query),
        );
      }}
      onClose={() => setDropdownLimit(60)}
      slotProps={{
        listbox: {
          onScroll: (event) => {
            const listboxNode = event.currentTarget;
            if (
              listboxNode.scrollTop + listboxNode.clientHeight >=
              listboxNode.scrollHeight - 40
            ) {
              setDropdownLimit((prev) =>
                prev < players.length ? Math.min(players.length, prev + 60) : prev,
              );
            }
          },
        },
      }}
      onChange={(_, newValue) => {
        if (newValue) {
          setActiveTab(0);
          navigate(`/analytics/player-intelligence/${newValue.id}`);
        }
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          variant="outlined"
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps?.input,
              sx: { borderRadius: 3, bgcolor: "background.paper" },
            },
          }}
        />
      )}
    />
  );

  if (!id) {
    return (
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
        <PageHeader
          title="Player 360° Intelligence Hub"
          subtitle="Search any IPL player or pick a legend below for career statistics, phase splits, season logs, auction history, and head-to-head matchups"
        />

        <Box sx={{ maxWidth: 600, mx: "auto", mb: 5 }}>
          {renderSearchBox("Search 1,400+ IPL players...")}
        </Box>

        <Box sx={{ mb: 4 }}>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{
              fontWeight: 800,
              letterSpacing: 1.5,
              display: "block",
              textAlign: "center",
              mb: 2.5,
            }}
          >
            Featured IPL Players
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(4, minmax(0, 1fr))",
              },
              gap: 2.5,
            }}
          >
            {loadingPlayers
              ? Array.from({ length: 8 }).map((_, idx) => (
                <Skeleton
                  key={idx}
                  variant="rounded"
                  height={138}
                  sx={{ borderRadius: 4 }}
                />
              ))
              : featuredPlayers.map((p) => (
                <GlassCard
                  key={p.id}
                  onMouseEnter={() => prefetchPlayer(p.id)}
                  onClick={() => {
                    setActiveTab(0);
                    navigate(`/analytics/player-intelligence/${p.id}`);
                  }}
                  sx={{
                    p: 2.5,
                    cursor: "pointer",
                    borderTop: "2px solid #6366f1",
                    "&:hover": {
                      transform: "translateY(-4px)",
                      borderColor: "#818cf8",
                      boxShadow: "0 10px 28px rgba(99, 102, 241, 0.2)",
                    },
                  }}
                >
                  <Chip
                    label={p.role || "Player"}
                    size="small"
                    sx={{
                      mb: 1.25,
                      fontWeight: 700,
                      fontSize: "0.7rem",
                      bgcolor: "rgba(99, 102, 241, 0.14)",
                      color: "#a5b4fc",
                    }}
                  />
                  <Typography
                    variant="h6"
                    fontWeight={800}
                    noWrap
                    sx={{ width: "100%" }}
                  >
                    {p.displayName || p.name}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ mb: 1.5 }}
                  >
                    {p.nationality || "India"}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="primary.main"
                    fontWeight={700}
                  >
                    Open 360° Profile →
                  </Typography>
                </GlassCard>
              ))}
          </Box>
        </Box>
      </Container>
    );
  }

  if (isLoading) {
    const searchedPlayer = players.find((p) => p.id === id);
    const searchedName = searchedPlayer
      ? searchedPlayer.displayName || searchedPlayer.name
      : "";
    return (
      <Container maxWidth="xl" sx={{ py: 2 }}>
        <PageHeader
          title="Player 360° Intelligence"
          subtitle="Loading career statistics, phase splits, auction history, and matchups"
        />
        <Box sx={{ maxWidth: 600, mx: "auto", mb: 3 }}>
          {renderSearchBox()}
        </Box>
        <LoadingCard
          title="Player Intelligence"
          message={
            searchedName
              ? `Loading complete 360° profile for ${searchedName}...`
              : "Loading complete 360° player intelligence..."
          }
          minHeight="50vh"
        />
      </Container>
    );
  }

  if (isError || !profileData?.playerInfo) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <EmptyState
          title="Unable to Load Player Profile"
          description="This player record could not be loaded right now. Try retrying or searching for another player."
        />
        <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 3 }}>
          <Button variant="contained" onClick={() => refetch()}>
            Retry
          </Button>
          <Button
            variant="outlined"
            onClick={() => navigate("/analytics/player-intelligence")}
          >
            Back to Player Hub
          </Button>
        </Box>
      </Container>
    );
  }

  const {
    playerInfo,
    seasonStats,
    crazyStats,
    similarPlayers,
    hof,
    milestones,
    impact,
    rivalries,
    records,
    playerDna,
    trajectory,
  } = profileData;

  const isBowler = playerInfo.role?.includes("Bowl");
  const seasonsArr = trajectory?.seasons || [];

  const sortedSeasons = [...seasonStats].sort((a, b) => a.season - b.season);
  const seasonYears = sortedSeasons.map((s) => s.season);
  const debutYear = seasonYears.length > 0 ? seasonYears[0] : null;
  const latestYear =
    seasonYears.length > 0 ? seasonYears[seasonYears.length - 1] : null;
  const uniqueTeams = Array.from(
    new Set(sortedSeasons.map((s) => s.team).filter(Boolean)),
  );

  const franchiseStints = [];
  sortedSeasons.forEach((s) => {
    if (!s.team) return;
    const last = franchiseStints[franchiseStints.length - 1];
    if (last && last.team === s.team) {
      last.end = s.season;
      last.seasons += 1;
      last.runs += s.totalRuns || 0;
      last.wickets += s.totalWickets || 0;
    } else {
      franchiseStints.push({
        team: s.team,
        start: s.season,
        end: s.season,
        seasons: 1,
        runs: s.totalRuns || 0,
        wickets: s.totalWickets || 0,
      });
    }
  });

  const derivedRole =
    seasonsArr.reduce((sum, s) => sum + s.runs, 0) >
      seasonsArr.reduce((sum, s) => sum + s.wickets, 0) * 20
      ? "Batter"
      : "Bowler";

  let primeDetails = null;
  if (trajectory?.primeEra && seasonsArr.length > 0) {
    const [start, end] = trajectory.primeEra.split("-");
    const primeSeasons = seasonsArr.filter(
      (s) => s.season >= parseInt(start, 10) && s.season <= parseInt(end, 10),
    );
    if (primeSeasons.length > 0) {
      const isBlockBatter = derivedRole === "Batter";
      primeDetails = {
        start,
        end,
        metric1: isBlockBatter
          ? primeSeasons.reduce((sum, s) => sum + s.runs, 0)
          : primeSeasons.reduce((sum, s) => sum + s.wickets, 0),
        label1: isBlockBatter ? "Runs" : "Wickets",
        metric2: isBlockBatter
          ? (
            primeSeasons.reduce((sum, s) => sum + s.average, 0) /
            primeSeasons.length
          ).toFixed(1)
          : (
            primeSeasons.reduce((sum, s) => sum + s.economy, 0) /
            primeSeasons.length
          ).toFixed(1),
        label2: isBlockBatter ? "Average" : "Economy",
        metric3: isBlockBatter
          ? (
            primeSeasons.reduce((sum, s) => sum + s.strikeRate, 0) /
            primeSeasons.length
          ).toFixed(1)
          : (
            primeSeasons.reduce((sum, s) => sum + s.bowlingAvg, 0) /
            primeSeasons.length
          ).toFixed(1),
        label3: isBlockBatter ? "Strike Rate" : "Bowling Avg",
      };
    }
  }

  const auctionEntries = [...(playerInfo.auctionEntries || [])].sort(
    (a, b) => b.season - a.season,
  );
  const soldAuctionEntries = auctionEntries.filter((e) => (e.soldPrice || 0) > 0);
  const totalAuctionEarnings = soldAuctionEntries.reduce(
    (sum, e) => sum + (e.soldPrice || 0),
    0,
  );
  const highestAuctionPrice = soldAuctionEntries.reduce(
    (max, e) => Math.max(max, e.soldPrice || 0),
    0,
  );

  const historyColumns = [
    { id: "season", label: "Season", align: "center" },
    {
      id: "team",
      label: "Team",
      align: "center",
      render: (_, row) => row.franchise?.name || "Unsold",
    },
    {
      id: "status",
      label: "Status",
      align: "center",
      render: (_, row) => (row.isRetained ? "Retained" : row.status || "-"),
    },
    {
      id: "price",
      label: "Price",
      align: "center",
      render: (_, row) =>
        row.soldPrice
          ? formatPrice(row.soldPrice)
          : formatPrice(row.basePrice, true),
    },
  ];

  const statsColumns = [
    { id: "season", label: "Season", align: "center" },
    { id: "team", label: "Team", align: "center" },
    { id: "matches", label: "Mat", align: "center" },
    { id: "innings", label: "Inn", align: "center" },
    { id: "totalRuns", label: "Runs", align: "center" },
    { id: "highestScore", label: "HS", align: "center" },
    { id: "average", label: "Avg", align: "center" },
    { id: "strikeRate", label: "SR", align: "center" },
    { id: "fifties", label: "50s", align: "center" },
    { id: "hundreds", label: "100s", align: "center" },
    { id: "totalWickets", label: "Wkts", align: "center" },
    { id: "economyRate", label: "Econ", align: "center" },
    { id: "bestBowling", label: "BBI", align: "center" },
    { id: "performanceScore", label: "Perf Score", align: "center" },
  ];

  const careerHighlights = [
    {
      label: "Highest Score",
      value: playerInfo.career?.highestScore || "-",
      color: "primary.main",
    },
    {
      label: "Batting Avg",
      value:
        playerInfo.career?.average != null
          ? Number(playerInfo.career.average).toFixed(2)
          : hof?.contextRankings?.careerAverage ?? "-",
      color: "#38bdf8",
    },
    {
      label: "Strike Rate",
      value:
        playerInfo.career?.strikeRate != null
          ? Number(playerInfo.career.strikeRate).toFixed(1)
          : hof?.contextRankings?.careerStrikeRate ?? "-",
      color: "#fbbf24",
    },
    {
      label: "50s / 100s",
      value: `${playerInfo.career?.totalFifties || 0} / ${playerInfo.career?.totalHundreds || 0}`,
      color: "secondary.main",
    },
    {
      label: "Boundaries (4s/6s)",
      value: `${playerInfo.career?.totalFours || 0} / ${playerInfo.career?.totalSixes || 0}`,
      color: "warning.main",
    },
    {
      label: "Best Bowling",
      value: playerInfo.career?.bestBowling || "-",
      color: "success.main",
    },
    {
      label: "Bowling Econ",
      value:
        playerInfo.career?.economyRate != null &&
          Number(playerInfo.career.economyRate) > 0
          ? Number(playerInfo.career.economyRate).toFixed(2)
          : "-",
      color: "#a78bfa",
    },
    {
      label: "Catches / Stumpings",
      value: `${playerInfo.career?.totalCatches || 0} / ${playerInfo.career?.totalStumpings || 0}`,
      color: "info.main",
    },
    {
      label: "Run Outs",
      value: playerInfo.career?.totalRunOuts || 0,
      color: "#2dd4bf",
    },
    {
      label: "Player of Match",
      value: playerInfo.career?.totalPom || 0,
      color: "error.main",
    },
  ];

  return (
    <Container maxWidth="xl" sx={{ pt: 0, pb: { xs: 3, md: 5 } }}>
      <Box sx={{ mb: 2 }}>
        <PageHeader
          title="Player 360° Intelligence"
          subtitle={`Verified IPL statistics, phase breakdowns, franchise stints, auction history, and matchups for ${getPlayerDisplayName(playerInfo)}`}
        />
      </Box>

      <Box sx={{ maxWidth: 560, mx: "auto", mb: 3 }}>
        {renderSearchBox("Switch player...")}
      </Box>

      <GlassCard
        component={motion.div}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        sx={{
          mb: 3,
          background:
            "linear-gradient(135deg, rgba(99, 102, 241, 0.09) 0%, rgba(17, 24, 39, 0.92) 100%)",
          borderLeft: "4px solid #6366f1",
          p: { xs: 2.5, md: 4 },
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            gap: 1.5,
            mb: 2,
            flexWrap: "wrap",
          }}
        >
          <Chip
            label={playerInfo.role || derivedRole}
            color="primary"
            sx={{ fontWeight: 800 }}
          />
          {playerInfo.nationality && (
            <Chip
              label={playerInfo.nationality}
              variant="outlined"
              sx={{ fontWeight: 700 }}
            />
          )}
          {debutYear && latestYear && (
            <Chip
              label={
                debutYear === latestYear
                  ? `IPL ${debutYear}`
                  : `${debutYear} – ${latestYear}`
              }
              variant="outlined"
              sx={{ fontWeight: 700, borderColor: "rgba(56, 189, 248, 0.4)", color: "#38bdf8" }}
            />
          )}
        </Box>

        <Typography
          variant="h3"
          fontWeight={900}
          sx={{
            mb: 1.5,
            fontSize: { xs: "1.9rem", sm: "2.5rem", md: "3rem" },
            background: "linear-gradient(90deg, #ffffff 0%, #cbd5e1 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {getPlayerDisplayName(playerInfo)}
        </Typography>

        {uniqueTeams.length > 0 && (
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: 1.25,
              mb: 3,
              flexWrap: "wrap",
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              Franchises:
            </Typography>
            {uniqueTeams.map((t) => (
              <Chip
                key={t}
                label={t}
                size="small"
                clickable
                onClick={() => navigate(`/franchises/${t}`)}
                sx={{
                  fontWeight: 800,
                  bgcolor: "rgba(255,255,255,0.06)",
                  "&:hover": { bgcolor: "rgba(99,102,241,0.22)" },
                }}
              />
            ))}
          </Box>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              sm: "repeat(4, minmax(0, 1fr))",
            },
            gap: 2,
            width: "100%",
            maxWidth: 820,
          }}
        >
          {[
            {
              label: "Matches Played",
              value: playerInfo.career?.totalMatches || 0,
              color: "#38bdf8",
            },
            {
              label: "Career Runs",
              value: (playerInfo.career?.totalRuns || 0).toLocaleString(),
              color: "#fb923c",
            },
            {
              label: "Career Wickets",
              value: playerInfo.career?.totalWickets || 0,
              color: "#34d399",
            },
            {
              label: "Seasons Played",
              value: seasonStats.length || seasonsArr.length || 0,
              color: "#c084fc",
            },
          ].map((kpi) => (
            <Paper
              key={kpi.label}
              sx={{
                p: 1.75,
                borderRadius: 3,
                bgcolor: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                fontWeight={700}
                textTransform="uppercase"
              >
                {kpi.label}
              </Typography>
              <Typography
                variant="h4"
                fontWeight={900}
                sx={{ color: kpi.color }}
              >
                {kpi.value}
              </Typography>
            </Paper>
          ))}
        </Box>
      </GlassCard>

      <Paper sx={{ mb: 4, borderRadius: 3, overflow: "hidden", width: "100%" }}>
        <Tabs
          value={activeTab}
          onChange={(_, val) => setActiveTab(val)}
          variant={isMobile ? "scrollable" : "fullWidth"}
          scrollButtons="auto"
          allowScrollButtonsMobile
          sx={{
            "& .MuiTab-root": { fontWeight: 700, py: 1.75 },
          }}
        >
          <Tab label="📊 Overview & Phase DNA" />
          <Tab label="📈 Trajectory & Seasons" />
          <Tab label="💰 Auctions & Impact" />
          <Tab label="⚔️ Rivalries, Milestones & Twins" />
        </Tabs>
      </Paper>

      {activeTab === 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Box>
            <Typography
              variant="h6"
              fontWeight={800}
              sx={{ mb: 2, textAlign: "center" }}
            >
              Complete Career Statistics
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "repeat(2, minmax(0, 1fr))",
                  sm: "repeat(3, minmax(0, 1fr))",
                  lg: "repeat(5, minmax(0, 1fr))",
                },
                gap: 2,
              }}
            >
              {careerHighlights.map((item) => (
                <GlassCard key={item.label} sx={{ p: 2 }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    fontWeight={700}
                    sx={{ mb: 0.5 }}
                  >
                    {item.label}
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color={item.color}>
                    {item.value}
                  </Typography>
                </GlassCard>
              ))}
            </Box>
          </Box>

          {crazyStats && (
            <Box>
              <Typography
                variant="h6"
                fontWeight={800}
                sx={{ mb: 2, textAlign: "center" }}
              >
                Phase & Pressure Splits
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, minmax(0, 1fr))",
                    sm: "repeat(3, minmax(0, 1fr))",
                    xl: "repeat(6, minmax(0, 1fr))",
                  },
                  gap: 2,
                }}
              >
                <GlassCard sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Powerplay Runs (1-6)
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="#38bdf8">
                    {crazyStats.powerplayRunsScored ?? 0}
                  </Typography>
                </GlassCard>
                <GlassCard sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Death Overs Runs (16-20)
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="#fb923c">
                    {crazyStats.deathOversRunsScored ?? 0}
                  </Typography>
                </GlassCard>
                <GlassCard sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Death Overs SR (16-20)
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="error.main">
                    {crazyStats.deathOversBallsFaced > 0
                      ? (
                        (crazyStats.deathOversRunsScored /
                          crazyStats.deathOversBallsFaced) *
                        100
                      ).toFixed(1)
                      : "-"}
                  </Typography>
                </GlassCard>
                <GlassCard sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Powerplay Wickets
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="success.main">
                    {crazyStats.powerplayWickets ?? 0}
                  </Typography>
                </GlassCard>
                <GlassCard sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Death Overs Wickets
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="secondary.main">
                    {crazyStats.deathOversWickets ?? 0}
                  </Typography>
                </GlassCard>
                <GlassCard sx={{ p: 2 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Death Overs Econ
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="primary.main">
                    {crazyStats.deathOversBallsBowled > 0
                      ? (
                        (crazyStats.deathOversRunsConceded /
                          crazyStats.deathOversBallsBowled) *
                        6
                      ).toFixed(2)
                      : "-"}
                  </Typography>
                </GlassCard>
              </Box>
            </Box>
          )}

          {playerDna && (
            <GlassCard sx={{ borderLeft: "4px solid #10b981" }}>
              <Typography variant="h5" fontWeight={800} mb={3} sx={{ color: "#10b981" }}>
                🧬 Run Distribution & Phase Impact
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                  gap: 4,
                  width: "100%",
                }}
              >
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {[
                    {
                      label: "Boundary Runs %",
                      val: playerDna.distribution?.boundaryPct || 0,
                      color: "#ec4899",
                    },
                    {
                      label: "Non-Boundary Runs %",
                      val: playerDna.distribution?.runningPct || 0,
                      color: "#38bdf8",
                    },
                  ].map((bar) => (
                    <Box key={bar.label}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          mb: 0.5,
                        }}
                      >
                        <Typography variant="body2" fontWeight={700}>
                          {bar.label}
                        </Typography>
                        <Typography variant="body2" fontWeight={800}>
                          {Number(bar.val).toFixed(1)}%
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, Number(bar.val) || 0)}
                        sx={{
                          height: 8,
                          borderRadius: 4,
                          bgcolor: "rgba(255,255,255,0.06)",
                          "& .MuiLinearProgress-bar": { bgcolor: bar.color },
                        }}
                      />
                    </Box>
                  ))}
                </Box>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
                    gap: 2,
                    alignItems: "center",
                  }}
                >
                  {[
                    { label: "Powerplay", val: playerDna.phaseImpacts?.powerplay },
                    { label: "Middle Overs", val: playerDna.phaseImpacts?.middleOvers },
                    { label: "Death Overs", val: playerDna.phaseImpacts?.deathOvers },
                  ].map((phase) => (
                    <Paper
                      key={phase.label}
                      sx={{
                        p: 2,
                        borderRadius: 3,
                        bgcolor: "rgba(255,255,255,0.03)",
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        {phase.label}
                      </Typography>
                      <Typography variant="h5" fontWeight={900} color="#10b981">
                        {phase.val != null ? Number(phase.val).toFixed(1) : "-"}
                      </Typography>
                    </Paper>
                  ))}
                </Box>
              </Box>
            </GlassCard>
          )}

          {hof?.contextRankings && (
            <GlassCard sx={{ borderLeft: "4px solid #f59e0b" }}>
              <Typography variant="h5" fontWeight={800} mb={3} sx={{ color: "#f59e0b" }}>
                📊 IPL Percentile Benchmarks
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 3,
                  width: "100%",
                }}
              >
                <Box>
                  <Typography variant="body2" color="text.secondary" fontWeight={700}>
                    Career Average
                  </Typography>
                  <Typography variant="h3" fontWeight={900}>
                    {hof.contextRankings.careerAverage ?? "-"}
                  </Typography>
                  {hof.contextRankings.averagePercentile != null && (
                    <Chip
                      label={`${hof.contextRankings.averagePercentile}th Percentile`}
                      size="small"
                      sx={{
                        mt: 1,
                        bgcolor: "rgba(16, 185, 129, 0.15)",
                        color: "#10b981",
                        fontWeight: 800,
                      }}
                    />
                  )}
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary" fontWeight={700}>
                    Career Strike Rate
                  </Typography>
                  <Typography variant="h3" fontWeight={900}>
                    {hof.contextRankings.careerStrikeRate ?? "-"}
                  </Typography>
                  {hof.contextRankings.strikeRatePercentile != null && (
                    <Chip
                      label={`${hof.contextRankings.strikeRatePercentile}th Percentile`}
                      size="small"
                      sx={{
                        mt: 1,
                        bgcolor: "rgba(16, 185, 129, 0.15)",
                        color: "#10b981",
                        fontWeight: 800,
                      }}
                    />
                  )}
                </Box>
              </Box>
            </GlassCard>
          )}
        </Box>
      )}

      {activeTab === 1 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {seasonStats.length === 0 && seasonsArr.length === 0 ? (
            <EmptyState
              title="No Season Match Data"
              description={`No IPL match appearances or season statistics were recorded for ${getPlayerDisplayName(playerInfo)}.`}
            />
          ) : (
            <>
              {franchiseStints.length > 0 && (
                <GlassCard sx={{ borderLeft: "4px solid #38bdf8" }}>
                  <Typography
                    variant="h5"
                    fontWeight={800}
                    sx={{ color: "#38bdf8", mb: 3 }}
                  >
                    🏟️ Franchise Timeline (Year & Team)
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        sm: "repeat(2, minmax(0, 1fr))",
                        md: "repeat(3, minmax(0, 1fr))",
                      },
                      gap: 2,
                      width: "100%",
                    }}
                  >
                    {franchiseStints.map((stint, idx) => (
                      <Paper
                        key={`${stint.team}-${stint.start}-${idx}`}
                        onClick={() => navigate(`/franchises/${stint.team}`)}
                        sx={{
                          p: 2,
                          borderRadius: 3,
                          cursor: "pointer",
                          bgcolor: "rgba(255,255,255,0.03)",
                          border: "1px solid rgba(56, 189, 248, 0.2)",
                          transition: "transform 0.2s",
                          "&:hover": {
                            transform: "translateY(-2px)",
                            borderColor: "#38bdf8",
                          },
                        }}
                      >
                        <Typography variant="overline" color="#38bdf8" fontWeight={800}>
                          {stint.start === stint.end
                            ? `${stint.start}`
                            : `${stint.start} – ${stint.end}`}{" "}
                          ({stint.seasons} {stint.seasons === 1 ? "season" : "seasons"})
                        </Typography>
                        <Typography variant="h5" fontWeight={900} sx={{ my: 0.5 }}>
                          {stint.team}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}>
                          {stint.runs.toLocaleString()} runs • {stint.wickets} wkts
                        </Typography>
                      </Paper>
                    ))}
                  </Box>
                </GlassCard>
              )}

              {primeDetails && (
                <GlassCard sx={{ borderLeft: "4px solid #6366f1" }}>
                  <Typography variant="overline" color="primary.main" fontWeight={800}>
                    Peak 3-Year Window ({primeDetails.start} – {primeDetails.end})
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
                      gap: 3,
                      width: "100%",
                      mt: 2,
                    }}
                  >
                    <Box>
                      <Typography variant="h4" fontWeight={900} color="#f59e0b">
                        {primeDetails.metric1}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        {primeDetails.label1}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="h4" fontWeight={900} color="#10b981">
                        {primeDetails.metric2}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        {primeDetails.label2}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="h4" fontWeight={900} color="#0ea5e9">
                        {primeDetails.metric3}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        {primeDetails.label3}
                      </Typography>
                    </Box>
                  </Box>
                </GlassCard>
              )}

              {seasonsArr.length > 0 && (
                <GlassCard sx={{ borderLeft: "4px solid #ec4899" }}>
                  <Typography variant="h5" fontWeight={800} mb={3} sx={{ color: "#ec4899" }}>
                    📈 Career Performance Trajectory
                  </Typography>
                  <Box sx={{ width: "100%", height: { xs: 240, sm: 300 } }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={seasonsArr}
                        margin={{ top: 10, right: 12, left: isMobile ? -15 : -10, bottom: 5 }}
                      >
                        <XAxis
                          dataKey="season"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: "#94a3b8" }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: "#94a3b8" }}
                        />
                        <RechartsTooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: "1px solid rgba(148, 163, 184, 0.15)",
                            backgroundColor: "rgba(17, 24, 39, 0.95)",
                            color: "white",
                          }}
                        />
                        {primeDetails && (
                          <ReferenceArea
                            x1={parseInt(primeDetails.start, 10)}
                            x2={parseInt(primeDetails.end, 10)}
                            fill="#26D0CE"
                            fillOpacity={0.12}
                          />
                        )}
                        <Line
                          type="monotone"
                          dataKey="score"
                          name="Performance Score"
                          stroke="#ec4899"
                          strokeWidth={3.5}
                          dot={{ r: 4, fill: "#ec4899", strokeWidth: 2, stroke: "#fff" }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </Box>
                </GlassCard>
              )}

              <Box>
                <Typography variant="h6" fontWeight={800} sx={{ mb: 2, textAlign: "center" }}>
                  Career Output by Season
                </Typography>
                <Paper sx={{ p: 2, borderRadius: 3 }}>
                  <PerformanceChart data={seasonStats} isLoading={false} isBowler={isBowler} />
                </Paper>
              </Box>

              <Box>
                <Typography variant="h6" fontWeight={800} sx={{ mb: 2, textAlign: "center" }}>
                  Season-by-Season Stats (With Team)
                </Typography>
                <DataTable
                  columns={statsColumns}
                  data={seasonStats}
                  isLoading={false}
                  limit={25}
                />
              </Box>
            </>
          )}
        </Box>
      )}

      {activeTab === 2 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {auctionEntries.length > 0 && (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
                gap: 2,
              }}
            >
              <GlassCard sx={{ p: 2.5 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  Auction Appearances
                </Typography>
                <Typography variant="h4" fontWeight={900} color="#38bdf8">
                  {auctionEntries.length}
                </Typography>
              </GlassCard>
              <GlassCard sx={{ p: 2.5 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  Highest Auction Price
                </Typography>
                <Typography variant="h4" fontWeight={900} color="#34d399">
                  {highestAuctionPrice > 0 ? formatPrice(highestAuctionPrice) : "-"}
                </Typography>
              </GlassCard>
              <GlassCard sx={{ p: 2.5 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  Cumulative Sold Value
                </Typography>
                <Typography variant="h4" fontWeight={900} color="#fbbf24">
                  {totalAuctionEarnings > 0 ? formatPrice(totalAuctionEarnings) : "-"}
                </Typography>
              </GlassCard>
            </Box>
          )}

          <Box>
            <Typography variant="h6" fontWeight={800} sx={{ mb: 2, textAlign: "center" }}>
              IPL Auction History
            </Typography>
            {auctionEntries.length === 0 ? (
              <EmptyState
                title="No Auction Records"
                description={`No IPL auction entries were recorded for ${getPlayerDisplayName(playerInfo)}.`}
              />
            ) : (
              <DataTable
                columns={historyColumns}
                data={auctionEntries}
                isLoading={false}
                limit={25}
              />
            )}
          </Box>

          {impact && impact.status === "OK" && (
            <GlassCard sx={{ borderLeft: "4px solid #38bdf8" }}>
              <Typography variant="h5" fontWeight={800} mb={3} sx={{ color: "#38bdf8" }}>
                💎 Team Win-Rate Impact
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
                  gap: 3,
                  width: "100%",
                }}
              >
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Win % With Player ({impact.matchesWith} matches)
                  </Typography>
                  <Typography variant="h4" fontWeight={900} color="#34d399">
                    {impact.winPctWith != null ? `${impact.winPctWith}%` : "-"}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Win % Without ({impact.matchesWithout} matches)
                  </Typography>
                  <Typography variant="h4" fontWeight={900} color="#94a3b8">
                    {impact.winPctWithout != null ? `${impact.winPctWithout}%` : "-"}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    Win-Rate Differential
                  </Typography>
                  <Typography
                    variant="h4"
                    fontWeight={900}
                    color={impact.differential >= 0 ? "#34d399" : "#fbbf24"}
                  >
                    {impact.differential != null
                      ? `${impact.differential > 0 ? "+" : ""}${impact.differential}%`
                      : "-"}
                  </Typography>
                </Box>
              </Box>
            </GlassCard>
          )}
        </Box>
      )}

      {activeTab === 3 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {!(rivalries && (rivalries.nemesis || rivalries.favorite)) &&
            !(similarPlayers?.similarPlayers?.length > 0) &&
            !(milestones?.milestones?.length > 0 || records?.records?.length > 0) && (
              <EmptyState
                title="No Matchup or Milestone Data"
                description={`Insufficient head-to-head or milestone records available for ${getPlayerDisplayName(playerInfo)}.`}
              />
            )}
          {rivalries && (rivalries.nemesis || rivalries.favorite) && (
            <GlassCard sx={{ borderLeft: "4px solid #6366f1" }}>
              <Typography variant="h5" fontWeight={800} mb={3} sx={{ color: "#818cf8" }}>
                ⚔️ Rivalry Matrix
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns:
                    rivalries.nemesis && rivalries.favorite
                      ? { xs: "1fr", md: "1fr 1fr" }
                      : "1fr",
                  gap: 3,
                  width: "100%",
                }}
              >
                {rivalries.nemesis && (
                  <Paper
                    sx={{
                      p: 3,
                      borderRadius: 3,
                      bgcolor: "rgba(239, 68, 68, 0.06)",
                      border: "1px solid rgba(239, 68, 68, 0.2)",
                    }}
                  >
                    <Typography variant="overline" color="#ef4444" fontWeight={900}>
                      STRUGGLES AGAINST
                    </Typography>
                    <Typography variant="h5" fontWeight={900} mb={2}>
                      {rivalries.nemesis.opponent}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Dismissals: {rivalries.nemesis.dismissals} • Avg:{" "}
                      {rivalries.nemesis.dismissals === 0 ||
                        String(rivalries.nemesis.average).includes("∞") ||
                        String(rivalries.nemesis.average).includes("Infinity")
                        ? "—"
                        : rivalries.nemesis.average}{" "}
                      • SR: {rivalries.nemesis.sr?.toFixed(1)}
                    </Typography>
                  </Paper>
                )}
                {rivalries.favorite && (
                  <Paper
                    sx={{
                      p: 3,
                      borderRadius: 3,
                      bgcolor: "rgba(16, 185, 129, 0.06)",
                      border: "1px solid rgba(16, 185, 129, 0.2)",
                    }}
                  >
                    <Typography variant="overline" color="#10b981" fontWeight={900}>
                      DOMINATES
                    </Typography>
                    <Typography variant="h5" fontWeight={900} mb={2}>
                      {rivalries.favorite.opponent}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Runs: {rivalries.favorite.runs ?? "-"} • Dismissals:{" "}
                      {rivalries.favorite.dismissals ?? 0} • SR:{" "}
                      {rivalries.favorite.sr?.toFixed(1)}
                    </Typography>
                  </Paper>
                )}
              </Box>
            </GlassCard>
          )}

          {similarPlayers?.similarPlayers?.length > 0 && (
            <GlassCard sx={{ borderLeft: "4px solid #6366f1" }}>
              <Typography variant="h5" fontWeight={800} mb={3} sx={{ color: "#818cf8" }}>
                👥 Similar Statistical Profiles
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 2.5,
                  width: "100%",
                }}
              >
                {similarPlayers.similarPlayers.slice(0, 4).map((sim, idx) => (
                  <Paper
                    key={sim.id || idx}
                    onMouseEnter={() => sim.id && prefetchPlayer(sim.id)}
                    onClick={() => {
                      if (sim.id) {
                        setActiveTab(0);
                        navigate(`/analytics/player-intelligence/${sim.id}`);
                      }
                    }}
                    sx={{
                      p: 2.5,
                      borderRadius: 3,
                      cursor: sim.id ? "pointer" : "default",
                      bgcolor: "rgba(255,255,255,0.03)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 1,
                      "&:hover": sim.id
                        ? { bgcolor: "rgba(99, 102, 241, 0.1)" }
                        : {},
                    }}
                  >
                    <Box sx={{ position: "relative", display: "inline-flex" }}>
                      <CircularProgress
                        variant="determinate"
                        value={sim.matchPercentage}
                        size={52}
                        thickness={4.5}
                        sx={{ color: "#6366f1" }}
                      />
                      <Box
                        sx={{
                          inset: 0,
                          position: "absolute",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Typography variant="caption" fontWeight={900}>
                          {sim.matchPercentage}%
                        </Typography>
                      </Box>
                    </Box>
                    <Typography variant="subtitle1" fontWeight={800}>
                      {sim.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {sim.role}
                    </Typography>
                  </Paper>
                ))}
              </Box>
            </GlassCard>
          )}

          {(milestones?.milestones?.length > 0 || records?.records?.length > 0) && (
            <GlassCard sx={{ borderLeft: "4px solid #facc15" }}>
              <Typography variant="h5" fontWeight={800} mb={2} sx={{ color: "#facc15" }}>
                🏆 Career Milestones & Records
              </Typography>
              <Box
                sx={{
                  display: "flex",
                  gap: 1,
                  flexWrap: "wrap",
                  justifyContent: "center",
                }}
              >
                {milestones?.milestones?.map((m, idx) => (
                  <Chip
                    key={`m-${idx}`}
                    label={typeof m === "string" ? m : m.title || m.label}
                    sx={{ fontWeight: 700, bgcolor: "rgba(250, 204, 21, 0.14)", color: "#fde047" }}
                  />
                ))}
                {records?.records?.map((r, idx) => (
                  <Chip
                    key={`r-${idx}`}
                    label={typeof r === "string" ? r : r.title || r.label}
                    sx={{ fontWeight: 700, bgcolor: "rgba(56, 189, 248, 0.14)", color: "#7dd3fc" }}
                  />
                ))}
              </Box>
            </GlassCard>
          )}
        </Box>
      )}
    </Container>
  );
}
