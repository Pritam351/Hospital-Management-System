/**
 * Timezone and Date-Time Utilities for MEDCORE HMS
 *
 * Configured Default Deployment Timezone: Asia/Kolkata (UTC+05:30)
 *
 * Recurring doctor consultation schedules represent local wall-clock hours (e.g. 09:00 - 12:00 IST).
 * Stored appointment instants are UTC instants (Date objects in MongoDB).
 */

export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // 5 hours 30 minutes in milliseconds
export const IST_OFFSET_MINUTES = 330;

/**
 * Parses time string (e.g. "09:20") into minutes from midnight.
 * @param {string} timeStr
 * @returns {number}
 */
export const timeToMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") {
    return 0;
  }
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/**
 * Formats minutes from midnight into "HH:mm".
 * @param {number} totalMinutes
 * @returns {string}
 */
export const minutesToTime = (totalMinutes) => {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/**
 * Converts a calendar date string (YYYY-MM-DD) and a wall-clock time string (HH:mm)
 * in the hospital's local timezone (Asia/Kolkata, UTC+05:30) into a UTC Date instant.
 *
 * Example: ("2026-11-25", "09:00") -> Date object representing 2026-11-25T03:30:00.000Z
 *
 * @param {string} dateStr YYYY-MM-DD
 * @param {string} timeStr HH:mm
 * @returns {Date}
 */
export const localTimeToUtcDate = (dateStr, timeStr) => {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, min] = timeStr.split(":").map(Number);
  // UTC timestamp corresponding to local wall clock minus UTC+05:30 offset
  const utcMs = Date.UTC(year, month - 1, day, hour, min, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
};

/**
 * Converts a UTC Date object / timestamp to local wall-clock date and time in the hospital timezone.
 *
 * @param {Date|string|number} dateInput
 * @returns {{ dateStr: string, timeStr: string, dayOfWeek: number, minutes: number }}
 */
export const utcDateToLocalTime = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    return { dateStr: "", timeStr: "", dayOfWeek: 0, minutes: 0 };
  }
  // Shift by IST offset to read UTC getters as local wall-clock values
  const localD = new Date(d.getTime() + IST_OFFSET_MS);
  const year = localD.getUTCFullYear();
  const month = String(localD.getUTCMonth() + 1).padStart(2, "0");
  const day = String(localD.getUTCDate()).padStart(2, "0");
  const hour = String(localD.getUTCHours()).padStart(2, "0");
  const min = String(localD.getUTCMinutes()).padStart(2, "0");

  const dateStr = `${year}-${month}-${day}`;
  const timeStr = `${hour}:${min}`;
  const dayOfWeek = localD.getUTCDay(); // 0 = Sunday, 1 = Monday, etc.
  const minutes = localD.getUTCHours() * 60 + localD.getUTCMinutes();

  return { dateStr, timeStr, dayOfWeek, minutes };
};

/**
 * Returns the calendar date key (YYYY-MM-DD) in local hospital timezone.
 * @param {Date|string|number} dateInput
 * @returns {string}
 */
export const localDateKey = (dateInput) => {
  return utcDateToLocalTime(dateInput).dateStr;
};

/**
 * Returns day of week (0-6) for a calendar date string (YYYY-MM-DD).
 * @param {string} dateStr
 * @returns {number}
 */
export const getDayOfWeekFromDateStr = (dateStr) => {
  const [year, month, day] = dateStr.split("-").map(Number);
  // Using Date.UTC to get stable weekday without local machine timezone interference
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return d.getUTCDay();
};
