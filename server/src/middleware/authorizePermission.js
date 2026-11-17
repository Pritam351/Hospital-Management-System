import { PERMISSIONS, ROLE_PERMISSIONS } from "../config/permissions.js";

const VALID_PERMISSIONS = Object.values(PERMISSIONS);

const authorizePermission = (requiredPermission) => {
  if (!VALID_PERMISSIONS.includes(requiredPermission)) {
    throw new Error(`Invalid permission configured: ${requiredPermission}`);
  }

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const userRole = req.user.role;
    const assignedPermissions = ROLE_PERMISSIONS[userRole] || [];

    if (!assignedPermissions.includes(requiredPermission)) {
      return res.status(403).json({
        success: false,
        message: "You do not have the required permission",
      });
    }

    next();
  };
};

export default authorizePermission;
