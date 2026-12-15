/**
 * Raw SQL aggregates such as `max(updatedAt)` come back as MySQL datetime
 * strings instead of Drizzle-mapped Date values. Parse them as UTC to match the
 * session time zone configured in api/queries/connection.ts.
 */
export function toUtcDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const text = String(value).trim();
  const normalized = text.includes("T") ? text : `${text.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}
