import { useState, useMemo } from "react";
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardActionArea,
  Chip,
  Button,
  Skeleton,
  Tabs,
  Tab,
  Stack,
  Divider,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import apiClient from "../api/apiClient.js";
import { usePlatformSummary } from "../hooks/useAnalytics.js";
import { useFranchises } from "../hooks/useFranchise.js";
import { useSeasonLeaderboards } from "../hooks/useRecords.js";
import { getPlayerDisplayName } from "../utils/playerHelpers.js";

import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ScienceIcon from "@mui/icons-material/Science";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import FormatListNumberedIcon from "@mui/icons-material/FormatListNumbered";
import StadiumIcon from "@mui/icons-material/Stadium";
import PersonIcon from "@mui/icons-material/Person";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import SwordsIcon from "@mui/icons-material/Hardware";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import DiamondIcon from "@mui/icons-material/Diamond";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import BoltIcon from "@mui/icons-material/Bolt";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts";

function getReadableColor(hex, fallback = "#38bdf8") {
  if (!hex || typeof hex !== "string" || !hex.startsWith("#")) return fallback;
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
        .split("")
        .map((c) => c + c)
        .join("")
      : clean;
  if (full.length !== 6) return fallback;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return fallback;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (luminance >= 0.42) return hex;
  const mix = (ch) => Math.min(255, Math.round(ch + (255 - ch) * 0.62));
  return `#${[mix(r), mix(g), mix(b)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

const MODULES = [
  {
    title: "Season Intelligence",
    desc: "Explore any IPL edition from 2008 to present with standings, caps, and close-finish thrillers.",
    icon: <CalendarMonthIcon sx={{ fontSize: 36 }} />,
    path: "/seasons/intelligence",
    color: "#38bdf8",
  },
  {
    title: "All-Time Records",
    desc: "Explore 54 career, season, innings, bowling, and unique IPL leaderboards.",
    icon: <EmojiEventsIcon sx={{ fontSize: 36 }} />,
    path: "/rankings/leaderboards",
    color: "#fbbf24",
  },
  {
    title: "Player Intelligence",
    desc: "Career strike rates, economy trends, DNA profiles, and longevity across every IPL season.",
    icon: <PersonIcon sx={{ fontSize: 36 }} />,
    path: "/analytics/player-intelligence",
    color: "#00e5ff",
  },
  {
    title: "Head-to-Head",
    desc: "Deep batter-vs-bowler matchup analytics, phase traps, dismissal rates, and strike-rate dominance.",
    icon: <SwordsIcon sx={{ fontSize: 36 }} />,
    path: "/analytics/head-to-head",
    color: "#ff5252",
  },
  {
    title: "Venue Mastery",
    desc: "Stadium-specific batting averages, bowling economy, and home-vs-away fortress splits.",
    icon: <StadiumIcon sx={{ fontSize: 36 }} />,
    path: "/analytics/venue-mastery",
    color: "#69f0ae",
  },
  {
    title: "Milestone Explorer",
    desc: "Track fastest-to-milestone curves and career breakthroughs across IPL history.",
    icon: <FormatListNumberedIcon sx={{ fontSize: 36 }} />,
    path: "/analytics/milestone-explorer",
    color: "#fb923c",
  },
  {
    title: "Auction Explorer",
    desc: "Filter historical IPL auction signings by season, franchise, role, and price.",
    icon: <AccountBalanceIcon sx={{ fontSize: 36 }} />,
    path: "/players",
    color: "#b388ff",
  },
  {
    title: "Player Value & ROI",
    desc: "Discover which signings delivered the highest performance-per-crore return on investment.",
    icon: <DiamondIcon sx={{ fontSize: 36 }} />,
    path: "/analytics/player-value",
    color: "#f472b6",
  },
  {
    title: "IPL Flashpoints",
    desc: "Interactive archive of defining controversies, rule changes, and turning-point moments.",
    icon: <BoltIcon sx={{ fontSize: 36 }} />,
    path: "/flashpoints",
    color: "#facc15",
  },
  {
    title: "Compare Franchises",
    desc: "Compare any two IPL franchises side-by-side across win rates, titles, and auction strategy.",
    icon: <CompareArrowsIcon sx={{ fontSize: 36 }} />,
    path: "/franchises/compare",
    color: "#ffb300",
  },
];

function Dashboard() {
  const navigate = useNavigate();
  const [leaderTab, setLeaderTab] = useState(0);
  const [showAllOddities, setShowAllOddities] = useState(false);
  const [trendTab, setTrendTab] = useState(0);

  const {
    data: summary,
    isLoading: loadingSummary,
    isError: errorSummary,
    refetch: refetchSummary,
  } = usePlatformSummary();
  const {
    data: franchises = [],
    isLoading: loadingFranchises,
    isError: errorFranchises,
    refetch: refetchFranchises,
  } = useFranchises();
  const {
    data: leaderboards,
    isLoading: loadingLeaderboards,
    isError: errorLeaderboards,
    refetch: refetchLeaderboards,
  } = useSeasonLeaderboards();
  const {
    data: flashpoints = [],
    isLoading: loadingFlashpoints,
    isError: errorFlashpoints,
    refetch: refetchFlashpoints,
  } = useQuery({
    queryKey: ["flashpoints", "home"],
    queryFn: () => apiClient.get("/flashpoints"),
    staleTime: 30 * 60 * 1000,
  });
  const { data: coincidences = [], isLoading: loadingCoincidences } = useQuery({
    queryKey: ["bizarreCoincidences"],
    queryFn: () => apiClient.get("/analytics/coincidences"),
    staleTime: 60 * 60 * 1000,
  });
  const { data: historicalTrends, isLoading: loadingTrends } = useQuery({
    queryKey: ["historicalTrends"],
    queryFn: () => apiClient.get("/analytics/historical-trends"),
    staleTime: 60 * 60 * 1000,
  });
  const { data: myths = [], isLoading: loadingMyths } = useQuery({
    queryKey: ["mythBuster"],
    queryFn: () => apiClient.get("/analytics/myth-buster"),
    staleTime: 60 * 60 * 1000,
  });

  const hasApiError =
    errorSummary || errorFranchises || errorLeaderboards || errorFlashpoints;

  const handleRetryAll = () => {
    if (errorSummary) refetchSummary();
    if (errorFranchises) refetchFranchises();
    if (errorLeaderboards) refetchLeaderboards();
    if (errorFlashpoints) refetchFlashpoints();
  };

  const sortedFranchises = useMemo(() => {
    return [...franchises].sort((a, b) => {
      const titlesDiff = (b.titleYears?.length || 0) - (a.titleYears?.length || 0);
      if (titlesDiff !== 0) return titlesDiff;
      return (b.winPct || 0) - (a.winPct || 0);
    });
  }, [franchises]);

  const spotlightCards = useMemo(() => {
    const cards = [];

    const topRunSeason = leaderboards?.mostRuns?.[0];
    if (topRunSeason?.player) {
      cards.push({
        badge: `${topRunSeason.season} Orange Peak`,
        title: "Single-Season Run Record",
        value: `${topRunSeason.totalRuns} Runs`,
        subtitle: `${getPlayerDisplayName(topRunSeason.player)} (${topRunSeason.team})`,
        color: "#fb923c",
        path: `/players/${topRunSeason.player.id}`,
      });
    }

    const topWicketSeason = leaderboards?.mostWickets?.[0];
    if (topWicketSeason?.player) {
      cards.push({
        badge: `${topWicketSeason.season} Purple Peak`,
        title: "Single-Season Wicket Record",
        value: `${topWicketSeason.totalWickets} Wkts`,
        subtitle: `${getPlayerDisplayName(topWicketSeason.player)} (${topWicketSeason.team})`,
        color: "#a78bfa",
        path: `/players/${topWicketSeason.player.id}`,
      });
    }

    const topHighScore = leaderboards?.highestScore?.[0];
    if (topHighScore?.player) {
      cards.push({
        badge: `${topHighScore.season} Knock`,
        title: "Highest Individual Score",
        value: `${topHighScore.highestScore}`,
        subtitle: `${getPlayerDisplayName(topHighScore.player)} (${topHighScore.team})`,
        color: "#fb7185",
        path: `/players/${topHighScore.player.id}`,
      });
    }

    const mostTitlesFranchise = [...sortedFranchises].sort(
      (a, b) => (b.titleYears?.length || 0) - (a.titleYears?.length || 0),
    )[0];
    if (mostTitlesFranchise && mostTitlesFranchise.titleYears?.length > 0) {
      const readableColor = getReadableColor(
        mostTitlesFranchise.color,
        "#fbbf24",
      );
      cards.push({
        badge: "Championships",
        title: "Most IPL Titles",
        value: `${mostTitlesFranchise.titleYears.length} Titles`,
        subtitle: `${mostTitlesFranchise.shortName} (${mostTitlesFranchise.titleYears.join(", ")})`,
        color: readableColor,
        path: `/franchises/${mostTitlesFranchise.shortName}`,
      });
    }

    const topWinRateFranchise = [...franchises]
      .filter((f) => f.totalMatchesPlayed > 0)
      .sort((a, b) => (b.winPct || 0) - (a.winPct || 0))[0];
    if (topWinRateFranchise) {
      const readableColor = getReadableColor(
        topWinRateFranchise.color,
        "#34d399",
      );
      cards.push({
        badge: `${topWinRateFranchise.totalMatchesPlayed} Matches`,
        title: "Highest Win Rate",
        value: `${topWinRateFranchise.shortName} • ${topWinRateFranchise.winPct}%`,
        subtitle: `${topWinRateFranchise.totalMatchesWon} wins in ${topWinRateFranchise.totalMatchesPlayed} matches`,
        color: readableColor,
        path: `/franchises/${topWinRateFranchise.shortName}`,
      });
    }

    const topSixes = leaderboards?.mostSixes?.[0];
    if (topSixes?.player) {
      cards.push({
        badge: `${topSixes.season} Power`,
        title: "Most Sixes in a Season",
        value: `${topSixes.sixes} Sixes`,
        subtitle: `${getPlayerDisplayName(topSixes.player)} (${topSixes.team})`,
        color: "#38bdf8",
        path: `/players/${topSixes.player.id}`,
      });
    }

    const topSR = leaderboards?.highestStrikeRate?.[0];
    if (topSR?.player) {
      cards.push({
        badge: `${topSR.season} Impact`,
        title: "Peak Season Strike Rate",
        value: `${Number(topSR.strikeRate).toFixed(1)} SR`,
        subtitle: `${getPlayerDisplayName(topSR.player)} (${topSR.totalRuns} runs)`,
        color: "#facc15",
        path: `/players/${topSR.player.id}`,
      });
    }

    const bestEcon = leaderboards?.bestEconomy?.[0];
    if (bestEcon?.player) {
      cards.push({
        badge: `${bestEcon.season} Control`,
        title: "Best Season Economy",
        value: `${Number(bestEcon.economyRate).toFixed(2)} Econ`,
        subtitle: `${getPlayerDisplayName(bestEcon.player)} (${bestEcon.totalWickets} wkts)`,
        color: "#2dd4bf",
        path: `/players/${bestEcon.player.id}`,
      });
    }

    return cards;
  }, [leaderboards, franchises, sortedFranchises]);

  const featuredFlashpoints = useMemo(() => {
    if (!Array.isArray(flashpoints)) return [];
    return [...flashpoints]
      .sort((a, b) => (b.severity || 0) - (a.severity || 0))
      .slice(0, 3);
  }, [flashpoints]);

  const topLeadersList = useMemo(() => {
    if (!leaderboards) return [];
    const list =
      leaderTab === 0
        ? leaderboards.mostRuns || []
        : leaderboards.mostWickets || [];
    return list.slice(0, 5);
  }, [leaderboards, leaderTab]);

  const summaryItems = [
    {
      label: "Seasons Covered",
      value: summary?.seasonsCovered,
      color: "#38bdf8",
      path: "/seasons/intelligence",
    },
    {
      label: "Matches Analyzed",
      value: summary?.totalMatches,
      color: "#69f0ae",
    },
    {
      label: "Venues Covered",
      value: summary?.totalVenues,
      color: "#f472b6",
      path: "/analytics/venue-mastery",
    },
    {
      label: "Records Tracked",
      value: "50+",
      color: "#c084fc",
      path: "/rankings/leaderboards",
    },
    {
      label: "Franchises",
      value: summary?.totalFranchises,
      color: "#ffb300",
      path: "/franchises/compare",
    },
  ];

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "background.default",
        color: "text.primary",
        pb: 8,
      }}
    >
      <Box
        sx={{
          pt: { xs: 4, sm: 5, md: 6 },
          pb: { xs: 4, sm: 5, md: 6 },
          px: { xs: 2, sm: 3 },
          textAlign: "center",
          position: "relative",
          overflow: "hidden",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          backgroundImage:
            "linear-gradient(to bottom, rgba(10,14,26,0.92) 0%, rgba(10,14,26,0.78) 60%, rgba(10,14,26,0.98) 100%), url(https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?q=80&w=1200&auto=format&fit=crop)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <Box sx={{ position: "relative", zIndex: 1, maxWidth: 880, mx: "auto" }}>
          <Typography
            variant="h1"
            sx={{
              mb: 1,
              fontSize: "clamp(2.1rem, 5vw + 0.5rem, 4.25rem)",
              fontWeight: 800,
              color: "#fff",
              letterSpacing: "-0.02em",
              textShadow: "0 4px 20px rgba(0,0,0,0.6)",
            }}
          >
            IPLPulse
          </Typography>
          <Typography
            variant="h6"
            component="p"
            sx={{
              mb: 4,
              fontWeight: 400,
              color: "rgba(255,255,255,0.85)",
              fontSize: { xs: "0.95rem", sm: "1.08rem", md: "1.15rem" },
              whiteSpace: { xs: "normal", lg: "nowrap" },
              mx: "auto",
            }}
          >
            Every season, every player, records & milestones, auction steals, and iconic rivalries — all in one place.
          </Typography>

          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: { xs: 1.5, sm: 2 },
              maxWidth: 860,
              mx: "auto",
            }}
          >
            {summaryItems.map((item) => (
              <Box
                key={item.label}
                onClick={() => item.path && navigate(item.path)}
                sx={{
                  flex: { xs: "1 1 140px", sm: "1 1 150px" },
                  maxWidth: { xs: "calc(50% - 6px)", sm: 165 },
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: 2,
                  bgcolor: "rgba(17, 24, 39, 0.85)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  cursor: item.path ? "pointer" : "default",
                  transition: "transform 0.2s, border-color 0.2s",
                  "&:hover": item.path
                    ? {
                      transform: "translateY(-2px)",
                      borderColor: item.color,
                    }
                    : {},
                }}
              >
                {loadingSummary ? (
                  <Skeleton
                    variant="text"
                    width="60%"
                    height={32}
                    sx={{ mx: "auto" }}
                  />
                ) : (
                  <Typography
                    variant="h5"
                    component="p"
                    sx={{
                      fontWeight: 800,
                      color: item.color,
                      fontSize: { xs: "1.15rem", sm: "1.45rem" },
                    }}
                  >
                    {item.value ?? "—"}
                  </Typography>
                )}
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    textTransform: "uppercase",
                    letterSpacing: 0.8,
                    fontSize: { xs: "0.65rem", sm: "0.72rem" },
                  }}
                >
                  {item.label}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      <Box sx={{ maxWidth: 1240, mx: "auto", px: { xs: 2, sm: 3 }, mt: 4 }}>
        {hasApiError && (
          <Alert
            severity="warning"
            sx={{ mb: 3, borderRadius: 2 }}
            action={
              <Button color="inherit" size="small" onClick={handleRetryAll}>
                Retry
              </Button>
            }
          >
            Some live IPL data failed to load. Please check your connection and
            retry.
          </Alert>
        )}
        <Box sx={{ mb: 5 }}>
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              mb: 2.5,
              gap: 0.5,
            }}
          >
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{
                fontWeight: 700,
                letterSpacing: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
              }}
            >
              <EmojiEventsIcon fontSize="small" color="secondary" /> Jump to a
              Franchise
            </Typography>
            <Button
              size="small"
              endIcon={<ArrowForwardIcon fontSize="small" />}
              onClick={() => navigate("/franchises/compare")}
            >
              Compare Any Two
            </Button>
          </Box>

          <Box
            sx={{
              display: "flex",
              gap: 1.5,
              justifyContent: { xs: "flex-start", md: "center" },
              overflowX: { xs: "auto", md: "visible" },
              flexWrap: { xs: "nowrap", md: "wrap" },
              pb: { xs: 1, md: 0 },
              scrollSnapType: { xs: "x mandatory", md: "none" },
              "&::-webkit-scrollbar": { height: 5 },
              "&::-webkit-scrollbar-thumb": {
                bgcolor: "rgba(255,255,255,0.15)",
                borderRadius: 3,
              },
            }}
          >
            {loadingFranchises
              ? Array.from({ length: 8 }).map((_, idx) => (
                <Skeleton
                  key={idx}
                  variant="rounded"
                  width={130}
                  height={56}
                  sx={{ flexShrink: 0, borderRadius: 2 }}
                />
              ))
              : sortedFranchises.map((f) => {
                const accentColor = getReadableColor(f.color, "#6366f1");
                return (
                  <Card
                    key={f.id}
                    sx={{
                      flexShrink: 0,
                      minWidth: { xs: 135, sm: 145 },
                      scrollSnapAlign: "start",
                      borderLeft: `3px solid ${accentColor}`,
                      transition: "transform 0.2s, border-color 0.2s",
                      "&:hover": {
                        transform: "translateY(-2px)",
                        borderColor: accentColor,
                      },
                    }}
                  >
                    <CardActionArea
                      onClick={() => navigate(`/franchises/${f.shortName}`)}
                      sx={{ p: 1.25 }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          mb: 0.25,
                        }}
                      >
                        <Typography
                          variant="subtitle2"
                          sx={{ fontWeight: 800, color: accentColor }}
                        >
                          {f.shortName}
                        </Typography>
                        {f.titleYears?.length > 0 && (
                          <Chip
                            label={`${f.titleYears.length}★`}
                            size="small"
                            sx={{
                              height: 18,
                              fontSize: "0.65rem",
                              fontWeight: 700,
                              bgcolor: "rgba(245, 158, 11, 0.16)",
                              color: "#fbbf24",
                            }}
                          />
                        )}
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {f.totalMatchesPlayed > 0
                          ? `${f.winPct}% Win Rate`
                          : "Historical"}
                      </Typography>
                    </CardActionArea>
                  </Card>
                );
              })}
          </Box>
        </Box>

        {(loadingCoincidences || coincidences.length > 0) && (
          <Box sx={{ mb: 5 }}>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{
                fontWeight: 700,
                letterSpacing: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                gap: 1,
                mb: 2.5,
              }}
            >
              <BoltIcon fontSize="small" sx={{ color: "#facc15" }} /> Bizarre IPL
              Feats & Oddities
            </Typography>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(2, minmax(0, 1fr))",
                  lg: "repeat(4, minmax(0, 1fr))",
                },
                gap: 2,
              }}
            >
              {loadingCoincidences
                ? Array.from({ length: 8 }).map((_, idx) => (
                  <Card key={idx} sx={{ p: 2.5, minHeight: 155 }}>
                    <Skeleton variant="text" width="55%" sx={{ mx: "auto" }} />
                    <Skeleton variant="text" width="80%" height={32} sx={{ mx: "auto", my: 1 }} />
                    <Skeleton variant="text" width="90%" sx={{ mx: "auto" }} />
                  </Card>
                ))
                : (showAllOddities ? coincidences : coincidences.slice(0, 8)).map((c) => (
                  <Card
                    key={c.id}
                    sx={{
                      height: "100%",
                      borderTop: `3px solid ${c.color}`,
                      transition: "transform 0.2s, border-color 0.2s",
                      "&:hover": {
                        transform: c.playerId ? "translateY(-3px)" : "none",
                        borderColor: c.color,
                      },
                    }}
                  >
                    <CardActionArea
                      disabled={!c.playerId}
                      onClick={() => c.playerId && navigate(`/players/${c.playerId}`)}
                      sx={{
                        height: "100%",
                        p: 2.25,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        textAlign: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <Chip
                        size="small"
                        label={`${c.icon} ${c.tag}`}
                        sx={{
                          fontWeight: 800,
                          fontSize: "0.7rem",
                          mb: 1,
                          bgcolor: `${c.color}20`,
                          color: c.color,
                        }}
                      />
                      <Typography variant="subtitle1" fontWeight={900} sx={{ lineHeight: 1.2 }}>
                        {c.id === "tied-totals"
                          ? c.headline
                          : getPlayerDisplayName(c.headline)}
                      </Typography>
                      <Typography
                        variant="h6"
                        fontWeight={900}
                        sx={{ color: c.color, my: 0.75 }}
                      >
                        {c.stat}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.45 }}>
                        {c.detail}
                      </Typography>
                    </CardActionArea>
                  </Card>
                ))}
            </Box>
            {coincidences.length > 8 && (
              <Box sx={{ display: "flex", justifyContent: "center", mt: 2.5 }}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setShowAllOddities((prev) => !prev)}
                  sx={{
                    borderRadius: 2.5,
                    px: 3,
                    fontWeight: 700,
                    textTransform: "none",
                  }}
                >
                  {showAllOddities
                    ? "Show Less"
                    : `Show More (${coincidences.length - 8} More)`}
                </Button>
              </Box>
            )}
          </Box>
        )}

        {(loadingTrends || historicalTrends?.series?.length > 0) && (
          <Box sx={{ mb: 5 }}>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{
                fontWeight: 700,
                letterSpacing: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                gap: 1,
                mb: 2.5,
              }}
            >
              <TrendingUpIcon fontSize="small" sx={{ color: "#38bdf8" }} /> IPL
              Historical Evolution (2008–2026)
            </Typography>

            {historicalTrends?.impactComparison && (
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(4, minmax(0, 1fr))",
                  },
                  gap: 2,
                  mb: 2.5,
                }}
              >
                {[
                  {
                    label: "Avg Team Score",
                    pre: historicalTrends.impactComparison.avgTeamScore.pre,
                    post: historicalTrends.impactComparison.avgTeamScore.post,
                    suffix: "",
                    color: "#38bdf8",
                  },
                  {
                    label: "Sixes / 100 Balls",
                    pre: historicalTrends.impactComparison.sixesPer100.pre,
                    post: historicalTrends.impactComparison.sixesPer100.post,
                    suffix: "",
                    color: "#f59e0b",
                  },
                  {
                    label: "200+ Totals Rate",
                    pre: historicalTrends.impactComparison.pct200Plus.pre,
                    post: historicalTrends.impactComparison.pct200Plus.post,
                    suffix: "%",
                    color: "#ef4444",
                  },
                  {
                    label: "Avg Winning Chase",
                    pre: historicalTrends.impactComparison.avgSuccessfulChase.pre,
                    post: historicalTrends.impactComparison.avgSuccessfulChase.post,
                    suffix: "",
                    color: "#10b981",
                  },
                ].map((kpi) => {
                  const diff = Number((kpi.post - kpi.pre).toFixed(1));
                  return (
                    <Card
                      key={kpi.label}
                      sx={{
                        p: { xs: 1.5, sm: 2 },
                        textAlign: "center",
                        borderTop: `3px solid ${kpi.color}`,
                        minWidth: 0,
                      }}
                    >
                      <Typography variant="caption" fontWeight={800} color="text.secondary" display="block">
                        {kpi.label}
                      </Typography>
                      <Typography
                        variant="h5"
                        fontWeight={900}
                        sx={{
                          color: kpi.color,
                          my: 0.5,
                          fontSize: { xs: "1.2rem", sm: "1.5rem" },
                        }}
                      >
                        {kpi.post}{kpi.suffix}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Pre-2023: {kpi.pre}{kpi.suffix} ({diff >= 0 ? "+" : ""}{diff}{kpi.suffix} Impact Era)
                      </Typography>
                    </Card>
                  );
                })}
              </Box>
            )}

            <Card sx={{ p: { xs: 2, sm: 3 } }}>
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  gap: 1,
                  mb: 2.5,
                }}
              >
                {[
                  { label: "Scoring & Power", idx: 0, color: "#38bdf8" },
                  { label: "Toss, Chase & Home Edge", idx: 1, color: "#10b981" },
                  { label: "Winning Team Composition", idx: 2, color: "#a855f7" },
                ].map((t) => (
                  <Chip
                    key={t.idx}
                    label={t.label}
                    clickable
                    onClick={() => setTrendTab(t.idx)}
                    sx={{
                      fontWeight: 700,
                      bgcolor: trendTab === t.idx ? `${t.color}22` : "rgba(255,255,255,0.04)",
                      color: trendTab === t.idx ? t.color : "text.secondary",
                      border: "1px solid",
                      borderColor: trendTab === t.idx ? t.color : "rgba(255,255,255,0.1)",
                    }}
                  />
                ))}
              </Box>

              <Box sx={{ width: "100%", minWidth: 0, height: { xs: 260, sm: 300 } }}>
                {loadingTrends ? (
                  <Skeleton variant="rounded" height={270} />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={historicalTrends?.series || []}
                      margin={{ top: 28, right: 16, left: -12, bottom: 8 }}
                    >
                      <XAxis
                        dataKey="season"
                        stroke="rgba(255,255,255,0.45)"
                        fontSize={11}
                        interval="preserveStartEnd"
                        minTickGap={18}
                      />
                      <YAxis stroke="rgba(255,255,255,0.45)" fontSize={11} width={42} />
                      <ReferenceLine
                        x={2023}
                        stroke="rgba(250, 204, 21, 0.55)"
                        strokeDasharray="4 4"
                        label={{
                          value: "Impact Rule",
                          position: "top",
                          dy: -6,
                          fill: "#facc15",
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid rgba(255,255,255,0.12)",
                          borderRadius: 10,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                      {trendTab === 0 && (
                        <>
                          <Line type="monotone" dataKey="avgTeamScore" name="Avg Team Score" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="pct200Plus" name="200+ Totals (%)" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="sixesPer100" name="Sixes / 100 Balls" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
                        </>
                      )}
                      {trendTab === 1 && (
                        <>
                          <Line type="monotone" dataKey="tossWinPct" name="Toss Winner Win %" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="chaseWinPct" name="Chase Win %" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="homeWinPct" name="Home Ground Win %" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                          <Line type="monotone" dataKey="avgSuccessfulChase" name="Avg Winning Chase" stroke="#c084fc" strokeWidth={2} dot={{ r: 2 }} />
                        </>
                      )}
                      {trendTab === 2 && (
                        <>
                          <Line type="monotone" dataKey="batterRunShare" name="Batter Run Share %" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="allRounderRunShare" name="All-Rounder Run Share %" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="bowlerWicketShare" name="Bowler Wicket Share %" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
                        </>
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </Box>
            </Card>
          </Box>
        )}

        {(loadingMyths || myths.length > 0) && (
          <Box sx={{ mb: 5 }}>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{
                fontWeight: 700,
                letterSpacing: 1.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                gap: 1,
                mb: 2.5,
              }}
            >
              <ScienceIcon fontSize="small" sx={{ color: "#10b981" }} /> IPL Myth
              Buster
            </Typography>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  md: "repeat(2, minmax(0, 1fr))",
                },
                gap: 2,
              }}
            >
              {loadingMyths
                ? Array.from({ length: 8 }).map((_, idx) => (
                  <Card key={idx} sx={{ p: 2.5, minHeight: 140 }}>
                    <Skeleton variant="text" width="35%" />
                    <Skeleton variant="text" width="85%" height={28} sx={{ my: 1 }} />
                    <Skeleton variant="text" width="95%" />
                  </Card>
                ))
                : myths.map((m) => {
                  const verdictColor =
                    m.verdict === "Supported"
                      ? "#10b981"
                      : m.verdict === "Partially Supported"
                        ? "#f59e0b"
                        : m.verdict === "Unsupported"
                          ? "#ef4444"
                          : "#94a3b8";
                  return (
                    <Card
                      key={m.id}
                      sx={{
                        p: { xs: 2, sm: 2.5 },
                        borderLeft: `4px solid ${verdictColor}`,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        minWidth: 0,
                      }}
                    >
                      <Box>
                        <Box
                          sx={{
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 1,
                            mb: 1,
                          }}
                        >
                          <Chip
                            size="small"
                            label={m.verdict}
                            sx={{
                              fontWeight: 800,
                              fontSize: "0.72rem",
                              bgcolor: `${verdictColor}22`,
                              color: verdictColor,
                            }}
                          />
                          <Typography variant="caption" color="text.secondary" fontWeight={700}>
                            {m.sampleSize}
                          </Typography>
                        </Box>
                        <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 0.75, lineHeight: 1.3 }}>
                          {m.claim}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, lineHeight: 1.5 }}>
                          {m.evidence}
                        </Typography>
                      </Box>
                      <Typography
                        variant="caption"
                        sx={{
                          color: verdictColor,
                          fontWeight: 700,
                          pt: 1,
                          borderTop: "1px solid rgba(255,255,255,0.06)",
                        }}
                      >
                        {m.significance}
                      </Typography>
                    </Card>
                  );
                })}
            </Box>
          </Box>
        )}

        <Box sx={{ mb: 5 }}>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{
              fontWeight: 700,
              letterSpacing: 1.5,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              gap: 1,
              mb: 2.5,
            }}
          >
            <TrendingUpIcon fontSize="small" color="secondary" /> Record
            Spotlights
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(4, minmax(0, 1fr))",
              },
              gap: 2,
            }}
          >
            {loadingLeaderboards || loadingFranchises
              ? Array.from({ length: 8 }).map((_, idx) => (
                <Skeleton
                  key={idx}
                  variant="rounded"
                  height={145}
                  sx={{ borderRadius: 2 }}
                />
              ))
              : spotlightCards.map((card, idx) => (
                <Card
                  key={idx}
                  sx={{
                    position: "relative",
                    borderTop: `2px solid ${card.color}`,
                    transition: "transform 0.2s, box-shadow 0.2s",
                    "&:hover": {
                      transform: "translateY(-3px)",
                      boxShadow: `0 8px 24px ${card.color}22`,
                      "& .deep-dive": { opacity: 1 },
                    },
                  }}
                >
                  <CardActionArea
                    onClick={() => navigate(card.path)}
                    sx={{ height: "100%", p: 2 }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        mb: 1.5,
                      }}
                    >
                      <Chip
                        label={card.badge}
                        size="small"
                        sx={{
                          bgcolor: `${card.color}20`,
                          color: card.color,
                          fontWeight: 700,
                          fontSize: "0.7rem",
                          borderRadius: "6px",
                        }}
                      />
                      <Typography
                        className="deep-dive"
                        variant="caption"
                        sx={{
                          color: card.color,
                          opacity: { xs: 0.85, md: 0 },
                          transition: "opacity 0.2s",
                          fontWeight: 600,
                        }}
                      >
                        Explore →
                      </Typography>
                    </Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        display: "block",
                        mb: 0.5,
                        textTransform: "uppercase",
                        letterSpacing: 0.8,
                      }}
                    >
                      {card.title}
                    </Typography>
                    <Typography
                      variant="h5"
                      component="p"
                      sx={{ fontWeight: 800, mb: 0.5, color: card.color }}
                    >
                      {card.value}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      noWrap
                      title={card.subtitle}
                    >
                      {card.subtitle}
                    </Typography>
                  </CardActionArea>
                </Card>
              ))}
          </Box>
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "1.15fr 0.85fr" },
            gap: 3,
            mb: 5,
          }}
        >
          <Card sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: 0.5,
                mb: 1.5,
              }}
            >
              <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                All-Time Single-Season Peaks
              </Typography>
              <Button
                size="small"
                endIcon={<ArrowForwardIcon fontSize="small" />}
                onClick={() => navigate("/rankings/leaderboards")}
              >
                Full Leaderboards
              </Button>
            </Box>

            <Tabs
              value={leaderTab}
              onChange={(_, v) => setLeaderTab(v)}
              centered
              sx={{ mb: 2, minHeight: 36 }}
            >
              <Tab
                label="Most Runs"
                sx={{ minHeight: 36, py: 0.5, fontWeight: 600 }}
              />
              <Tab
                label="Most Wickets"
                sx={{ minHeight: 36, py: 0.5, fontWeight: 600 }}
              />
            </Tabs>

            <Stack divider={<Divider flexItem />} spacing={0.5}>
              {loadingLeaderboards
                ? Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} height={48} />
                ))
                : topLeadersList.map((row, idx) => (
                  <Box
                    key={row.id || idx}
                    onClick={() =>
                      row.player?.id && navigate(`/players/${row.player.id}`)
                    }
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      py: 1.25,
                      px: 1,
                      borderRadius: 1,
                      cursor: row.player?.id ? "pointer" : "default",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.04)" },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                      <Typography
                        variant="subtitle2"
                        sx={{
                          width: 24,
                          fontWeight: 800,
                          color: idx === 0 ? "#fbbf24" : "text.secondary",
                        }}
                      >
                        #{idx + 1}
                      </Typography>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" fontWeight={700} noWrap>
                          {getPlayerDisplayName(row.player)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {row.team} • {row.season}
                        </Typography>
                      </Box>
                    </Box>
                    <Chip
                      label={
                        leaderTab === 0
                          ? `${row.totalRuns} Runs`
                          : `${row.totalWickets} Wkts`
                      }
                      size="small"
                      sx={{
                        fontWeight: 700,
                        bgcolor:
                          leaderTab === 0
                            ? "rgba(251, 146, 60, 0.15)"
                            : "rgba(167, 139, 250, 0.15)",
                        color: leaderTab === 0 ? "#fb923c" : "#a78bfa",
                      }}
                    />
                  </Box>
                ))}
            </Stack>
          </Card>

          <Card sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: 0.5,
                mb: 2,
              }}
            >
              <Typography
                variant="h6"
                component="h2"
                sx={{
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 1,
                }}
              >
                <BoltIcon sx={{ color: "#facc15" }} /> IPL Flashpoints
              </Typography>
              <Button
                size="small"
                endIcon={<ArrowForwardIcon fontSize="small" />}
                onClick={() => navigate("/flashpoints")}
              >
                Explore Archive
              </Button>
            </Box>

            <Stack spacing={1.5}>
              {loadingFlashpoints
                ? Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} height={84} variant="rounded" />
                ))
                : featuredFlashpoints.map((fp) => (
                  <Card
                    key={fp.id}
                    variant="outlined"
                    sx={{
                      bgcolor: "rgba(255,255,255,0.02)",
                      borderColor: "rgba(255,255,255,0.08)",
                      "&:hover": {
                        borderColor: "rgba(250, 204, 21, 0.45)",
                      },
                    }}
                  >
                    <CardActionArea
                      onClick={() => navigate(`/flashpoints/${fp.id}`)}
                      sx={{ p: 1.5 }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          mb: 0.5,
                        }}
                      >
                        <Chip
                          label={fp.year}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: "0.7rem",
                            fontWeight: 700,
                            bgcolor: "rgba(250, 204, 21, 0.16)",
                            color: "#facc15",
                          }}
                        />
                        <Typography variant="caption" color="text.secondary">
                          {fp.category}
                        </Typography>
                      </Box>
                      <Typography
                        variant="subtitle2"
                        fontWeight={700}
                        sx={{ mb: 0.25 }}
                      >
                        {fp.title}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {fp.shortSummary}
                      </Typography>
                    </CardActionArea>
                  </Card>
                ))}
            </Stack>
          </Card>
        </Box>

        <Box>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{
              fontWeight: 700,
              letterSpacing: 1.5,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              gap: 1,
              mb: 2.5,
            }}
          >
            <ScienceIcon fontSize="small" sx={{ color: "#b388ff" }} /> Explore
            All Modules
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
              },
              gap: 2.5,
            }}
          >
            {MODULES.map((mod) => (
              <Card
                key={mod.path}
                sx={{
                  height: "100%",
                  transition: "transform 0.2s, border-color 0.2s",
                  "&:hover": {
                    transform: "translateY(-3px)",
                    borderColor: mod.color,
                    "& .icon-box": {
                      color: mod.color,
                      transform: "scale(1.08)",
                    },
                  },
                }}
              >
                <CardActionArea
                  onClick={() => navigate(mod.path)}
                  sx={{ height: "100%", p: 2 }}
                >
                  <CardContent
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                      height: "100%",
                      p: 0.5,
                    }}
                  >
                    <Box
                      className="icon-box"
                      sx={{
                        mb: 1.5,
                        color: mod.color,
                        transition: "all 0.25s",
                      }}
                    >
                      {mod.icon}
                    </Box>
                    <Typography variant="h6" sx={{ mb: 0.75, fontWeight: 700 }}>
                      {mod.title}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ flexGrow: 1, lineHeight: 1.55 }}
                    >
                      {mod.desc}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

export default Dashboard;
