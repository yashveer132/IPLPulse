import { useState, useMemo } from "react";
import {
  Box,
  Typography,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  List,
  ListItem,
  ListItemAvatar,
  Avatar,
  ListItemText,
  ListItemButton,
  IconButton,
  Chip,
  LinearProgress,
  Stack,
  Button,
} from "@mui/material";
import LoadingCard from "../components/common/LoadingCard.jsx";
import CloseIcon from "@mui/icons-material/Close";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useDynamicRecord } from "../hooks/useRecords.js";
import { recordsApi } from "../api/recordsApi.js";
import { getPlayerDisplayName } from "../utils/playerHelpers.js";
import PageHeader from "../components/common/PageHeader.jsx";

const RECORDS_CONFIG = [
  {
    categoryId: "batting-career",
    title: "🏏 Career Batting",
    records: [
      {
        id: "career-runs",
        title: "Most Career Runs",
        desc: "The absolute run machines of IPL.",
        icon: "👑",
      },
      {
        id: "career-100s",
        title: "Most Hundreds",
        desc: "Triple digit milestones.",
        icon: "💯",
      },
      {
        id: "career-50s",
        title: "Most Fifties",
        desc: "Consistent half-centuries.",
        icon: "🏏",
      },
      {
        id: "career-sixes",
        title: "Most Career Sixes",
        desc: "Sending the ball into orbit.",
        icon: "🚀",
      },
      {
        id: "career-fours",
        title: "Most Career Fours",
        desc: "Finding the gaps perfectly.",
        icon: "🎯",
      },
      {
        id: "career-strike-rate",
        title: "Highest Strike Rate",
        desc: "Min 500 balls faced.",
        icon: "⚡",
      },
      {
        id: "career-average",
        title: "Highest Career Average",
        desc: "Min 30 innings batted.",
        icon: "📈",
      },
      {
        id: "playoff-runs",
        title: "Playoff Run Kings",
        desc: "Most career runs in IPL Playoffs & Finals.",
        icon: "🏆",
      },
    ],
  },
  {
    categoryId: "batting-consistency",
    title: "🛡️ Consistency",
    records: [
      {
        id: "consecutive-50s",
        title: "Most Consecutive 50+ Scores",
        desc: "Unbroken half-century streaks.",
        icon: "🔥",
      },
      {
        id: "consecutive-30s",
        title: "Most Consecutive 30+ Scores",
        desc: "Reliable starts.",
        icon: "🏏",
      },
      {
        id: "seasons-500",
        title: "Most Seasons with 500+ Runs",
        desc: "Year after year dominance.",
        icon: "⭐",
      },
      {
        id: "orange-caps",
        title: "Most Orange Caps",
        desc: "Highest run-getters of the season.",
        icon: "🧢",
      },
    ],
  },
  {
    categoryId: "batting-innings",
    title: "🏏 Innings Batting",
    records: [
      {
        id: "highest-score",
        title: "Highest Individual Score",
        desc: "The greatest single knocks.",
        icon: "🔥",
      },
      {
        id: "fastest-50",
        title: "Fastest 50+ Knocks",
        desc: "Highest Strike Rate (min 50 runs).",
        icon: "🚀",
      },
      {
        id: "fastest-100",
        title: "Fastest 100+ Knocks",
        desc: "Highest Strike Rate (min 100 runs).",
        icon: "💯",
      },
      {
        id: "most-sixes-innings",
        title: "Most Sixes in an Innings",
        desc: "Utter destruction.",
        icon: "🎇",
      },
      {
        id: "most-boundaries-innings",
        title: "Most Boundaries in an Innings",
        desc: "Relentless assault.",
        icon: "⚔️",
      },
    ],
  },
  {
    categoryId: "power-hitting",
    title: "⚡ Power-Hitting",
    records: [
      {
        id: "boundary-runs",
        title: "Most Runs in Boundaries",
        desc: "Total career runs strictly in 4s and 6s.",
        icon: "🎆",
      },
      {
        id: "sixes-per-innings",
        title: "Most Sixes per Innings",
        desc: "Highest average sixes per match (min 30 inns).",
        icon: "🛸",
      },
      {
        id: "six-frequency",
        title: "Six-Hitting Frequency",
        desc: "Most sixes per 100 balls faced.",
        icon: "⚾",
      },
      {
        id: "boundary-percentage",
        title: "Boundary Addiction",
        desc: "Highest % of runs in boundaries.",
        icon: "🤯",
      },
      {
        id: "death-runs",
        title: "Most Death Over Runs",
        desc: "Overs 16-20 total runs.",
        icon: "☠️",
      },
      {
        id: "death-sr",
        title: "Highest Death SR",
        desc: "Striking in the final overs.",
        icon: "📈",
      },
      {
        id: "finisher-chases",
        title: "Most Successful Chases",
        desc: "Not-out in a successful run chase.",
        icon: "👑",
      },
    ],
  },
  {
    categoryId: "bowling-career",
    title: "🎯 Bowling Mastery",
    records: [
      {
        id: "career-wickets",
        title: "Most Career Wickets",
        desc: "The deadliest bowlers in history.",
        icon: "🏹",
      },
      {
        id: "best-figures",
        title: "Best Bowling Figures",
        desc: "Greatest individual spells.",
        icon: "🪄",
      },
      {
        id: "career-dot-balls",
        title: "Most Dot Balls",
        desc: "Creating immense pressure.",
        icon: "🛑",
      },
      {
        id: "career-economy",
        title: "Best Career Economy",
        desc: "Tightest bowlers (min 100 overs bowled).",
        icon: "🔒",
      },
      {
        id: "career-5w",
        title: "Most 5-Wicket Hauls",
        desc: "Taking half the team down.",
        icon: "🖐️",
      },
      {
        id: "powerplay-wickets",
        title: "Most Powerplay Wickets",
        desc: "Striking with the new ball.",
        icon: "🌪️",
      },
      {
        id: "playoff-wickets",
        title: "Playoff Wicket Kings",
        desc: "Most career wickets in IPL Playoffs & Finals.",
        icon: "🏆",
      },
    ],
  },
  {
    categoryId: "venue-records",
    title: "🏟️ Venue Records",
    records: [
      {
        id: "venue-runs",
        title: "Highest Run Scorer at Venue",
        desc: "Masters of their home ground.",
        icon: "🏰",
      },
      {
        id: "venue-wickets",
        title: "Most Wickets at Venue",
        desc: "Deadliest bowlers at a single ground.",
        icon: "🎯",
      },
      {
        id: "venue-sr",
        title: "Highest SR at Venue",
        desc: "Explosive batting at specific stadiums (min 200 balls).",
        icon: "⚡",
      },
      {
        id: "venue-sixes",
        title: "Most Sixes at Venue",
        desc: "Clearing the ropes repeatedly.",
        icon: "🎇",
      },
    ],
  },
  {
    categoryId: "fielding",
    title: "🧤 Fielding Records",
    records: [
      {
        id: "career-catches",
        title: "Most Catches",
        desc: "Safest hands in the tournament.",
        icon: "👐",
      },
      {
        id: "career-stumpings",
        title: "Most Stumpings",
        desc: "Lightning fast behind the stumps.",
        icon: "⚡",
      },
      {
        id: "career-runouts",
        title: "Most Run Outs",
        desc: "Bullseye hits.",
        icon: "🎯",
      },
    ],
  },
  {
    categoryId: "unique",
    title: "🧠 Unique & Crazy Records",
    records: [
      {
        id: "silent-assassin",
        title: "Silent Assassin",
        desc: "Highest % of runs scored without boundaries (min 1,000 runs).",
        icon: "🥷",
      },
      {
        id: "one-man-army",
        title: "One-Man Army",
        desc: "Highest % of team runs in a season.",
        icon: "🛡️",
      },
      {
        id: "nervous-90s",
        title: "Nervous 90s",
        desc: "Most times dismissed in the 90s.",
        icon: "💔",
      },
      {
        id: "dot-ball-survivor",
        title: "Dot Ball Survivor",
        desc: "Most runs despite highest dot-ball percentage.",
        icon: "🐢",
      },
      {
        id: "runs-without-cap",
        title: "Most Runs Without Orange Cap",
        desc: "Consistent excellence, but no cap.",
        icon: "🧢",
      },
      {
        id: "superstar-ducks",
        title: "Most Ducks by a Superstar",
        desc: "Zeros for players with 2000+ career runs.",
        icon: "🦆",
      },
      {
        id: "losing-runs",
        title: "Most Runs in Losing Causes",
        desc: "Heartbreak knocks.",
        icon: "💔",
      },
      {
        id: "losing-wickets",
        title: "Most Wickets in Losing Causes",
        desc: "Lone warriors with the ball.",
        icon: "🗡️",
      },
      {
        id: "runs-before-100",
        title: "Most Runs Before First 100",
        desc: "The longest wait for a century.",
        icon: "⏳",
      },
      {
        id: "most-pom",
        title: "Most Player of the Match",
        desc: "All-time biggest match-winners in IPL history.",
        icon: "🌟",
      },
      {
        id: "all-rounder-doubles",
        title: "All-Rounder Match Doubles",
        desc: "Most matches with 30+ runs & 2+ wickets.",
        icon: "⚡",
      },
      {
        id: "h2h-bunnies",
        title: "Biggest IPL Bunnies",
        desc: "Most times a bowler dismissed one batter.",
        icon: "🐇",
      },
      {
        id: "unluckiest-runouts",
        title: "Unluckiest Run-Out Victims",
        desc: "Batters run out the most times.",
        icon: "🏃",
      },
      {
        id: "all-or-nothing-batters",
        title: "All-or-Nothing Batters",
        desc: "Highest boundary % despite low non-boundary scoring (min 1,000 runs).",
        icon: "💥",
      },
      {
        id: "zero-to-six-bowlers",
        title: "Zero-to-Six Bowlers",
        desc: "Highest dot-ball% paired with explosive scoring-ball volatility (min 100 ov).",
        icon: "🎲",
      },
      {
        id: "unsung-mvp",
        title: "Quiet Match-Winners (Unsung MVP)",
        desc: "Highest cumulative win-impact stats without winning Player of the Match.",
        icon: "🤫",
      },
      {
        id: "century-curse",
        title: "Century Curse",
        desc: "Most IPL centuries scored in losing causes.",
        icon: "💯",
      },
      {
        id: "unlucky-49",
        title: "Unlucky 49",
        desc: "Most times dismissed on exactly 49 runs.",
        icon: "😩",
      },
      {
        id: "last-man-standing",
        title: "Last Man Standing",
        desc: "Most unbeaten innings in losing causes.",
        icon: "🧍",
      },
      {
        id: "silent-performer",
        title: "Silent Performer",
        desc: "Most 50+ scores without winning Player of the Match.",
        icon: "🎭",
      },
      {
        id: "duck-recovery",
        title: "Duck Recovery",
        desc: "Highest batting average in the match immediately after a duck (min 5 ducks).",
        icon: "🦅",
      },
      {
        id: "running-machine",
        title: "Running Machine",
        desc: "Most career runs scored without boundaries (1s, 2s & 3s).",
        icon: "👟",
      },
      {
        id: "foreign-hunter",
        title: "Foreign Hunter",
        desc: "Bowlers with the most dismissals of overseas batters.",
        icon: "🌍",
      },
      {
        id: "expensive-match-winner",
        title: "Expensive Match Winner",
        desc: "Most runs conceded in a spell where the bowler's team still won (min 3 ov).",
        icon: "💸",
      },
      {
        id: "wicketless-economy",
        title: "Wicketless Economy",
        desc: "Best economy rate in a full 4-over spell without taking a wicket.",
        icon: "🔒",
      },
      {
        id: "wicketless-curse",
        title: "Wicketless Curse",
        desc: "Most 4-over spells bowled without taking a single wicket.",
        icon: "🚫",
      },
      {
        id: "one-man-army-match",
        title: "One-Man Army (Single Match)",
        desc: "Highest individual % of a team's total runs in a single IPL match (min 50 runs).",
        icon: "🦁",
      },
      {
        id: "narrowest-defences",
        title: "Last-Over Miracles (≤5 Run Defences)",
        desc: "All-time narrowest run defences in IPL history, led by the winning spell.",
        icon: "🛡️",
      },
      {
        id: "unexpected-heroes",
        title: "Unexpected Heroes",
        desc: "Highest match-winning batting knocks by specialist bowlers.",
        icon: "🦸",
      },
    ],
  },
];

