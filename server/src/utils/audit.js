import AuditLog from "../modules/auditLogs/auditLogModel.js";

// Audit writes must never make a successful clinical or administrative action fail.
export const writeAuditLog = async (
  req,
  { hospitalId = null, action, resource, resourceId = null, description = "", metadata = {} }
) => {
  if (!req?.user?._id) {
    return;
  }

  try {
    await AuditLog.create({
      hospitalId,
      userId: req.user._id,
      action,
      resource,
      resourceId,
      description,
      ipAddress: req.ip || null,
      userAgent: req.get?.("user-agent") || null,
      requestId: req.id || null,
      metadata,
    });
  } catch (error) {
    console.error("Audit log write failed", {
      action,
      resource,
      requestId: req.id,
      error: error.message,
    });
  }
};
