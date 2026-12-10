import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useTheme } from "@mui/material/styles";
import { Box, Typography, useMediaQuery } from "@mui/material";
import { useMemo } from "react";
import { ChartSkeleton } from "../common/LoadingSkeleton.jsx";

function SpendingChart({ data, isLoading }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];
    const sortedData = [...data].sort((a, b) => a.season - b.season);
    return sortedData
      .filter((d) => d.season >= 2013 && d.season <= 2022)
      .map((d) => ({
        season: d.season,
        spent: Math.round(d.totalSpent / 100),
      }));
  }, [data]);

  const chartConfig = useMemo(() => ({
    margin: {
      top: 20,
      right: isMobile ? 5 : 20,
      left: isMobile ? -10 : 0,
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
      width: isMobile ? 40 : 60
    }
  }), [isMobile]);

  if (isLoading)
    return (
      <ChartSkeleton message="Generating franchise spending distribution charts..." />
    );

  if (!chartData || chartData.length === 0) {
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
          No spending data available
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: { xs: 250, sm: 300, md: 350 }, width: "100%", overflowX: "auto" }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={isMobile ? 300 : undefined} debounce={300}>
        <BarChart
          data={chartData}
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
            stroke={theme.palette.text.secondary}
            tick={{ fill: theme.palette.text.secondary, fontSize: chartConfig.yAxis.fontSize }}
            tickFormatter={(value) => `₹${value}Cr`}
            width={chartConfig.yAxis.width}
          />
          <Tooltip
            cursor={{ fill: theme.palette.action.hover }}
            contentStyle={{
              backgroundColor: theme.palette.background.paper,
              borderColor: theme.palette.divider,
              borderRadius: 8,
            }}
            formatter={(value) => [`₹${value} Crores`, "Total Spent"]}
          />
          <Bar
            dataKey="spent"
            fill={theme.palette.primary.main}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
}

export default SpendingChart;
