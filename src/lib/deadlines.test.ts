import { describe, expect, it } from "vitest";
import { deadlineInfo, parseDateInput, toDateInputValue } from "./deadlines";

const NOW = new Date(2026, 11, 15, 10, 0, 0);

describe("deadlineInfo", () => {
  it("returns null for empty or invalid dates", () => {
    expect(deadlineInfo(null)).toBeNull();
    expect(deadlineInfo("not-a-date")).toBeNull();
  });

  it("marks past deadlines as overdue", () => {
    expect(deadlineInfo(new Date(2026, 11, 14, 23, 59), { now: NOW })?.tone).toBe("overdue");
  });

  it("marks the next three days as soon", () => {
    expect(deadlineInfo(new Date(2026, 11, 17, 23, 59), { now: NOW })?.tone).toBe("soon");
    expect(deadlineInfo(new Date(2026, 11, 15, 23, 59), { now: NOW })?.label).toBe("今天截止");
  });

  it("shows the date for later deadlines", () => {
    const info = deadlineInfo(new Date(2026, 11, 25, 23, 59), { now: NOW });
    expect(info?.tone).toBe("normal");
    expect(info?.label).toContain("截止");
  });

  it("does not show urgency for locked submissions", () => {
    expect(deadlineInfo(new Date(2026, 11, 14), { now: NOW, locked: true })?.tone).toBe("done");
  });
});

describe("date input helpers", () => {
  it("round-trips a local date through the date input value", () => {
    const value = toDateInputValue(new Date(2026, 11, 20, 23, 59));
    expect(value).toBe("2026-12-20");
    const parsed = parseDateInput(value);
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(11);
    expect(parsed?.getDate()).toBe(20);
    expect(parsed?.getHours()).toBe(23);
  });

  it("returns null for an empty input", () => {
    expect(parseDateInput("")).toBeNull();
  });
});
