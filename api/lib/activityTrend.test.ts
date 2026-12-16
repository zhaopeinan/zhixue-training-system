import { describe, expect, it } from "vitest";
import { buildActivityTrend } from "./activityTrend";

const NOW = new Date(2026, 11, 16, 10, 0, 0);

describe("buildActivityTrend", () => {
  it("creates a zero-filled 14-day window in chronological order", () => {
    const trend = buildActivityTrend([], { now: NOW });
    expect(trend).toHaveLength(14);
    expect(trend[0]?.date).toBe("2026-12-03");
    expect(trend.at(-1)?.date).toBe("2026-12-16");
    expect(trend.every((point) => point.submissions === 0 && point.reviews === 0)).toBe(true);
  });

  it("counts submissions and reviews on their local day", () => {
    const trend = buildActivityTrend([
      { submittedAt: new Date(2026, 11, 15, 9, 0), reviewedAt: new Date(2026, 11, 16, 10, 0) },
      { submittedAt: new Date(2026, 11, 15, 18, 0), reviewedAt: null },
      { submittedAt: null, reviewedAt: new Date(2026, 11, 16, 11, 0) },
    ], { now: NOW });
    const day15 = trend.find((point) => point.date === "2026-12-15");
    const day16 = trend.find((point) => point.date === "2026-12-16");
    expect(day15).toMatchObject({ submissions: 2, reviews: 0 });
    expect(day16).toMatchObject({ submissions: 0, reviews: 2 });
  });

  it("ignores activity outside the window", () => {
    const trend = buildActivityTrend([
      { submittedAt: new Date(2026, 10, 1), reviewedAt: new Date(2026, 10, 1) },
    ], { now: NOW });
    expect(trend.every((point) => point.submissions === 0 && point.reviews === 0)).toBe(true);
  });
});
