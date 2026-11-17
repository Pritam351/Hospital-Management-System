import { randomUUID } from "node:crypto";

const requestId = (req, res, next) => {
  const incomingId = req.get("x-request-id");

  const isValidId = typeof incomingId === "string" && /^[a-zA-Z0-9_-]{8,100}$/.test(incomingId);

  req.id = isValidId ? incomingId : randomUUID();

  res.setHeader("X-Request-ID", req.id);

  next();
};

export default requestId;