function parseNumericValue(val) {
  if (typeof val === "number") return val;
  if (!val) return 0;
  const cleaned = String(val).replace(/[^0-9.-]/g, "");
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? 0 : num;
}

function RecordModal({ open, onClose, categoryId, record }) {
  const navigate = useNavigate();
  const { data: recordData, isLoading, isError, refetch } = useDynamicRecord(
    open ? categoryId : null,
    open ? record?.id : null,
  );

  const maxVal = useMemo(() => {
    if (!Array.isArray(recordData) || recordData.length === 0) return 0;
    return Math.max(...recordData.map((r) => parseNumericValue(r.value)), 0);
  }, [recordData]);

  if (!record) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "24px",
          background:
            "linear-gradient(135deg, rgba(17, 24, 39, 0.95) 0%, rgba(10, 14, 26, 0.95) 100%)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255, 255, 255, 0.05)",
          boxShadow: "0 20px 50px -12px rgba(0, 0, 0, 0.5)",
        },
      }}
    >
      <DialogTitle
        sx={{
          position: "relative",
          background:
            "linear-gradient(90deg, rgba(99, 102, 241, 0.1), rgba(139, 92, 246, 0.1))",
          color: "text.primary",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
          px: 4.5,
          py: 3,
        }}
      >
        <Box sx={{ textAlign: "center", flex: 1 }}>
          <Typography
            variant="h6"
            fontWeight={800}
            sx={{ textAlign: "center" }}
          >
            {record.icon === "🧢" ? (
              <span
                style={{
                  display: "inline-block",
                  filter: "hue-rotate(145deg) saturate(3) brightness(0.9)",
                  marginRight: "8px",
                }}
              >
                🧢
              </span>
            ) : (
              record.icon + " "
            )}
            {record.title}
          </Typography>
          <Typography
            variant="body2"
            sx={{ opacity: 0.8, textAlign: "center" }}
          >
            {record.desc}
          </Typography>
        </Box>
        <IconButton
          onClick={onClose}
          size="small"
          aria-label="Close modal"
          sx={{
            position: "absolute",
            top: 10,
            right: 10,
            width: 26,
            height: 26,
            bgcolor: "rgba(239, 68, 68, 0.85)",
            color: "white",
            "&:hover": {
              bgcolor: "#dc2626",
            },
          }}
        >
          <CloseIcon sx={{ fontSize: 15 }} />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ p: 0, maxHeight: "60vh", overflowY: "auto" }}>
        {isLoading ? (
          <LoadingCard
            size="medium"
            transparent
            title="Crunching Historical Stats"
            message="Analyzing player statistics and career standouts..."
            minHeight="250px"
          />
        ) : isError ? (
          <Box sx={{ p: 4, textAlign: "center" }}>
            <Typography variant="body1" color="error.main" gutterBottom>
              Failed to load leaderboard data.
            </Typography>
            <Button variant="outlined" size="small" onClick={() => refetch()}>
              Retry
            </Button>
          </Box>
        ) : !recordData || recordData.length === 0 ? (
          <Box sx={{ p: 4, textAlign: "center" }}>
            <Typography variant="body1" color="text.secondary">
              No data found or record calculation not implemented yet.
            </Typography>
          </Box>
        ) : (
          <List disablePadding>
            {recordData.map((item, index) => {
              const numVal = parseNumericValue(item.value);
              const pct =
                maxVal > 0 ? Math.min(100, Math.round((numVal / maxVal) * 100)) : 0;
              return (
                <ListItem key={item.player?.id || index} disablePadding divider>
                  <ListItemButton
                    onClick={() => navigate(`/players/${item.player?.id}`)}
                    sx={{
                      py: 1.75,
                      px: 2.5,
                      flexDirection: "column",
                      alignItems: "stretch",
                      gap: 1,
                      "&:hover": { bgcolor: "rgba(99, 102, 241, 0.08)" },
                    }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        width: "100%",
                        gap: 1.5,
                      }}
                    >
                      <ListItemAvatar sx={{ minWidth: 40 }}>
                        <Avatar
                          sx={{
                            bgcolor:
                              index === 0
                                ? "#f1c40f"
                                : index === 1
                                  ? "#bdc3c7"
                                  : index === 2
                                    ? "#cd7f32"
                                    : "rgba(255, 255, 255, 0.08)",
                            color: index < 3 ? "#000" : "text.primary",
                            width: 34,
                            height: 34,
                            fontSize: "0.9rem",
                            fontWeight: 800,
                          }}
                        >
                          {index + 1}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Typography variant="subtitle1" fontWeight={800} noWrap>
                            {getPlayerDisplayName(item.player)}
                          </Typography>
                        }
                        secondary={item.context || ""}
                        sx={{ my: 0, minWidth: 0 }}
                      />
                      <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                        <Typography
                          variant="h6"
                          fontWeight={900}
                          color={index === 0 ? "#fbbf24" : "primary.main"}
                        >
                          {item.value}
                        </Typography>
                      </Box>
                    </Box>
                    {maxVal > 0 && (
                      <LinearProgress
                        variant="determinate"
                        value={pct}
                        sx={{
                          height: 4,
                          borderRadius: 2,
                          bgcolor: "rgba(255,255,255,0.06)",
                          "& .MuiLinearProgress-bar": {
                            borderRadius: 2,
                            bgcolor:
                              index === 0
                                ? "#fbbf24"
                                : index < 3
                                  ? "#38bdf8"
                                  : "primary.main",
                          },
                        }}
                      />
                    )}
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        )}
      </DialogContent>
    </Dialog>
  );
}

