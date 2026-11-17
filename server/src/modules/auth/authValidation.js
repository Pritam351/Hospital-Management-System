const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const isValidPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  Buffer.byteLength(password, "utf8") <= 72 &&
  password.trim().length > 0;

export const validateCreateAccount = (req, res, next) => {
  const { name, email, password, phone, role } = req.body;

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({
      success: false,
      message: "Valid name is required",
    });
  }

  if (name.trim().length > 100) {
    return res.status(400).json({
      success: false,
      message: "Name cannot exceed 100 characters",
    });
  }

  if (typeof email !== "string" || !isValidEmail(email.trim())) {
    return res.status(400).json({
      success: false,
      message: "Valid email address is required",
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      success: false,
      message: "Password must contain 8–72 UTF-8 bytes",
    });
  }

  if (
    phone !== undefined &&
    phone !== null &&
    (typeof phone !== "string" || phone.trim().length > 20)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid phone number",
    });
  }

  const allowedRoles = [
    "HOSPITAL_ADMIN",
    "DOCTOR",
    "NURSE",
    "RECEPTIONIST",
    "LAB_TECHNICIAN",
    "PHARMACIST",
    "ACCOUNTANT",
  ];

  if (!allowedRoles.includes(role)) {
    return res.status(400).json({
      success: false,
      message: "Invalid account role",
    });
  }

  next();
};

export const validateLogin = (req, res, next) => {
  const { email, password } = req.body;

  if (typeof email !== "string" || !isValidEmail(email.trim())) {
    return res.status(400).json({
      success: false,
      message: "Valid email address is required",
    });
  }

  if (typeof password !== "string" || !password.length) {
    return res.status(400).json({
      success: false,
      message: "Password is required",
    });
  }

  next();
};
