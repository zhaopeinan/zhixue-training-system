import { describe, expect, it } from "vitest";
import { buildActivityTrend } from "./activityTrend";

const NOW = new Date(2026, 11, 16, 10, 0, 0);

describe("buildActivityTrend", () => {
  it("creates a zero-filled 14-day window in chronological order", () => {
    const trend = buildActivityTrend([], { now: NOW });
    expect(trend).toHaveLength(14);
    expect(trend[0]?.date).toBe("2026-12-03");
    expect(trend.at(-1)?.date).toBe("2026-12-16");
    expect(trend.every((point) => point.submissions === 0)).toBe(true);
  });

  it("counts submissions on their local day", () => {
    const trend = buildActivityTrend([
      { submittedAt: new Date(2026, 11, 15, 9, 0) },
      { submittedAt: new Date(2026, 11, 15, 18, 0) },
      { submittedAt: new Date(2026, 11, 16, 11, 0) },
    ], { now: NOW });
    const day15 = trend.find((point) => point.date === "2026-12-15");
    const day16 = trend.find((point) => point.date === "2026-12-16");
    expect(day15?.submissions).toBe(2);
    expect(day16?.submissions).toBe(1);
  });

  it("ignores activity outside the window", () => {
    const trend = buildActivityTrend([{ submittedAt: new Date(2026, 10, 1) }], { now: NOW });
    expect(trend.every((point) => point.submissions === 0)).toBe(true);
  });
});
