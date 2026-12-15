import { describe, expect, it } from "vitest";
import { isSessionExpiredError, safeReturnPath } from "./session";

describe("safeReturnPath", () => {
  it("keeps same-origin paths including query and hash", () => {
    expect(safeReturnPath("/classes/12?tab=cases&review=4")).toBe("/classes/12?tab=cases&review=4");
    expect(safeReturnPath("/materials/3/read?classId=1")).toBe("/materials/3/read?classId=1");
  });

  it("rejects external, protocol-relative, login and backslash paths", () => {
    expect(safeReturnPath("https://evil.example")).toBe("/classes");
    expect(safeReturnPath("//evil.example/path")).toBe("/classes");
    expect(safeReturnPath("/login")).toBe("/classes");
    expect(safeReturnPath("/login?from=/classes")).toBe("/classes");
    expect(safeReturnPath("/\\evil.example")).toBe("/classes");
  });

  it("falls back for non-string state", () => {
    expect(safeReturnPath(undefined)).toBe("/classes");
    expect(safeReturnPath(null)).toBe("/classes");
    expect(safeReturnPath({ from: "/classes" })).toBe("/classes");
  });
});

describe("isSessionExpiredError", () => {
  it("detects a tRPC UNAUTHORIZED error", () => {
    expect(isSessionExpiredError({ data: { code: "UNAUTHORIZED" } })).toBe(true);
  });

  it("ignores other tRPC codes and non-error values", () => {
    expect(isSessionExpiredError({ data: { code: "FORBIDDEN" } })).toBe(false);
    expect(isSessionExpiredError(new Error("Failed to fetch"))).toBe(false);
    expect(isSessionExpiredError(null)).toBe(false);
    expect(isSessionExpiredError("UNAUTHORIZED")).toBe(false);
  });
});
