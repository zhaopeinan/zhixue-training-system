import { describe, expect, it } from "vitest";
import { toUtcDate } from "./dates";

describe("toUtcDate", () => {
  it("parses MySQL datetime strings as UTC", () => {
    expect(toUtcDate("2026-12-15 10:26:00")?.toISOString()).toBe("2026-12-15T10:26:00.000Z");
  });

  it("keeps Date values and handles missing/invalid values", () => {
    const date = new Date("2026-12-15T10:26:00.000Z");
    expect(toUtcDate(date)).toBe(date);
    expect(toUtcDate(null)).toBeNull();
    expect(toUtcDate("")).toBeNull();
    expect(toUtcDate("not-a-date")).toBeNull();
  });
});
