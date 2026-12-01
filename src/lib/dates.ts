export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

const JST_OFFSET_MS = 9 * 60 * MINUTE_MS;
const MIN_TIMESTAMP = Date.parse("0001-01-01T00:00:00+09:00");
const MAX_TIMESTAMP = Date.parse("9999-12-31T23:59:59.999+09:00");

export function isDateTimestamp(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= MIN_TIMESTAMP &&
    value <= MAX_TIMESTAMP
  );
}

export function jstDayStart(timestamp: number): number {
  return Math.floor((timestamp + JST_OFFSET_MS) / DAY_MS) * DAY_MS - JST_OFFSET_MS;
}

export function formatDateTimeInput(timestamp: number): string {
  return new Date(timestamp + JST_OFFSET_MS).toISOString().slice(0, 16);
}

export function formatDate(timestamp: number): string {
  return formatDateTimeInput(timestamp).slice(0, 10);
}

export function formatTime(timestamp: number): string {
  return formatDateTimeInput(timestamp).slice(11);
}

export function formatDateTime(timestamp: number): string {
  return formatDateTimeInput(timestamp).replace("T", " ");
}

export function parseDateTimeInput(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;

  const timestamp = Date.parse(`${value}:00+09:00`);
  if (!isDateTimestamp(timestamp) || formatDateTimeInput(timestamp) !== value) return null;

  return timestamp;
}
