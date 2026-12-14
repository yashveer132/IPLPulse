import React, { useState, useRef, useMemo } from "react";
import {
  Box,
  Typography,
  Grid,
  Paper,
  Chip,
  Button,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Link } from "react-router-dom";
import api from "../api/apiClient.js";
import PageHeader from "../components/common/PageHeader.jsx";
import PageLoader from "../components/common/PageLoader.jsx";

const collectionColors = [
  {
    main: "#8b5cf6",
    bg: "rgba(139, 92, 246, 0.02)",
    bgHover: "rgba(139, 92, 246, 0.06)",
    border: "rgba(139, 92, 246, 0.12)",
    selected: "rgba(139, 92, 246, 0.15)",
  },
  {
    main: "#ef4444",
    bg: "rgba(239, 68, 68, 0.02)",
    bgHover: "rgba(239, 68, 68, 0.06)",
    border: "rgba(239, 68, 68, 0.12)",
    selected: "rgba(239, 68, 68, 0.15)",
  },
  {
    main: "#3b82f6",
    bg: "rgba(59, 130, 246, 0.02)",
    bgHover: "rgba(59, 130, 246, 0.06)",
    border: "rgba(59, 130, 246, 0.12)",
    selected: "rgba(59, 130, 246, 0.15)",
  },
  {
    main: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.02)",
    bgHover: "rgba(245, 158, 11, 0.06)",
    border: "rgba(245, 158, 11, 0.12)",
    selected: "rgba(245, 158, 11, 0.15)",
  },
  {
    main: "#10b981",
    bg: "rgba(16, 185, 129, 0.02)",
    bgHover: "rgba(16, 185, 129, 0.06)",
    border: "rgba(16, 185, 129, 0.12)",
    selected: "rgba(16, 185, 129, 0.15)",
  },
  {
    main: "#ec4899",
    bg: "rgba(236, 72, 153, 0.02)",
    bgHover: "rgba(236, 72, 153, 0.06)",
    border: "rgba(236, 72, 153, 0.12)",
    selected: "rgba(236, 72, 153, 0.15)",
  },
  {
    main: "#06b6d4",
    bg: "rgba(6, 182, 212, 0.02)",
    bgHover: "rgba(6, 182, 212, 0.06)",
    border: "rgba(6, 182, 212, 0.12)",
    selected: "rgba(6, 182, 212, 0.15)",
  },
  {
    main: "#14b8a6",
    bg: "rgba(20, 184, 166, 0.02)",
    bgHover: "rgba(20, 184, 166, 0.06)",
    border: "rgba(20, 184, 166, 0.12)",
    selected: "rgba(20, 184, 166, 0.15)",
  },
];

const getSeverityLabel = (fp) => {
  if (fp.tier === "S")
    return { label: "Tier S: Changed IPL History", color: "error" };
  if (fp.tier === "A")
    return { label: "Tier A: Major Event", color: "warning" };
  if (fp.tier === "B")
    return { label: "Tier B: Significant Story", color: "info" };
  return { label: "Tier C: Notable Incident", color: "default" };
};

