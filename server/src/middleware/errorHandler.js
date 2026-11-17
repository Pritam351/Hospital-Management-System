const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = Number(err.statusCode || err.status) || 500;
  let message = err.message || "Internal server error";
  let errors;

  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed";

    errors = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (err.code === 11000) {
    statusCode = 409;

    const field = Object.keys(err.keyValue || {})[0] || "field";
    message = `${field} already exists`;
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource ID";
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    message =
      err.name === "TokenExpiredError"
        ? "Authentication token has expired"
        : "Invalid authentication token";
  }

  // Prevent unexpected status codes from being sent.
  if (statusCode < 400 || statusCode > 599) {
    statusCode = 500;
    message = "Internal server error";
  }

  const isProduction = process.env.NODE_ENV === "production";

  if (statusCode >= 500) {
    console.error({
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      error: err,
    });

    if (isProduction) {
      message = "Internal server error";
    }
  }

  const response = {
    success: false,
    message,
    requestId: req.id || null,
  };

  if (errors) {
    response.errors = errors;
  }

  if (!isProduction && statusCode >= 500) {
    response.stack = err.stack;
  }

  return res.status(statusCode).json(response);
};

export default errorHandler;
