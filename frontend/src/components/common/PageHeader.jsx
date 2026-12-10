import React from "react";
import { Box, Typography } from "@mui/material";

const PageHeader = ({ title, subtitle }) => {
  return (
    <Box sx={{ textAlign: "center", mb: { xs: 1, sm: 3, md: 4 }, mt: 0 }}>
      <Typography
        variant="h3"
        fontWeight={900}
        gutterBottom
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 1.5,
          background: "linear-gradient(90deg, #00c6ff 0%, #0072ff 100%)",
          backgroundClip: "text",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          MozBackgroundClip: "text",
          fontSize: { xs: "1.8rem", sm: "2.4rem", md: "3rem" },
        }}
      >
        {title}
      </Typography>
      {subtitle && (
        <Typography
          variant="subtitle1"
          color="text.secondary"
          sx={{ maxWidth: { xs: "100%", sm: 700, md: 900 }, mx: "auto", mb: 1 }}
        >
          {subtitle}
        </Typography>
      )}
    </Box>
  );
};

export default PageHeader;
