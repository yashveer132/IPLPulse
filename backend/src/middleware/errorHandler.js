const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const isDev = process.env.NODE_ENV === "development";
  const rawMessage = err.message || "Internal Server Error";
  const message =
    statusCode >= 500 && !isDev ? "Internal Server Error" : rawMessage;

  console.error(`[ERROR] ${statusCode} — ${rawMessage}`);
  if (err.stack) {
    console.error(err.stack);
  }

  res.status(statusCode).json({
    success: false,
    status: statusCode,
    message,
    ...(isDev && { stack: err.stack }),
  });
};

export default errorHandler;
