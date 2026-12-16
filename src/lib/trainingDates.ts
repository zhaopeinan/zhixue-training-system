const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function dateStringFromDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dateFromString(value: string) {
  if (!DATE_RE.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function normalizeTrainingDates(values: string[] | null | undefined) {
  return [...new Set((values ?? []).filter((value) => DATE_RE.test(value)))].sort();
}

export function trainingDatesFromDates(dates: Date[]) {
  return normalizeTrainingDates(dates.map(dateStringFromDate));
}

type ParsedDate = { year: number; month: number; day: number; time: number };

function parse(value: string): ParsedDate | null {
  if (!DATE_RE.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const time = Date.UTC(year, month - 1, day);
  if (Number.isNaN(time)) return null;
  return { year, month, day, time };
}

export function formatTrainingDates(values: string[] | null | undefined) {
  const dates = normalizeTrainingDates(values).map(parse).filter((item): item is ParsedDate => Boolean(item));
  if (!dates.length) return "";
  const groups: ParsedDate[][] = [];
  for (const date of dates) {
    const current = groups.at(-1);
    const previous = current?.at(-1);
    if (current && previous && date.time - previous.time === 24 * 60 * 60 * 1000) current.push(date);
    else groups.push([date]);
  }
  return groups.map((group) => {
    const first = group[0];
    const last = group[group.length - 1];
    if (group.length === 1) return `${first.year}/${first.month}/${first.day}`;
    if (first.year === last.year && first.month === last.month) return `${first.year}/${first.month}/${first.day}–${last.day}`;
    if (first.year === last.year) return `${first.year}/${first.month}/${first.day}–${last.month}/${last.day}`;
    return `${first.year}/${first.month}/${first.day}–${last.year}/${last.month}/${last.day}`;
  }).join("、");
}