const Flashpoints = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [selectedCollection, setSelectedCollection] = useState(null);
  const [selectedTier, setSelectedTier] = useState("All");
  const [selectedYear, setSelectedYear] = useState("All");
  const archiveRef = useRef(null);

  const handleCollectionClick = (collectionTheme) => {
    setSelectedCollection(
      selectedCollection === collectionTheme ? null : collectionTheme,
    );
    setTimeout(() => {
      archiveRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  };

  const {
    data: flashpointBundle,
    isLoading: loading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["flashpoints", "archive"],
    queryFn: async () => {
      const [fpRes, analyticsRes, collRes] = await Promise.all([
        api.get("/flashpoints"),
        api.get("/flashpoints/analytics"),
        api.get("/flashpoints/collections"),
      ]);
      return {
        flashpoints: fpRes || [],
        analytics: analyticsRes || {},
        collections: collRes || [],
      };
    },
    staleTime: 30 * 60 * 1000,
  });

  const flashpoints = flashpointBundle?.flashpoints || [];
  const analytics = flashpointBundle?.analytics || null;
  const collections = flashpointBundle?.collections || [];

  const availableYears = useMemo(() => {
    const years = Array.from(
      new Set((flashpoints || []).map((fp) => fp.year).filter(Boolean)),
    );
    return years.sort((a, b) => b - a);
  }, [flashpoints]);

  if (loading)
    return (
      <PageLoader
        fullscreen={false}
        title="Historical Archive"
        message="Retrieving key milestones, eras, and defining moments..."
      />
    );

  if (isError)
    return (
      <Box sx={{ p: 3 }}>
        <PageHeader
          title="Historical Archive"
          subtitle="Chronology of key events and milestone moments in IPL history"
        />
        <Alert
          severity="error"
          sx={{ borderRadius: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => refetch()}>
              Retry
            </Button>
          }
        >
          Failed to load IPL Flashpoints archive. Please try again.
        </Alert>
      </Box>
    );

  const { shockTimeline = [] } = analytics || {};

  const chartData = (shockTimeline || []).map((stat) => {
    const c = stat.categories || {};
    return {
      year: stat.year,
      GovernanceLegal:
        (c["Governance"] || 0) +
        (c["Legal"] || 0) +
        (c["Rule Changes"] || 0) +
        (c["League Rules"] || 0),
      FranchiseBusiness:
        (c["Ownership"] || 0) +
        (c["Franchise Structure"] || 0) +
        (c["Franchise"] || 0) +
        (c["Team Management"] || 0) +
        (c["Business"] || 0) +
        (c["Business & Broadcasting"] || 0),
      Controversies:
        (c["Betting & Fixing"] || 0) +
        (c["Player Conflicts"] || 0) +
        (c["Player Conduct"] || 0) +
        (c["Umpiring"] || 0) +
        (c["Spirit of Cricket"] || 0),
      Milestones: (c["Covid/Bio Bubble"] || 0) + (c["Triumphs"] || 0),
    };
  });

  const SimpleChartTooltip = ({ active, payload, label }) => {
    if (!active || !payload || payload.length === 0) return null;
    const nonZero = payload.filter((p) => p.value > 0);
    const total = nonZero.reduce((sum, p) => sum + p.value, 0);
    return (
      <Paper
        elevation={3}
        sx={{
          p: 1.5,
          borderRadius: 2,
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
          minWidth: 180,
        }}
      >
        <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
          {label} • {total} {total === 1 ? "Event" : "Events"}
        </Typography>
        {nonZero.map((entry) => (
          <Box
            key={entry.dataKey}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              py: 0.25,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  bgcolor: entry.color,
                }}
              />
              <Typography variant="caption" color="text.secondary">
                {entry.name}
              </Typography>
            </Box>
            <Typography variant="caption" fontWeight={700}>
              {entry.value}
            </Typography>
          </Box>
        ))}
      </Paper>
    );
  };

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      sx={{
        pt: 0,
        pb: 4,
        px: { xs: 1, sm: 1, md: 2 },
        width: "100%",
        maxWidth: "100%",
      }}
    >
      <PageHeader
        title="Historical Archive"
        subtitle="Chronology of key events and milestone moments in IPL history"
      />

      <Grid container spacing={4} sx={{ mb: 6 }}>
        <Grid size={{ xs: 12 }}>
          <Paper
            sx={{
              p: { xs: 2, sm: 3, md: 4 },
              minHeight: 520,
              borderRadius: 4,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Typography
              variant="h6"
              align="center"
              sx={{ mb: 2, fontWeight: 700 }}
            >
              Category Evolution
            </Typography>
            <Box
              sx={{
                width: "100%",
                overflowX: "auto",
                overflowY: "hidden",
                pb: 1,
                "&::-webkit-scrollbar": { height: 6 },
                "&::-webkit-scrollbar-track": {
                  bgcolor: "rgba(255,255,255,0.02)",
                  borderRadius: 3,
                },
                "&::-webkit-scrollbar-thumb": {
                  bgcolor: "rgba(255,255,255,0.12)",
                  borderRadius: 3,
                },
              }}
            >
              <Box sx={{ minWidth: { xs: 350, sm: 600, md: 750, lg: "100%" }, height: 360 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{
                      top: 10,
                      right: isMobile ? 8 : 24,
                      left: isMobile ? -15 : 0,
                      bottom: 5,
                    }}
                  >
                    <XAxis
                      dataKey="year"
                      interval={isMobile ? "preserveStartEnd" : 0}
                      angle={isMobile ? -45 : 0}
                      textAnchor={isMobile ? "end" : "middle"}
                      height={isMobile ? 48 : 30}
                      tick={{ fontSize: isMobile ? 10 : 12 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: isMobile ? 10 : 12 }}
                      width={isMobile ? 30 : 45}
                    />
                    <Tooltip
                      content={<SimpleChartTooltip />}
                      cursor={{ fill: "rgba(148, 163, 184, 0.1)" }}
                    />
                    <Legend wrapperStyle={{ paddingTop: 12, fontSize: 12 }} />
                    <Bar
                      dataKey="GovernanceLegal"
                      name="Governance & Rules"
                      stackId="1"
                      fill="#8b5cf6"
                    />
                    <Bar
                      dataKey="FranchiseBusiness"
                      name="Franchise & Business"
                      stackId="1"
                      fill="#3b82f6"
                    />
                    <Bar
                      dataKey="Controversies"
                      name="Integrity & On-Field"
                      stackId="1"
                      fill="#ef4444"
                    />
                    <Bar
                      dataKey="Milestones"
                      name="Triumphs & Operations"
                      stackId="1"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Typography variant="h4" align="center" sx={{ fontWeight: 800, mb: 4 }}>
        Curated Collections
      </Typography>
      <Grid container spacing={3} sx={{ mb: 8 }}>
        {collections.map((coll, i) => {
          const colors = collectionColors[i % collectionColors.length];
          const isSelected = selectedCollection === coll.theme;
          return (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
              <Paper
                onClick={() => handleCollectionClick(coll.theme)}
                sx={{
                  p: 3,
                  borderRadius: 4,
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  bgcolor: isSelected
                    ? "rgba(255,255,255,0.08)"
                    : "background.paper",
                  border: "1px solid rgba(255,255,255,0.05)",
                  borderTop: `6px solid ${colors.main}`,
                  cursor: "pointer",
                  transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  "&:hover": {
                    bgcolor: "action.hover",
                    borderColor: colors.main,
                    transform: "translateY(-4px)",
                    boxShadow: `0 8px 24px ${colors.main}22`,
                  },
                }}
              >
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    mb: 1,
                    color: isSelected ? colors.main : "inherit",
                  }}
                >
                  {coll.theme}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {coll.events.length} Events
                </Typography>
                <Box
                  sx={{
                    mt: 2,
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 0.5,
                    justifyContent: "center",
                    maxWidth: "100%",
                    width: "100%",
                  }}
                >
                  {coll.events.slice(0, 3).map((e, idx) => (
                    <Chip
                      key={idx}
                      label={e.title}
                      size="small"
                      sx={{
                        fontSize: "0.78rem",
                        maxWidth: "100%",
                        bgcolor: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.06)",
                        "& .MuiChip-label": {
                          display: "block",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        },
                      }}
                    />
                  ))}
                </Box>
              </Paper>
            </Grid>
          );
        })}
      </Grid>

      <Box
        ref={archiveRef}
        sx={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          mb: 4,
          gap: 2,
        }}
      >
        <Typography variant="h4" align="center" sx={{ fontWeight: 800 }}>
          {selectedCollection
            ? `The Archive: ${selectedCollection}`
            : "The Archive Timeline"}
        </Typography>
        <Box
          sx={{
            display: "flex",
            gap: 1.5,
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {["All", "S", "A", "B", "C"].map((tier) => (
            <Button
              key={tier}
              variant={selectedTier === tier ? "contained" : "outlined"}
              color={
                tier === "S"
                  ? "error"
                  : tier === "A"
                    ? "warning"
                    : tier === "B"
                      ? "info"
                      : "primary"
              }
              onClick={() => setSelectedTier(tier)}
              size="small"
              sx={{ fontWeight: "bold" }}
            >
              {tier === "All" ? "All Tiers" : `Tier ${tier}`}
            </Button>
          ))}
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Year</InputLabel>
            <Select
              label="Year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <MenuItem value="All">All Years</MenuItem>
              {availableYears.map((yr) => (
                <MenuItem key={yr} value={yr}>
                  {yr}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {(selectedCollection || selectedTier !== "All" || selectedYear !== "All") && (
            <Button
              variant="outlined"
              color="inherit"
              onClick={() => {
                setSelectedCollection(null);
                setSelectedTier("All");
                setSelectedYear("All");
              }}
              size="small"
            >
              Clear Filters
            </Button>
          )}
        </Box>
      </Box>
      <Grid container spacing={3}>
        {(() => {
          const filtered = (flashpoints || [])
            .filter(
              (fp) =>
                !selectedCollection ||
                collections
                  .find((c) => c.theme === selectedCollection)
                  ?.events?.some((e) => e.id === fp.id),
            )
            .filter((fp) => selectedTier === "All" || fp.tier === selectedTier)
            .filter(
              (fp) => selectedYear === "All" || fp.year === Number(selectedYear),
            );

          if (filtered.length === 0) {
            return (
              <Grid size={{ xs: 12 }}>
                <Paper
                  sx={{
                    p: 6,
                    textAlign: "center",
                    borderRadius: 4,
                    border: "1px dashed rgba(255, 255, 255, 0.1)",
                    bgcolor: "rgba(255,255,255,0.01)",
                  }}
                >
                  <Typography
                    variant="h6"
                    color="text.secondary"
                    sx={{ fontWeight: "bold", mb: 1 }}
                  >
                    No Records Found
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    There are no incidents in the database matching your current
                    collection or tier criteria.
                  </Typography>
                </Paper>
              </Grid>
            );
          }

          return filtered.map((fp, idx) => {
            const { label, color } = getSeverityLabel(fp);
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={fp.id}>
                <Paper
                  component={Link}
                  to={`/flashpoints/${fp.id}`}
                  sx={{
                    p: 3,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: 2,
                    height: "100%",
                    minHeight: 280,
                    borderRadius: 3,
                    borderTop: "6px solid",
                    borderColor: `${color}.main`,
                    bgcolor: "background.paper",
                    cursor: "pointer",
                    textDecoration: "none",
                    color: "inherit",
                    "&:hover": {
                      bgcolor: "action.hover",
                      transform: "translateY(-4px)",
                      transition: "all 0.3s ease",
                    },
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      width: "100%",
                      alignItems: "center",
                    }}
                  >
                    <Typography
                      variant="h4"
                      sx={{ fontWeight: 900, color: "text.secondary" }}
                    >
                      {fp.year}
                    </Typography>
                    <Chip label={label} color={color} size="small" />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ mb: 2 }}>
                      <Chip
                        label={fp.category}
                        variant="outlined"
                        size="small"
                      />
                    </Box>
                    <Typography
                      variant="h6"
                      sx={{ fontWeight: 700, mb: 1, lineHeight: 1.3 }}
                    >
                      {fp.title}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        display: "-webkit-box",
                        WebkitLineClamp: 4,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {fp.shortSummary}
                    </Typography>
                  </Box>
                </Paper>
              </Grid>
            );
          });
        })()}
      </Grid>
    </Box>
  );
};

export default Flashpoints;
