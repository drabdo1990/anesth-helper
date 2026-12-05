export const hhmm = (ms: number): string => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const HOUR_MS = 60 * 60 * 1000;

/** "HH:MM" on the local date of nowMs; more than 1 h ahead of nowMs means the previous day. Null when not a valid time. */
export const entryTimestamp = (time: string, nowMs: number): number | null => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!m) return null;
  const d = new Date(nowMs);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (d.getTime() - nowMs > HOUR_MS) d.setDate(d.getDate() - 1);
  return d.getTime();
};