const CATEGORY_ORDER = [
  "unique",
  "batting-career",
  "power-hitting",
  "bowling-career",
  "batting-innings",
  "batting-consistency",
  "venue-records",
  "fielding",
];

const CATEGORY_COLORS = {
  unique: "#c084fc",
  "batting-career": "#fb923c",
  "power-hitting": "#facc15",
  "bowling-career": "#a78bfa",
  "batting-innings": "#f43f5e",
  "batting-consistency": "#38bdf8",
  "venue-records": "#34d399",
  fielding: "#2dd4bf",
};

function Leaderboards() {
  const queryClient = useQueryClient();
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);

  const handleOpenRecord = (categoryId, record) => {
    setSelectedCategory(categoryId);
    setSelectedRecord(record);
  };

  const handleClose = () => {
    setSelectedRecord(null);
  };

  const orderedCategories = useMemo(() => {
    return [...RECORDS_CONFIG].sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.categoryId) -
        CATEGORY_ORDER.indexOf(b.categoryId),
    );
  }, []);

  const totalRecordCount = useMemo(
    () => RECORDS_CONFIG.reduce((sum, cat) => sum + cat.records.length, 0),
    [],
  );

  const visibleSections = useMemo(() => {
    return selectedCategoryFilter === "all"
      ? orderedCategories
      : orderedCategories.filter(
        (c) => c.categoryId === selectedCategoryFilter,
      );
  }, [orderedCategories, selectedCategoryFilter]);

  return (
    <Box sx={{ maxWidth: 1240, mx: "auto", p: { xs: 2, sm: 3 } }}>
      <PageHeader
        title="All-Time IPL Records Vault"
        subtitle="Explore career milestones, single-season peaks, and rare statistical anomalies across IPL history"
      />

      <Box
        sx={{
          display: "flex",
          gap: 1,
          flexWrap: { xs: "nowrap", md: "wrap" },
          overflowX: { xs: "auto", md: "visible" },
          justifyContent: { xs: "flex-start", md: "center" },
          pb: { xs: 1, md: 0 },
          mb: 4,
          "&::-webkit-scrollbar": { height: 4 },
          "&::-webkit-scrollbar-thumb": {
            bgcolor: "rgba(255,255,255,0.15)",
            borderRadius: 2,
          },
        }}
      >
        <Chip
          label={`All Records (${totalRecordCount})`}
          clickable
          onClick={() => setSelectedCategoryFilter("all")}
          sx={{
            flexShrink: 0,
            fontWeight: 800,
            px: 1,
            bgcolor:
              selectedCategoryFilter === "all"
                ? "primary.main"
                : "rgba(255,255,255,0.05)",
            color: selectedCategoryFilter === "all" ? "#fff" : "text.secondary",
            border: "1px solid",
            borderColor:
              selectedCategoryFilter === "all"
                ? "primary.main"
                : "rgba(255,255,255,0.1)",
            "&:hover": {
              bgcolor:
                selectedCategoryFilter === "all"
                  ? "primary.dark"
                  : "rgba(255,255,255,0.1)",
            },
          }}
        />
        {orderedCategories.map((cat) => {
          const isSelected = selectedCategoryFilter === cat.categoryId;
          const accent = CATEGORY_COLORS[cat.categoryId] || "#6366f1";
          return (
            <Chip
              key={cat.categoryId}
              label={`${cat.title} (${cat.records.length})`}
              clickable
              onClick={() => setSelectedCategoryFilter(cat.categoryId)}
              sx={{
                flexShrink: 0,
                fontWeight: 700,
                bgcolor: isSelected ? `${accent}26` : "rgba(255,255,255,0.04)",
                color: isSelected ? accent : "text.secondary",
                border: "1px solid",
                borderColor: isSelected ? accent : "rgba(255,255,255,0.08)",
                "&:hover": {
                  bgcolor: `${accent}18`,
                  color: accent,
                },
              }}
            />
          );
        })}
      </Box>

      {visibleSections.length === 0 ? (
        <Paper
          sx={{
            p: 5,
            borderRadius: 4,
            textAlign: "center",
            bgcolor: "rgba(17, 24, 39, 0.5)",
          }}
        >
          <Typography variant="h6" fontWeight={700} gutterBottom>
            No matching records found
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Try clearing your search or switching back to &ldquo;All Records&rdquo;.
          </Typography>
        </Paper>
      ) : (
        <Stack spacing={5}>
          {visibleSections.map((section) => {
            const accent = CATEGORY_COLORS[section.categoryId] || "#6366f1";
            return (
              <Box key={section.categoryId}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 1.5,
                    mb: 2.5,
                    flexWrap: "wrap",
                  }}
                >
                  <Typography
                    variant="h5"
                    fontWeight={800}
                    sx={{ textAlign: "center" }}
                  >
                    {section.title}
                  </Typography>
                  <Chip
                    label={`${section.records.length} records`}
                    size="small"
                    sx={{
                      fontWeight: 700,
                      fontSize: "0.72rem",
                      bgcolor: `${accent}1A`,
                      color: accent,
                      border: `1px solid ${accent}40`,
                    }}
                  />
                </Box>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "repeat(2, 1fr)",
                      md: "repeat(3, 1fr)",
                    },
                    gap: 2.5,
                    width: "100%",
                    boxSizing: "border-box",
                    "& > *": { minWidth: 0 },
                  }}
                >
                  {section.records.map((record) => (
                    <Paper
                      key={`${section.categoryId}-${record.id}`}
                      onMouseEnter={() => {
                        queryClient.prefetchQuery({
                          queryKey: [
                            "dynamicRecord",
                            section.categoryId,
                            record.id,
                          ],
                          queryFn: () =>
                            recordsApi.getDynamicRecord(
                              section.categoryId,
                              record.id,
                            ),
                          staleTime: 30 * 60 * 1000,
                        });
                      }}
                      onClick={() =>
                        handleOpenRecord(section.categoryId, record)
                      }
                      sx={{
                        p: 2.75,
                        borderRadius: 4,
                        cursor: "pointer",
                        height: "100%",
                        transition: "all 0.2s",
                        border: "1px solid",
                        borderColor: "divider",
                        borderTop: `2px solid ${accent}`,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        textAlign: "center",
                        "&:hover": {
                          transform: "translateY(-4px)",
                          boxShadow: `0 10px 28px ${accent}24`,
                          borderColor: accent,
                          bgcolor: `${accent}0D`,
                        },
                      }}
                    >
                      <Typography
                        variant="h3"
                        sx={{
                          mb: 1.25,
                          filter:
                            record.icon === "🧢"
                              ? "hue-rotate(145deg) saturate(3) brightness(0.9)"
                              : "none",
                        }}
                      >
                        {record.icon}
                      </Typography>
                      <Typography variant="h6" fontWeight={800} gutterBottom>
                        {record.title}
                      </Typography>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mb: 2, flexGrow: 1 }}
                      >
                        {record.desc}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ fontWeight: 700, color: accent }}
                      >
                        View Top 20 Standings →
                      </Typography>
                    </Paper>
                  ))}
                </Box>
              </Box>
            );
          })}
        </Stack>
      )}

      <RecordModal
        open={Boolean(selectedRecord)}
        onClose={handleClose}
        categoryId={selectedCategory}
        record={selectedRecord}
      />
    </Box>
  );
}

export default Leaderboards;
