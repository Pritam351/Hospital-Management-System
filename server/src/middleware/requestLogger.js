import morgan from "morgan";

morgan.token("request-id", (req) => req.id || "-");

const requestLogger = morgan(":request-id :method :url :status :response-time ms", {
  skip: (req) => req.path === "/api/v1/health",
});

export default requestLogger;
