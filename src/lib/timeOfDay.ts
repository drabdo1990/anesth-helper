export const hhmm = (ms: number): string => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const HOUR_MS = 60 * 60 * 1000;

/**
 * Resolves "HH:MM" on the local date of nowMs.
 * If the resulting timestamp is more than 1 real hour (HOUR_MS) ahead of nowMs, it is placed on the
 * previous local calendar day (e.g. a case crossing midnight).
 * DST behavior:
 * - The 1-hour lookahead compares real elapsed milliseconds, not wall-clock minutes.
 * - Rolling back to yesterday constructs (year, month, day - 1, hours, minutes) directly so
 *   spring-forward / fall-back transitions never shift the requested local wall-clock HH:MM.
 * - Ambiguous fall-back times and non-existent spring-forward times that stay on today follow the
 *   host JavaScript Date local resolution.
 * Returns null when `time` is not a valid 24-hour "HH:MM" string.
 */
export const entryTimestamp = (time: string, nowMs: number): number | null => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  const base = new Date(nowMs);
  const today = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes, 0, 0);
  if (today.getTime() - nowMs > HOUR_MS) {
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() - 1, hours, minutes, 0, 0).getTime();
  }
  return today.getTime();
};
