const validateEnv = () => {
  const requiredVariables = ["MONGODB_URI", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"];

  const missing = requiredVariables.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  if (process.env.JWT_ACCESS_SECRET.length < 32) {
    throw new Error("JWT_ACCESS_SECRET must be at least 32 characters");
  }

  if (process.env.JWT_REFRESH_SECRET.length < 32) {
    throw new Error("JWT_REFRESH_SECRET must be at least 32 characters");
  }

  const port = Number(process.env.PORT || 5000);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid port number");
  }

  const nodeEnv = process.env.NODE_ENV || "development";
  const allowedEnvironments = ["development", "test", "production"];

  if (!allowedEnvironments.includes(nodeEnv)) {
    throw new Error(`NODE_ENV must be one of: ${allowedEnvironments.join(", ")}`);
  }

  return {
    port,
    nodeEnv,
    mongoUri: process.env.MONGODB_URI,
  };
};

export default validateEnv;
