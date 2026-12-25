import { useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Autocomplete,
  TextField,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  useTheme,
  useMediaQuery,
  IconButton,
  Skeleton,
  Tabs,
  Tab,
} from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import LoadingCard from "../components/common/LoadingCard.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { apiClient } from "../api/index.js";
import PageHeader from "../components/common/PageHeader.jsx";
import {
  getPlayerDisplayName,
  deduplicatePlayers,
} from "../utils/playerHelpers.js";
import KeyboardDoubleArrowRightIcon from "@mui/icons-material/KeyboardDoubleArrowRight";
import CloseIcon from "@mui/icons-material/Close";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";

function HeadToHeadMatchups() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const isXs = useMediaQuery(theme.breakpoints.down("sm"));
  const queryClient = useQueryClient();
  const [player1, setPlayer1] = useState(null);
  const [player2, setPlayer2] = useState(null);
  const [activePair, setActivePair] = useState(null);
  const [dropdownLimit, setDropdownLimit] = useState(60);
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedDeliveries, setSelectedDeliveries] = useState([]);
  const [selectedBatter, setSelectedBatter] = useState(null);
  const [selectedBowler, setSelectedBowler] = useState(null);
  const [labTab, setLabTab] = useState(0);
  const [labPlayer, setLabPlayer] = useState(null);
  const [oppLogDialog, setOppLogDialog] = useState(null);

  const { data: players = [] } = useQuery({
    queryKey: ["players", "directory"],
    queryFn: async () => {
      const res = await apiClient.get("/players?limit=3000");
      const unique = deduplicatePlayers(res.players || []);
      return unique.map((p) => ({
        ...p,
        displayName: getPlayerDisplayName(p),
      }));
    },
    staleTime: 60 * 60 * 1000,
  });

  const { data: topBunnies = [], isLoading: loadingBunnies } = useQuery({
    queryKey: ["dynamicRecord", "unique", "h2h-bunnies"],
    queryFn: () => apiClient.get("/records/unique/h2h-bunnies"),
    staleTime: 30 * 60 * 1000,
  });

  const { data: pvfData, isLoading: loadingPvf } = useQuery({
    queryKey: ["playerVsFranchise", labPlayer?.id],
    queryFn: () => apiClient.get(`/analytics/player-vs-franchise/${labPlayer.id}`),
    enabled: labTab === 1 && Boolean(labPlayer?.id),
    staleTime: 30 * 60 * 1000,
  });

  const { data: ivoData, isLoading: loadingIvo } = useQuery({
    queryKey: ["indianVsOverseas"],
    queryFn: () => apiClient.get("/analytics/indian-vs-overseas"),
    enabled: labTab === 2,
    staleTime: 60 * 60 * 1000,
  });

  const { data: erasData, isLoading: loadingEras } = useQuery({
    queryKey: ["playerCareerEras", labPlayer?.id],
    queryFn: () => apiClient.get(`/analytics/player-eras/${labPlayer.id}`),
    enabled: labTab === 3 && Boolean(labPlayer?.id),
    staleTime: 30 * 60 * 1000,
  });

  const {
    data: stats,
    isLoading: loading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["headToHead", activePair?.p1Id, activePair?.p2Id],
    queryFn: () =>
      apiClient.get(
        `/analytics/head-to-head?batterId=${activePair.p1Id}&bowlerId=${activePair.p2Id}`,
      ),
    enabled: Boolean(activePair?.p1Id && activePair?.p2Id),
    staleTime: 30 * 60 * 1000,
  });

  const searched = Boolean(activePair);

  const handleSearch = (overrideP1, overrideP2) => {
    const bat = overrideP1 && overrideP1.id ? overrideP1 : player1;
    const bowl = overrideP2 && overrideP2.id ? overrideP2 : player2;
    if (bat && bowl) {
      setActivePair({ p1Id: bat.id, p2Id: bowl.id });
    }
  };

  const handleDefaultClick = (p1Name, p2Name) => {
    const findPlayer = (target) => {
      const t = target.toLowerCase();
      return players.find(
        (p) =>
          p.name?.toLowerCase() === t || p.displayName?.toLowerCase() === t,
      );
    };
    const p1 = findPlayer(p1Name);
    const p2 = findPlayer(p2Name);
    if (p1 && p2) {
      setPlayer1(p1);
      setPlayer2(p2);
      setActivePair({ p1Id: p1.id, p2Id: p2.id });
    }
  };

  const handleSwapPlayers = () => {
    if (!player1 && !player2) return;
    const nextP1 = player2;
    const nextP2 = player1;
    setPlayer1(nextP1);
    setPlayer2(nextP2);
    if (nextP1 && nextP2) {
      setActivePair({ p1Id: nextP1.id, p2Id: nextP2.id });
    } else {
      setActivePair(null);
    }
  };

  const getDominance = (data) => {
    if (!data || data.ballsFaced < 15)
      return { label: "Small Sample Size", color: "#9e9e9e" };
    const bpd = data.ballsFaced / (data.dismissals || 0.5);
    if (data.strikeRate > 140 && bpd > 20)
      return { label: "🟢 Batter Dominance", color: "#4caf50" };
    if (data.strikeRate < 115 && bpd < 15)
      return { label: "🔴 Bowler Dominance", color: "#f44336" };
    return { label: "🔥 Fierce Rivalry", color: "#ff9800" };
  };

  const buildTimelineData = (seasonDetails) => {
    if (!seasonDetails) return [];
    const timeline = [];
    let cumulativeRuns = 0;
    const years = Object.keys(seasonDetails).sort(
      (a, b) => parseInt(a) - parseInt(b),
    );
    years.forEach((year) => {
      const deliveries = seasonDetails[year].deliveries || [];
      deliveries.forEach((d) => {
        cumulativeRuns += d.runs;
        timeline.push({
          ball: timeline.length + 1,
          year: year,
          runs: cumulativeRuns,
          runsThisBall: d.runs,
          isWicket: Boolean(d.wicket),
          wicketKind: d.wicket,
        });
      });
    });
    return timeline;
  };

  const CustomWicketDot = (props) => {
    const { cx, cy, payload } = props;
    if (payload.isWicket) {
      return (
        <circle
          cx={cx}
          cy={cy}
          r={5}
          fill="#ff4757"
          stroke="white"
          strokeWidth={2}
        />
      );
    }
    return null;
  };

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <Paper
          sx={{
            p: 1.5,
            bgcolor: "rgba(0,0,0,0.8)",
            color: "white",
            border: "1px solid #444",
          }}
        >
          <Typography variant="body2" fontWeight={800}>
            Ball {data.ball} ({data.year})
          </Typography>
          <Typography variant="body2">
            Runs: {data.runsThisBall} (Total: {data.runs})
          </Typography>
          {data.isWicket && (
            <Typography variant="body2" color="#ff4757" fontWeight={800}>
              WICKET! ({data.wicketKind})
            </Typography>
          )}
        </Paper>
      );
    }
    return null;
  };

  const StatCard = ({ label, value, color = "white", gradient }) => (
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        textAlign: "center",
        borderRadius: 3,
        bgcolor: "rgba(255, 255, 255, 0.02)",
        border: "1px solid rgba(255, 255, 255, 0.05)",
        backdropFilter: "blur(8px)",
        transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        "&:hover": {
          transform: "translateY(-4px)",
          bgcolor: "rgba(255, 255, 255, 0.04)",
          borderColor: color !== "white" ? color : "rgba(99, 102, 241, 0.4)",
          boxShadow: `0 8px 24px ${color !== "white" ? color : "#6366f1"}15`,
        },
      }}
    >
      <Typography
        variant="h3"
        fontWeight={900}
        color={color}
        sx={{
          fontSize: { xs: "1.8rem", sm: "2.2rem", md: "2.8rem" },
          background: gradient ? gradient : "none",
          WebkitBackgroundClip: gradient ? "text" : "none",
          WebkitTextFillColor: gradient ? "transparent" : "inherit",
          lineHeight: 1.2,
          mb: 0.5,
        }}
      >
        {value}
      </Typography>
      <Typography
        variant="overline"
        sx={{
          fontSize: { xs: "0.65rem", sm: "0.7rem" },
          color: "text.secondary",
          fontWeight: 700,
          letterSpacing: 1.2,
        }}
      >
        {label}
      </Typography>
    </Paper>
  );

  const renderSection = (batter, bowler, data) => {
    if (!data) return null;
    const dom = getDominance(data);
    const timelineData = buildTimelineData(data.seasonDetails);
    const title = `🏏 ${batter.name} batting vs ${bowler.name} bowling`;

    // Phase-Trap Matrix & Tactical Scouting Card
    const activePhases = ["Powerplay", "Middle", "Death"]
      .map((phase) => {
        const p = data.phaseDetails?.[phase];
        if (!p || !p.balls) return null;
        const sr = Number(((p.runs / p.balls) * 100).toFixed(1));
        const wkts = p.wkts || 0;
        const trapStatus =
          wkts >= 2 || (wkts >= 1 && sr < 115)
            ? "Bowler Trap"
            : sr >= 145 && wkts <= 1
              ? "Batter Zone"
              : "Balanced Contest";
        return { phase, runs: p.runs, balls: p.balls, wkts, sr, trapStatus };
      })
      .filter(Boolean);

    let scoutingAlert = null;
    if (activePhases.length > 0) {
      const dangerPhase = [...activePhases].sort(
        (a, b) => b.sr - b.wkts * 30 - (a.sr - a.wkts * 30),
      )[0];
      const trapPhase = [...activePhases].sort(
        (a, b) => b.wkts * 35 - b.sr - (a.wkts * 35 - a.sr),
      )[0];
      const topDismissal = Object.entries(data.dismissalDetails || {}).sort(
        (a, b) => b[1] - a[1],
      )[0];
      const dismissalText = topDismissal
        ? ` (Primary threat: ${topDismissal[0]} ×${topDismissal[1]})`
        : "";
      const outLabel = (n) => `${n} out${n === 1 ? "" : "s"}`;
      if (dangerPhase.phase !== trapPhase.phase) {
        if (dangerPhase.sr >= 130) {
          scoutingAlert = `Avoid bowling ${getPlayerDisplayName(bowler)} to ${getPlayerDisplayName(batter)} in ${dangerPhase.phase} (SR ${dangerPhase.sr}, ${outLabel(dangerPhase.wkts)}); deploy in ${trapPhase.phase} where he strikes at ${trapPhase.sr} with ${trapPhase.wkts} dismissal${trapPhase.wkts === 1 ? "" : "s"}${dismissalText}.`;
        } else {
          scoutingAlert = `Best phase to target ${getPlayerDisplayName(batter)} with ${getPlayerDisplayName(bowler)}: ${trapPhase.phase} (SR ${trapPhase.sr}, ${trapPhase.wkts} dismissal${trapPhase.wkts === 1 ? "" : "s"}${dismissalText}), while ${dangerPhase.phase} has been slightly quieter (SR ${dangerPhase.sr}, ${outLabel(dangerPhase.wkts)}).`;
        }
      } else {
        scoutingAlert = `${trapPhase.phase} is the decisive battleground: ${getPlayerDisplayName(batter)} strikes at ${trapPhase.sr} with ${trapPhase.wkts} dismissal${trapPhase.wkts === 1 ? "" : "s"}${dismissalText}.`;
      }
    }

    return (
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, sm: 4 },
          borderRadius: 4,
          bgcolor: "background.paper",
          backgroundImage:
            "radial-gradient(at 0% 0%, rgba(99, 102, 241, 0.12) 0px, transparent 50%), radial-gradient(at 100% 0%, rgba(245, 158, 11, 0.08) 0px, transparent 50%)",
          border: "1px solid",
          borderColor: "divider",
          color: "text.primary",
          mb: 4,
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: 1.5,
            mb: 4,
          }}
        >
          <Typography
            variant="h6"
            fontWeight={800}
            color="text.primary"
            sx={{ fontSize: { xs: "1.1rem", sm: "1.25rem", md: "1.4rem" } }}
          >
            {title}
          </Typography>
          <Chip
            label={dom.label}
            sx={{
              bgcolor: dom.color,
              color: "white",
              fontWeight: 800,
              px: 2,
              py: 2,
              borderRadius: "8px",
              boxShadow: `0 4px 14px ${dom.color}44`,
              fontSize: "0.85rem",
              textTransform: "uppercase",
              letterSpacing: 0.5,
            }}
          />
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
            },
            gap: { xs: 2, sm: 3 },
            mb: 3,
          }}
        >
          <StatCard label="Runs" value={data.runsScored} />
          <StatCard label="Balls" value={data.ballsFaced} />
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              textAlign: "center",
              borderRadius: 3,
              bgcolor: "rgba(255, 255, 255, 0.02)",
              border: "1px solid rgba(255, 255, 255, 0.05)",
              backdropFilter: "blur(8px)",
              transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
              "&:hover": {
                transform: "translateY(-4px)",
                bgcolor: "rgba(255, 255, 255, 0.04)",
                borderColor:
                  data.dismissals > 0 ? "#ef4444" : "rgba(255, 255, 255, 0.15)",
                boxShadow: `0 8px 24px ${data.dismissals > 0 ? "#ef4444" : "#ffffff"}15`,
              },
            }}
          >
            <Typography
              variant="h3"
              fontWeight={900}
              color={data.dismissals > 0 ? "#ef4444" : "text.primary"}
              sx={{
                fontSize: { xs: "1.8rem", sm: "2.2rem", md: "2.8rem" },
                lineHeight: 1.2,
                mb: 0.5,
              }}
            >
              {data.dismissals}
            </Typography>
            <Typography
              variant="overline"
              sx={{
                fontSize: { xs: "0.65rem", sm: "0.7rem" },
                color: "text.secondary",
                fontWeight: 700,
                letterSpacing: 1.2,
              }}
            >
              Dismissals
            </Typography>
            {data.dismissalDetails &&
              Object.keys(data.dismissalDetails).length > 0 && (
                <Box
                  sx={{
                    mt: 1.5,
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "center",
                    gap: 0.5,
                  }}
                >
                  {Object.entries(data.dismissalDetails).map(
                    ([kind, count]) => (
                      <Chip
                        key={kind}
                        label={`${kind}: ${count}`}
                        size="small"
                        sx={{
                          fontSize: "0.6rem",
                          height: 18,
                          bgcolor: "rgba(255, 255, 255, 0.08)",
                          color: "text.secondary",
                          fontWeight: 700,
                          border: "1px solid rgba(255, 255, 255, 0.05)",
                        }}
                      />
                    ),
                  )}
                </Box>
              )}
          </Paper>
          <StatCard label="Strike Rate" value={data.strikeRate?.toFixed(1)} />
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
            },
            gap: { xs: 2, sm: 3 },
            mb: 4,
          }}
        >
          <StatCard
            label="True Average"
            value={
              data.dismissals > 0
                ? (data.runsScored / data.dismissals).toFixed(1)
                : "-"
            }
            color="#10b981"
            gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
          />
          <StatCard
            label="Dot Ball %"
            value={
              data.ballsFaced > 0
                ? ((data.dotBalls / data.ballsFaced) * 100).toFixed(1) + "%"
                : "0%"
            }
            color="#f59e0b"
            gradient="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
          />
          <StatCard
            label="Boundary Run %"
            value={
              data.runsScored > 0
                ? (
                  ((data.fours * 4 + data.sixes * 6) / data.runsScored) *
                  100
                ).toFixed(1) + "%"
                : "0%"
            }
            color="#3b82f6"
            gradient="linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)"
          />
          <StatCard
            label="Fours / Sixes"
            value={`${data.fours} / ${data.sixes}`}
            color="#a855f7"
            gradient="linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)"
          />
        </Box>

        {data.phaseDetails && (
          <Box sx={{ mb: 4 }}>
            <Typography
              variant="subtitle2"
              fontWeight={700}
              color="rgba(255,255,255,0.6)"
              sx={{
                mb: 3,
                letterSpacing: 1,
                textTransform: "uppercase",
                textAlign: "center",
                display: "block",
                width: "100%",
              }}
            >
              Phase Mastery Breakdown
            </Typography>
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                gap: 2,
                flexWrap: "wrap",
              }}
            >
              {["Powerplay", "Middle", "Death"].map((phase) => {
                const pData = data.phaseDetails[phase];
                if (!pData || pData.balls === 0) return null;
                const phaseLabel =
                  phase === "Powerplay"
                    ? "Powerplay (1-6)"
                    : phase === "Middle"
                      ? "Middle Overs (7-15)"
                      : "Death Overs (16-20)";
                const pSr =
                  pData.balls > 0
                    ? ((pData.runs / pData.balls) * 100).toFixed(1)
                    : 0;
                return (
                  <Box
                    key={phase}
                    sx={{
                      flex: 1,
                      minWidth: { xs: "100%", sm: 140 },
                      p: 2,
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 2,
                      textAlign: "center",
                      bgcolor: "rgba(255,255,255,0.03)",
                    }}
                  >
                    <Typography
                      variant="caption"
                      fontWeight={800}
                      color="#f59e0b"
                      display="block"
                      mb={1.5}
                    >
                      {phaseLabel}
                    </Typography>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "repeat(2, minmax(0, 1fr))",
                          lg: "repeat(4, minmax(0, 1fr))",
                        },
                        gap: 1.5,
                        justifyItems: "center",
                        alignItems: "center",
                      }}
                    >
                      <Box>
                        <Typography
                          variant="h5"
                          fontWeight={800}
                          sx={{
                            fontSize: {
                              xs: "1.1rem",
                              sm: "1.3rem",
                              md: "1.5rem",
                            },
                          }}
                        >
                          {pData.runs}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="rgba(255,255,255,0.5)"
                          display="block"
                        >
                          Runs
                        </Typography>
                      </Box>
                      <Box>
                        <Typography
                          variant="h5"
                          fontWeight={800}
                          sx={{
                            fontSize: {
                              xs: "1.1rem",
                              sm: "1.3rem",
                              md: "1.5rem",
                            },
                          }}
                        >
                          {pData.balls}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="rgba(255,255,255,0.5)"
                          display="block"
                        >
                          Balls
                        </Typography>
                      </Box>
                      <Box>
                        <Typography
                          variant="h5"
                          fontWeight={800}
                          color={pData.wkts > 0 ? "#ff4757" : "inherit"}
                          sx={{
                            fontSize: {
                              xs: "1.1rem",
                              sm: "1.3rem",
                              md: "1.5rem",
                            },
                          }}
                        >
                          {pData.wkts}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="rgba(255,255,255,0.5)"
                          display="block"
                        >
                          Wkts
                        </Typography>
                      </Box>
                      <Box>
                        <Typography
                          variant="h5"
                          fontWeight={800}
                          color="#4dabf5"
                          sx={{
                            fontSize: {
                              xs: "1.1rem",
                              sm: "1.3rem",
                              md: "1.5rem",
                            },
                          }}
                        >
                          {pSr}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="rgba(255,255,255,0.5)"
                          display="block"
                        >
                          SR
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                );
              })}
            </Box>

            {activePhases.length > 0 && (
              <Box
                sx={{
                  mt: 2.5,
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: "rgba(99, 102, 241, 0.06)",
                  border: "1px solid rgba(99, 102, 241, 0.22)",
                }}
              >
                <Typography
                  variant="subtitle2"
                  fontWeight={900}
                  sx={{
                    textTransform: "uppercase",
                    letterSpacing: 1.2,
                    color: "#f59e0b",
                    textAlign: "center",
                    mb: 1,
                  }}
                >
                  Tactical Scouting Card & Phase-Trap Matrix
                </Typography>
                {scoutingAlert && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ lineHeight: 1.55, textAlign: "center" }}
                  >
                    {scoutingAlert}
                  </Typography>
                )}
              </Box>
            )}
          </Box>
        )}

        {data.seasonDetails && Object.keys(data.seasonDetails).length > 0 && (
          <Box
            sx={{
              mt: 4,
              pt: 3,
              borderTop: "1px solid",
              borderColor: "divider",
            }}
          >
            <Typography
              variant="subtitle1"
              fontWeight={700}
              color="text.secondary"
              sx={{
                mb: 2.5,
                textAlign: "center",
                display: "block",
                width: "100%",
                textTransform: "uppercase",
                letterSpacing: 1,
                fontSize: "0.85rem",
              }}
            >
              Year-by-Year Breakdown (Click for log)
            </Typography>
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 1.5,
                justifyContent: "center",
              }}
            >
              {Object.entries(data.seasonDetails)
                .sort(([yearA], [yearB]) => parseInt(yearA) - parseInt(yearB))
                .map(([year, sData]) => {
                  if (sData.balls === 0) return null;
                  return (
                    <Box
                      key={year}
                      onClick={() => {
                        if (sData.deliveries && sData.deliveries.length > 0) {
                          setSelectedYear(year);
                          setSelectedDeliveries(sData.deliveries);
                          setSelectedBatter(batter);
                          setSelectedBowler(bowler);
                        }
                      }}
                      sx={{
                        p: 2,
                        bgcolor: "rgba(255, 255, 255, 0.02)",
                        border: "1px solid rgba(255, 255, 255, 0.05)",
                        borderRadius: 2.5,
                        textAlign: "center",
                        minWidth: 110,
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                        "&:hover": {
                          bgcolor: "rgba(99, 102, 241, 0.08)",
                          borderColor: "rgba(99, 102, 241, 0.3)",
                          transform: "translateY(-2px)",
                        },
                      }}
                    >
                      <Typography
                        variant="body2"
                        fontWeight={800}
                        color="secondary.main"
                      >
                        {year}
                      </Typography>
                      <Typography
                        variant="body1"
                        fontWeight={750}
                        sx={{ mt: 0.5 }}
                      >
                        {sData.runs}{" "}
                        <span
                          style={{
                            fontSize: "0.75rem",
                            opacity: 0.7,
                            fontWeight: 500,
                          }}
                        >
                          ({sData.balls})
                        </span>
                      </Typography>
                      {sData.wkts > 0 && (
                        <Chip
                          label={`${sData.wkts} WKT`}
                          size="small"
                          sx={{
                            mt: 1,
                            height: 18,
                            fontSize: "0.6rem",
                            fontWeight: 800,
                            bgcolor: "error.main",
                            color: "white",
                          }}
                        />
                      )}
                    </Box>
                  );
                })}
            </Box>
          </Box>
        )}
      </Paper>
    );
  };

  return (
    <Box
      sx={{
        maxWidth: 1200,
        mx: "auto",
        px: { xs: 2, sm: 3 },
        pt: { xs: 1, md: 2 },
        pb: 6,
      }}
    >
      <PageHeader
        title="Head-to-Head Lab"
        subtitle="Compare Batter vs Bowler, Player vs Franchise, Indian vs Overseas, and Career Eras"
      />

      <Paper
        elevation={0}
        sx={{
          mb: 3,
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
          overflow: "hidden",
        }}
      >
        <Tabs
          value={labTab}
          onChange={(_e, v) => setLabTab(v)}
          variant={isMobile ? "scrollable" : "standard"}
          scrollButtons={isMobile ? "auto" : false}
          allowScrollButtonsMobile
          centered={!isMobile}
          sx={{
            width: "100%",
            "& .MuiTab-root": {
              fontWeight: 800,
              textTransform: "none",
              fontSize: { xs: "0.85rem", sm: "0.95rem" },
              py: 1.75,
            },
          }}
        >
          <Tab label="Batter vs Bowler" />
          <Tab label="Player vs Franchise" />
          <Tab label="Indian vs Overseas" />
          <Tab label="Career Eras" />
        </Tabs>
      </Paper>

      {labTab === 0 && (
        <>
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2.5, sm: 4 },
              borderRadius: 4,
              bgcolor: "background.paper",
              border: "1px solid",
              borderColor: "divider",
              mb: 4,
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexDirection: { xs: "column", md: "row" },
                justifyContent: "center",
                alignItems: "center",
                gap: 2.5,
                width: "100%",
              }}
            >
              <Box
                sx={{ flex: 1, width: "100%", maxWidth: { xs: "100%", md: 350 } }}
              >
                <Autocomplete
                  fullWidth
                  options={players}
                  getOptionLabel={(option) => option.displayName || option.name || ""}
                  filterOptions={(options, state) => {
                    const query = (state.inputValue || "").trim().toLowerCase();
                    if (!query) return options.slice(0, dropdownLimit);
                    return options.filter((option) => {
                      if (!option) return false;
                      const displayName = (
                        option.displayName ||
                        option.name ||
                        ""
                      ).toLowerCase();
                      return displayName.includes(query);
                    });
                  }}
                  onClose={() => setDropdownLimit(60)}
                  slotProps={{
                    listbox: {
                      onScroll: (event) => {
                        const node = event.currentTarget;
                        if (
                          node.scrollTop + node.clientHeight >=
                          node.scrollHeight - 40
                        ) {
                          setDropdownLimit((prev) =>
                            prev < players.length
                              ? Math.min(players.length, prev + 60)
                              : prev,
                          );
                        }
                      },
                    },
                  }}
                  value={player1}
                  onChange={(e, val) => {
                    setPlayer1(val);
                    setActivePair(null);
                  }}
                  renderOption={(props, option) => {
                    const { key, ...optionProps } = props;
                    return (
                      <Box
                        key={key}
                        component="li"
                        {...optionProps}
                        sx={{
                          justifyContent: "center !important",
                          textAlign: "center !important",
                          borderBottom: "1px solid",
                          borderColor: "divider",
                          py: 1,
                        }}
                      >
                        {option.displayName || option.name}
                      </Box>
                    );
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Select Player 1"
                      variant="outlined"
                    />
                  )}
                />
              </Box>
              <IconButton
                onClick={handleSwapPlayers}
                aria-label="Swap players"
                sx={{
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "rgba(255,255,255,0.03)",
                  "&:hover": { bgcolor: "rgba(99, 102, 241, 0.15)" },
                }}
              >
                <SwapHorizIcon />
              </IconButton>
              <Box
                sx={{ flex: 1, width: "100%", maxWidth: { xs: "100%", md: 350 } }}
              >
                <Autocomplete
                  fullWidth
                  options={players}
                  getOptionLabel={(option) => option.displayName || option.name || ""}
                  filterOptions={(options, state) => {
                    const query = (state.inputValue || "").trim().toLowerCase();
                    if (!query) return options.slice(0, dropdownLimit);
                    return options.filter((option) => {
                      if (!option) return false;
                      const displayName = (
                        option.displayName ||
                        option.name ||
                        ""
                      ).toLowerCase();
                      return displayName.includes(query);
                    });
                  }}
                  onClose={() => setDropdownLimit(60)}
                  slotProps={{
                    listbox: {
                      onScroll: (event) => {
                        const node = event.currentTarget;
                        if (
                          node.scrollTop + node.clientHeight >=
                          node.scrollHeight - 40
                        ) {
                          setDropdownLimit((prev) =>
                            prev < players.length
                              ? Math.min(players.length, prev + 60)
                              : prev,
                          );
                        }
                      },
                    },
                  }}
                  value={player2}
                  onChange={(e, val) => {
                    setPlayer2(val);
                    setActivePair(null);
                  }}
                  renderOption={(props, option) => {
                    const { key, ...optionProps } = props;
                    return (
                      <Box
                        key={key}
                        component="li"
                        {...optionProps}
                        sx={{
                          justifyContent: "center !important",
                          textAlign: "center !important",
                          borderBottom: "1px solid",
                          borderColor: "divider",
                          py: 1,
                        }}
                      >
                        {option.displayName || option.name}
                      </Box>
                    );
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Select Player 2"
                      variant="outlined"
                    />
                  )}
                />
              </Box>
              <Button
                variant="contained"
                onClick={handleSearch}
                disabled={!player1 || !player2 || loading}
                sx={{
                  height: 56,
                  px: 4,
                  fontSize: "1rem",
                  fontWeight: 700,
                  borderRadius: 2,
                  whiteSpace: "nowrap",
                  width: { xs: "100%", md: "auto" },
                  bgcolor: "primary.main",
                  "&:hover": {
                    bgcolor: "primary.dark",
                  },
                }}
              >
                {loading ? "Searching..." : "Analyze Matchup"}
              </Button>
            </Box>

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                mt: 3,
                pt: 2.5,
                borderTop: "1px solid",
                borderColor: "divider",
                width: "100%",
                overflowX: "auto",
                scrollbarWidth: "none",
                "&::-webkit-scrollbar": { display: "none" },
                flexWrap: "nowrap",
                whiteSpace: "nowrap",
              }}
            >
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  textTransform: "uppercase",
                  fontSize: "0.75rem",
                  mr: 1,
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 0.5,
                  "& .MuiSvgIcon-root": {
                    animation: "slideRight 1.5s infinite ease-in-out",
                  },
                  "@keyframes slideRight": {
                    "0%": { transform: "translateX(0)" },
                    "50%": { transform: "translateX(4px)" },
                    "100%": { transform: "translateX(0)" },
                  },
                }}
              >
                Iconic Rivalries
                <KeyboardDoubleArrowRightIcon sx={{ fontSize: 15 }} />
              </Typography>
              {[
                { label: "Dhoni vs Bumrah", p1: "MS Dhoni", p2: "JJ Bumrah" },
                { label: "Kohli vs Narine", p1: "V Kohli", p2: "SP Narine" },
                { label: "ABD vs Rashid", p1: "AB de Villiers", p2: "Rashid Khan" },
                { label: "Russell vs Bhuvi", p1: "AD Russell", p2: "B Kumar" },
                { label: "Rohit vs Mishra", p1: "RG Sharma", p2: "A Mishra" },
                { label: "Warner vs Ashwin", p1: "DA Warner", p2: "R Ashwin" },
                {
                  label: "Gayle vs Harbhajan",
                  p1: "CH Gayle",
                  p2: "Harbhajan Singh",
                },
                { label: "Dhawan vs Chawla", p1: "S Dhawan", p2: "PP Chawla" },
              ].map((rivalry) => (
                <Chip
                  key={rivalry.label}
                  label={rivalry.label}
                  onClick={() => handleDefaultClick(rivalry.p1, rivalry.p2)}
                  clickable
                  sx={{
                    fontWeight: 750,
                    px: 1.5,
                    height: 32,
                    bgcolor: "rgba(99, 102, 241, 0.08)",
                    color: "#818cf8",
                    border: "1px solid rgba(99, 102, 241, 0.2)",
                    flexShrink: 0,
                    "&:hover": {
                      bgcolor: "primary.main",
                      color: "white",
                      transform: "translateY(-1.5px)",
                      boxShadow: "0 4px 12px rgba(99, 102, 241, 0.35)",
                    },
                    transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                />
              ))}
            </Box>
          </Paper>

          {loading && (
            <LoadingCard
              title="Head-to-Head Analytics"
              message="Running machine learning simulation & historical match breakdown..."
              minHeight="350px"
            />
          )}

          {!loading && !searched && (
            <Box sx={{ mt: 2 }}>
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
                Most One-Sided Rivalries in IPL History (Click to Analyze)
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
                {loadingBunnies
                  ? Array.from({ length: 6 }).map((_, idx) => (
                    <Skeleton
                      key={idx}
                      variant="rounded"
                      height={130}
                      sx={{ borderRadius: 3 }}
                    />
                  ))
                  : topBunnies.slice(0, 6).map((item, idx) => {
                    const bowlerObj = item.player;
                    const batterObj = item.opponent;
                    return (
                      <Paper
                        key={`${bowlerObj?.id}-${batterObj?.id}-${idx}`}
                        onMouseEnter={() => {
                          if (batterObj?.id && bowlerObj?.id) {
                            queryClient.prefetchQuery({
                              queryKey: [
                                "headToHead",
                                batterObj.id,
                                bowlerObj.id,
                              ],
                              queryFn: () =>
                                apiClient.get(
                                  `/analytics/head-to-head?batterId=${batterObj.id}&bowlerId=${bowlerObj.id}`,
                                ),
                              staleTime: 30 * 60 * 1000,
                            });
                          }
                        }}
                        onClick={() => {
                          if (batterObj?.id && bowlerObj?.id) {
                            const p1Obj =
                              players.find((p) => p.id === batterObj.id) || {
                                ...batterObj,
                                displayName: getPlayerDisplayName(batterObj),
                              };
                            const p2Obj =
                              players.find((p) => p.id === bowlerObj.id) || {
                                ...bowlerObj,
                                displayName: getPlayerDisplayName(bowlerObj),
                              };
                            setPlayer1(p1Obj);
                            setPlayer2(p2Obj);
                            setActivePair({
                              p1Id: batterObj.id,
                              p2Id: bowlerObj.id,
                            });
                          }
                        }}
                        sx={{
                          p: 2.5,
                          borderRadius: 3,
                          cursor:
                            batterObj?.id && bowlerObj?.id
                              ? "pointer"
                              : "default",
                          textAlign: "center",
                          borderTop: "2px solid #ef4444",
                          bgcolor: "rgba(17, 24, 39, 0.7)",
                          transition: "transform 0.2s, border-color 0.2s",
                          "&:hover": {
                            transform: "translateY(-3px)",
                            borderColor: "#f87171",
                          },
                        }}
                      >
                        <Chip
                          label={`${item.value} Dismissals`}
                          size="small"
                          sx={{
                            mb: 1,
                            fontWeight: 800,
                            bgcolor: "rgba(239, 68, 68, 0.16)",
                            color: "#f87171",
                          }}
                        />
                        <Typography variant="subtitle1" fontWeight={800}>
                          {getPlayerDisplayName(batterObj)} vs{" "}
                          {getPlayerDisplayName(bowlerObj)}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: "block", mt: 0.5 }}
                        >
                          {item.context}
                        </Typography>
                      </Paper>
                    );
                  })}
              </Box>
            </Box>
          )}

          {!loading && isError && searched && (
            <Box sx={{ py: 4, textAlign: "center" }}>
              <EmptyState
                title="Unable to Load Matchup"
                description="Something went wrong while fetching this head-to-head matchup."
              />
              <Button
                variant="contained"
                sx={{ mt: 2 }}
                onClick={() => refetch()}
              >
                Retry
              </Button>
            </Box>
          )}

          {!loading && !isError && stats && (
            <Box sx={{ mt: 4 }}>
              {renderSection(stats.player1, stats.player2, stats.p1Batting)}
              {renderSection(stats.player2, stats.player1, stats.p2Batting)}

              {!stats.p1Batting && !stats.p2Batting && (
                <Paper sx={{ p: 4, textAlign: "center", borderRadius: 4 }}>
                  <Typography variant="h6" color="text.secondary">
                    No ball-by-ball data found between these two players.
                  </Typography>
                </Paper>
              )}
            </Box>
          )}

          {!loading && !isError && !stats && searched && (
            <Paper sx={{ p: 4, textAlign: "center", borderRadius: 4 }}>
              <Typography variant="h6" color="text.secondary">
                No historical matchups found between these two players.
              </Typography>
            </Paper>
          )}
        </>
      )}

      {(labTab === 1 || labTab === 3) && (
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2, sm: 3.5 },
            mb: 4,
            borderRadius: 4,
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Box sx={{ maxWidth: 460, mx: "auto", mb: 2 }}>
            <Autocomplete
              options={players}
              getOptionLabel={(opt) => opt.displayName || opt.name}
              value={labPlayer}
              onChange={(_e, val) => setLabPlayer(val)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={
                    labTab === 1
                      ? "Select Player for Franchise & Former-Team Splits"
                      : "Select Player for Career Era Comparison"
                  }
                  size="small"
                />
              )}
            />
          </Box>
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 1,
            }}
          >
            {["V Kohli", "RG Sharma", "MS Dhoni", "KL Rahul", "JJ Bumrah", "SP Narine"].map(
              (name) => {
                const match = players.find((p) => p.name === name);
                if (!match) return null;
                return (
                  <Chip
                    key={name}
                    label={match.displayName || match.name}
                    size="small"
                    clickable
                    color={labPlayer?.id === match.id ? "primary" : "default"}
                    variant={labPlayer?.id === match.id ? "filled" : "outlined"}
                    onClick={() => setLabPlayer(match)}
                    sx={{ fontWeight: 700 }}
                  />
                );
              },
            )}
          </Box>
        </Paper>
      )}

      {labTab === 1 && (
        <Box>
          {!labPlayer ? (
            <EmptyState
              title="Select a Player"
              description="Choose any player above to see their batting & bowling splits against every IPL franchise and their former teams."
            />
          ) : loadingPvf ? (
            <LoadingCard title="Loading Franchise Splits" message="Aggregating match-by-match stats..." />
          ) : pvfData ? (
            <Paper
              elevation={0}
              sx={{
                p: { xs: 2, sm: 3.5 },
                borderRadius: 4,
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Box sx={{ textAlign: "center", mb: 3 }}>
                <Typography variant="h5" fontWeight={900}>
                  {getPlayerDisplayName(pvfData.player)} vs All Franchises
                </Typography>
                {pvfData.formerTeams?.length > 0 && (
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: 1,
                      mt: 1.5,
                    }}
                  >
                    <Typography variant="caption" fontWeight={700} color="text.secondary">
                      Former Franchises (Revenge Mode):
                    </Typography>
                    {pvfData.formerTeams.map((ft) => (
                      <Chip
                        key={ft}
                        size="small"
                        label={ft}
                        sx={{
                          fontWeight: 800,
                          bgcolor: "rgba(245, 158, 11, 0.16)",
                          color: "#fbbf24",
                        }}
                      />
                    ))}
                  </Box>
                )}
              </Box>
              <TableContainer sx={{ overflowX: "auto" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>Opponent</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>Matches</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>Runs</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>Avg</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>SR</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>HS</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>50s / 100s</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>Wkts</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>Econ</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 800 }}>Best</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pvfData.opponents.map((opp) => (
                      <TableRow
                        key={opp.opponent}
                        hover
                        onClick={() => setOppLogDialog(opp)}
                        sx={{ cursor: "pointer" }}
                      >
                        <TableCell align="center" sx={{ fontWeight: 800, whiteSpace: "nowrap" }}>
                          {opp.opponent}
                          {opp.isFormerTeam && (
                            <Chip
                              size="small"
                              label="Former"
                              sx={{
                                ml: 1,
                                height: 18,
                                fontSize: "0.65rem",
                                fontWeight: 800,
                                bgcolor: "rgba(245, 158, 11, 0.18)",
                                color: "#fbbf24",
                              }}
                            />
                          )}
                        </TableCell>
                        <TableCell align="center">{opp.matches}</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 800 }}>{opp.runs}</TableCell>
                        <TableCell align="center">{opp.avg}</TableCell>
                        <TableCell align="center">{opp.sr}</TableCell>
                        <TableCell align="center">{opp.highScore}</TableCell>
                        <TableCell align="center">{opp.fifties} / {opp.hundreds}</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 800 }}>{opp.wickets}</TableCell>
                        <TableCell align="center">{opp.inningsBowl > 0 ? opp.econ : "—"}</TableCell>
                        <TableCell align="center">{opp.bestBowling}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          ) : null}
        </Box>
      )}

      {labTab === 2 && (
        <Box>
          {loadingIvo ? (
            <LoadingCard title="Loading Nationality Split" message="Comparing Indian vs Overseas IPL impact..." />
          ) : ivoData ? (
            <Box>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
                  gap: 2.5,
                  mb: 4,
                }}
              >
                {[
                  { label: "Indian Players", stats: ivoData.summary.Indian, color: "#38bdf8" },
                  { label: "Overseas Players", stats: ivoData.summary.Overseas, color: "#f59e0b" },
                ].map((side) => (
                  <Paper
                    key={side.label}
                    elevation={0}
                    sx={{
                      p: { xs: 2.5, sm: 3 },
                      borderRadius: 4,
                      border: "1px solid",
                      borderColor: "divider",
                      borderTop: `4px solid ${side.color}`,
                      textAlign: "center",
                    }}
                  >
                    <Typography variant="h6" fontWeight={900} sx={{ color: side.color, mb: 2 }}>
                      {side.label}
                    </Typography>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: {
                          xs: "repeat(2, minmax(0, 1fr))",
                          sm: "repeat(3, minmax(0, 1fr))",
                        },
                        gap: 2,
                      }}
                    >
                      <Box>
                        <Typography variant="h5" fontWeight={900}>
                          {side.stats.runs.toLocaleString()}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Total Runs</Typography>
                      </Box>
                      <Box>
                        <Typography variant="h5" fontWeight={900}>
                          {side.stats.wickets.toLocaleString()}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Total Wkts</Typography>
                      </Box>
                      <Box>
                        <Typography variant="h5" fontWeight={900}>
                          {side.stats.potm.toLocaleString()}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">POTM Awards</Typography>
                      </Box>
                      <Box>
                        <Typography variant="h6" fontWeight={800}>
                          {side.stats.sixes.toLocaleString()}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Sixes</Typography>
                      </Box>
                      <Box>
                        <Typography variant="h6" fontWeight={800}>
                          {side.stats.avgSr}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Avg SR</Typography>
                      </Box>
                      <Box>
                        <Typography variant="h6" fontWeight={800}>
                          {side.stats.avgEcon}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Avg Econ</Typography>
                      </Box>
                    </Box>
                  </Paper>
                ))}
              </Box>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 2, sm: 3 },
                  borderRadius: 4,
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Typography
                  variant="subtitle1"
                  fontWeight={800}
                  sx={{ textAlign: "center", mb: 2 }}
                >
                  Season-by-Season Run Share (%) — Indian vs Overseas
                </Typography>
                <Box sx={{ width: "100%", minWidth: 0, height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={ivoData.seasonSeries} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                      <XAxis dataKey="season" stroke="rgba(255,255,255,0.45)" fontSize={12} />
                      <YAxis domain={[0, 100]} stroke="rgba(255,255,255,0.45)" fontSize={12} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid rgba(255,255,255,0.12)",
                          borderRadius: 10,
                        }}
                        formatter={(val) => `${val}%`}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="indianRunShare"
                        name="Indian Run Share %"
                        stroke="#38bdf8"
                        strokeWidth={3}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="overseasRunShare"
                        name="Overseas Run Share %"
                        stroke="#f59e0b"
                        strokeWidth={3}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </Paper>
            </Box>
          ) : null}
        </Box>
      )}

      {labTab === 3 && (
        <Box>
          {!labPlayer ? (
            <EmptyState
              title="Select a Player"
              description="Choose any player above to compare their Early Career, Prime Years, and Veteran Era output."
            />
          ) : loadingEras ? (
            <LoadingCard title="Loading Career Eras" message="Splitting player seasons into career phases..." />
          ) : erasData ? (
            <Box>
              <Typography variant="h5" fontWeight={900} sx={{ textAlign: "center", mb: 3 }}>
                {getPlayerDisplayName(erasData.player)} — Career Era Evolution
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    md: `repeat(${Math.min(3, erasData.eras.length)}, minmax(0, 1fr))`,
                  },
                  gap: 2.5,
                }}
              >
                {erasData.eras.map((era, idx) => {
                  const accent = idx === 0 ? "#38bdf8" : idx === 1 ? "#10b981" : "#f59e0b";
                  return (
                    <Paper
                      key={era.label}
                      elevation={0}
                      sx={{
                        p: { xs: 2.5, sm: 3 },
                        borderRadius: 4,
                        border: "1px solid",
                        borderColor: "divider",
                        borderTop: `4px solid ${accent}`,
                        textAlign: "center",
                      }}
                    >
                      <Typography variant="overline" fontWeight={900} sx={{ color: accent }}>
                        {era.label}
                      </Typography>
                      <Typography variant="h6" fontWeight={900} sx={{ mb: 2 }}>
                        {era.yearsLabel} ({era.seasonsCount} Seasons)
                      </Typography>
                      <Box
                        sx={{
                          display: "grid",
                          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                          gap: 1.5,
                        }}
                      >
                        <Box>
                          <Typography variant="h6" fontWeight={800}>{era.matches}</Typography>
                          <Typography variant="caption" color="text.secondary">Matches</Typography>
                        </Box>
                        <Box>
                          <Typography variant="h6" fontWeight={800}>{era.runs}</Typography>
                          <Typography variant="caption" color="text.secondary">Runs</Typography>
                        </Box>
                        <Box>
                          <Typography variant="h6" fontWeight={800}>{era.avgSr}</Typography>
                          <Typography variant="caption" color="text.secondary">Avg SR</Typography>
                        </Box>
                        <Box>
                          <Typography variant="h6" fontWeight={800}>{era.fifties} / {era.hundreds}</Typography>
                          <Typography variant="caption" color="text.secondary">50s / 100s</Typography>
                        </Box>
                        <Box>
                          <Typography variant="h6" fontWeight={800}>{era.wickets}</Typography>
                          <Typography variant="caption" color="text.secondary">Wickets</Typography>
                        </Box>
                        <Box>
                          <Typography variant="h6" fontWeight={800}>{era.avgValue}</Typography>
                          <Typography variant="caption" color="text.secondary">Value Score</Typography>
                        </Box>
                      </Box>
                    </Paper>
                  );
                })}
              </Box>
            </Box>
          ) : null}
        </Box>
      )}

      <Dialog
        open={Boolean(oppLogDialog)}
        onClose={() => setOppLogDialog(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800, pr: 6, position: "relative" }}>
          {pvfData && oppLogDialog
            ? `${getPlayerDisplayName(pvfData.player)} vs ${oppLogDialog.opponent} — Match Log`
            : ""}
          <IconButton
            onClick={() => setOppLogDialog(null)}
            size="small"
            sx={{ position: "absolute", top: 12, right: 12 }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 0 }}>
          {oppLogDialog?.logs && (
            <TableContainer sx={{ overflowX: "auto", maxHeight: 420 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell align="center" sx={{ fontWeight: 800 }}>Season</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800 }}>Team</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800 }}>Batting</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800 }}>Bowling</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800 }}>Venue</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {oppLogDialog.logs.map((l, i) => (
                    <TableRow key={i} hover>
                      <TableCell align="center">{l.season}</TableCell>
                      <TableCell align="center">{l.team}</TableCell>
                      <TableCell align="center">{l.runs} ({l.balls}b)</TableCell>
                      <TableCell align="center">
                        {l.oversBowled > 0 ? `${l.wickets}/${l.runsConceded} (${l.oversBowled}ov)` : "—"}
                      </TableCell>
                      <TableCell align="center">{l.venue}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedYear)}
        onClose={() => setSelectedYear(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle
          sx={{
            fontWeight: 800,
            bgcolor: "primary.main",
            color: "white",
            position: "relative",
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              width: "100%",
              pr: 6,
              pl: 6,
            }}
          >
            <Typography
              variant="h6"
              fontWeight={800}
              sx={{ textAlign: "center", width: "100%" }}
            >
              Ball-by-Ball Log: {selectedYear}
            </Typography>
            {selectedBatter && selectedBowler && (
              <Typography
                variant="subtitle2"
                sx={{ opacity: 0.9, textAlign: "center", width: "100%" }}
              >
                {selectedBatter.name} (
                {selectedBatter.teamMap?.[selectedYear] || "Unknown"}) vs{" "}
                {selectedBowler.name} (
                {selectedBowler.teamMap?.[selectedYear] || "Unknown"})
              </Typography>
            )}
          </Box>
          <IconButton
            aria-label="close"
            onClick={() => setSelectedYear(null)}
            sx={{
              position: "absolute",
              right: 8,
              top: 8,
              color: "white",
              bgcolor: "#ef4444",
              width: 30,
              height: 30,
              "&:hover": {
                bgcolor: "#dc2626",
              },
            }}
          >
            <CloseIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 0 }}>
          <TableContainer
            sx={{
              overflowX: "auto",
              WebkitOverflowScrolling: "touch",
              "&::-webkit-scrollbar": { height: 6 },
              "&::-webkit-scrollbar-thumb": {
                backgroundColor: "rgba(255, 255, 255, 0.2)",
                borderRadius: 3,
              },
            }}
          >
            <Table size="small">
              <TableHead sx={{ bgcolor: "rgba(0,0,0,0.05)" }}>
                <TableRow>
                  <TableCell
                    sx={{ fontWeight: 700, px: { xs: 1, sm: 2 } }}
                    align="center"
                  >
                    Date
                  </TableCell>
                  <TableCell
                    sx={{ fontWeight: 700, px: { xs: 1, sm: 2 } }}
                    align="center"
                  >
                    Venue
                  </TableCell>
                  <TableCell
                    sx={{ fontWeight: 700, px: { xs: 1, sm: 2 } }}
                    align="center"
                  >
                    Over
                  </TableCell>
                  <TableCell
                    sx={{ fontWeight: 700, px: { xs: 1, sm: 2 } }}
                    align="center"
                  >
                    Runs
                  </TableCell>
                  <TableCell
                    sx={{ fontWeight: 700, px: { xs: 1, sm: 2 } }}
                    align="center"
                  >
                    Extras
                  </TableCell>
                  <TableCell
                    sx={{ fontWeight: 700, px: { xs: 1, sm: 2 } }}
                    align="center"
                  >
                    Wicket
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {selectedDeliveries.map((ball, i) => {
                  const [y, m, d] = (ball.date || "").split("-");
                  const fDate = y && m && d ? `${d}-${m}-${y}` : ball.date;
                  return (
                    <TableRow
                      key={i}
                      sx={{
                        bgcolor: ball.wicket
                          ? "rgba(255, 71, 87, 0.1)"
                          : "inherit",
                      }}
                    >
                      <TableCell sx={{ px: { xs: 1, sm: 2 } }} align="center">
                        {fDate}
                      </TableCell>
                      <TableCell sx={{ px: { xs: 1, sm: 2 } }} align="center">
                        {ball.venue}
                      </TableCell>
                      <TableCell sx={{ px: { xs: 1, sm: 2 } }} align="center">
                        Over {ball.over}
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{
                          fontWeight: ball.runs >= 4 ? 800 : 400,
                          color:
                            ball.runs === 4
                              ? "#2196f3"
                              : ball.runs === 6
                                ? "#9c27b0"
                                : "inherit",
                          px: { xs: 1, sm: 2 },
                        }}
                      >
                        {ball.runs}
                      </TableCell>
                      <TableCell sx={{ px: { xs: 1, sm: 2 } }} align="center">
                        {ball.extras || "-"}
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{
                          color: "#ff4757",
                          fontWeight: 700,
                          px: { xs: 1, sm: 2 },
                        }}
                      >
                        {ball.wicket || "-"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
      </Dialog>
    </Box>
  );
}

export default HeadToHeadMatchups;
