export type ActivityTrendRow = {
  submittedAt: Date | null;
  reviewedAt: Date | null;
};

export type ActivityTrendPoint = {
  date: string;
  label: string;
  submissions: number;
  reviews: number;
};

function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function buildActivityTrend(
  rows: ActivityTrendRow[],
  options?: { days?: number; now?: Date },
): ActivityTrendPoint[] {
  const days = options?.days ?? 14;
  const now = options?.now ?? new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const buckets = new Map<string, ActivityTrendPoint>();
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - index);
    const key = dayKey(date);
    buckets.set(key, { date: key, label: `${date.getMonth() + 1}/${date.getDate()}`, submissions: 0, reviews: 0 });
  }
  for (const row of rows) {
    if (row.submittedAt) {
      const bucket = buckets.get(dayKey(row.submittedAt));
      if (bucket) bucket.submissions += 1;
    }
    if (row.reviewedAt) {
      const bucket = buckets.get(dayKey(row.reviewedAt));
      if (bucket) bucket.reviews += 1;
    }
  }
  return [...buckets.values()];
}
