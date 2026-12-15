import React from "react";
import { Box, CircularProgress, Typography } from "@mui/material";

const PageLoader = ({
  fullscreen = true,
  title = "IPLPulse",
  message = "Initializing application & data structures...",
}) => {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: fullscreen ? "100vh" : "45vh",
        gap: 2,
        px: 2,
        textAlign: "center",
      }}
    >
      <CircularProgress size={36} thickness={4} sx={{ color: "primary.light" }} />
      <Typography variant="subtitle1" fontWeight={700} color="text.primary">
        {title}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {message}
      </Typography>
    </Box>
  );
};

export default PageLoader;
