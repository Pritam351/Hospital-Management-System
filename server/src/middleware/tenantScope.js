

export const buildTenantFilter = (user, additionalFilter = {}) => {
  if (!user) {
    throw new Error("Authenticated user is required");
  }

  if (user.role === "SUPER_ADMIN") {
    return { ...additionalFilter };
  }

  if (!user.hospitalId) {
    throw new Error("Hospital access is not assigned to this user");
  }

  return {
    ...additionalFilter,
    hospitalId: user.hospitalId,
  };
};
