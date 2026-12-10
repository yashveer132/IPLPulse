import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { useTheme } from "@mui/material/styles";
import { Box, Typography, useMediaQuery } from "@mui/material";
import { useMemo } from "react";
import { ChartSkeleton } from "../common/LoadingSkeleton.jsx";

function PerformanceChart({ data, isLoading, isBowler = false }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const sortedData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return [...data].sort((a, b) => a.season - b.season);
  }, [data]);

  const chartConfig = useMemo(() => ({
    margin: {
      top: 10,
      right: isMobile ? 5 : 10,
      left: isMobile ? -15 : -20,
      bottom: 5
    },
    xAxis: {
      fontSize: isMobile ? 10 : 12,
      angle: isMobile ? -45 : 0,
      textAnchor: isMobile ? "end" : "middle",
      height: isMobile ? 50 : 30
    },
    yAxis: {
      fontSize: isMobile ? 10 : 12,
      width: isMobile ? 30 : 60
    }
  }), [isMobile]);

  if (isLoading)
    return (
      <ChartSkeleton message="Plotting player performance trendlines..." />
    );

  if (!sortedData || sortedData.length === 0) {
    return (
      <Box
        sx={{
          height: { xs: 250, sm: 300, md: 350 },
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Typography color="text.secondary">
          No performance data available
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: { xs: 250, sm: 300, md: 350 }, width: "100%", overflowX: "auto" }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={isMobile ? 300 : undefined} debounce={300}>
        <LineChart
          data={sortedData}
          margin={chartConfig.margin}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={theme.palette.divider}
            vertical={false}
          />
          <XAxis
            dataKey="season"
            stroke={theme.palette.text.secondary}
            tick={{ fill: theme.palette.text.secondary, fontSize: chartConfig.xAxis.fontSize }}
            angle={chartConfig.xAxis.angle}
            textAnchor={chartConfig.xAxis.textAnchor}
            height={chartConfig.xAxis.height}
          />
          <YAxis
            yAxisId="left"
            stroke={theme.palette.text.secondary}
            tick={{ fill: theme.palette.text.secondary, fontSize: chartConfig.yAxis.fontSize }}
            width={chartConfig.yAxis.width}
          />
          {!isBowler && (
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke={theme.palette.text.secondary}
              tick={{ fill: theme.palette.text.secondary, fontSize: chartConfig.yAxis.fontSize }}
              width={chartConfig.yAxis.width}
            />
          )}
          <Tooltip
            contentStyle={{
              backgroundColor: theme.palette.background.paper,
              borderColor: theme.palette.divider,
              borderRadius: 8,
            }}
          />
          <Legend />

          {isBowler ? (
            <>
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="totalWickets"
                name="Wickets"
                stroke={theme.palette.secondary.main}
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="economyRate"
                name="Economy"
                stroke={theme.palette.info.main}
                strokeWidth={2}
              />
            </>
          ) : (
            <>
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="totalRuns"
                name="Runs"
                stroke={theme.palette.primary.main}
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="strikeRate"
                name="Strike Rate"
                stroke={theme.palette.warning.main}
                strokeWidth={2}
              />
            </>
          )}
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
}

export default PerformanceChart;
