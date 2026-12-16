import { describe, expect, it } from "vitest";
import { dateFromString, dateStringFromDate, formatTrainingDates, normalizeTrainingDates, trainingDatesFromDates } from "./trainingDates";

describe("training dates", () => {
  it("normalizes, deduplicates and sorts date strings", () => {
    expect(normalizeTrainingDates(["2026-12-22", "2026-12-20", "bad", "2026-12-22"])).toEqual(["2026-12-20", "2026-12-22"]);
  });

  it("converts local dates without timezone drift", () => {
    const value = dateStringFromDate(new Date(2026, 11, 20, 23, 59));
    expect(value).toBe("2026-12-20");
    expect(dateFromString(value)?.getDate()).toBe(20);
    expect(dateFromString("not-a-date")).toBeNull();
  });

  it("groups consecutive days and keeps gaps separate", () => {
    expect(formatTrainingDates(["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-25"])).toBe("2026/12/20–22、2026/12/25");
    expect(formatTrainingDates(["2026-12-30", "2027-01-01"])).toBe("2026/12/30、2027/1/1");
    expect(formatTrainingDates([])).toBe("");
  });

  it("converts calendar selections to date strings", () => {
    expect(trainingDatesFromDates([new Date(2026, 11, 20), new Date(2026, 11, 22)])).toEqual(["2026-12-20", "2026-12-22"]);
  });
});
