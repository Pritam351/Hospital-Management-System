import crypto from "node:crypto";

/**
 * Generates a collision-resistant business identifier with a domain prefix,
 * base-36 millisecond timestamp, and 40-bit cryptographic random suffix.
 * Preserves prefix compatibility with existing records.
 */
export const generateBusinessId = (prefix, suffixHint = "") => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(5).toString("hex").toUpperCase();
  const cleanHint = suffixHint
    ? `-${String(suffixHint)
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(-4)
        .toUpperCase()}`
    : "";
  return `${prefix}-${timestamp}-${random}${cleanHint}`;
};
