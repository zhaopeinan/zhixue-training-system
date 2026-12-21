import { describe, expect, it } from "vitest";
import { resolveClassSection, visibleClassSections } from "./classSections";

describe("visibleClassSections", () => {
  it("keeps both resource tabs for admins even when closed", () => {
    expect(visibleClassSections({ isAdmin: true, materialsEnabled: false, driveEnabled: false })).toEqual([
      "materials",
      "cases",
      "drive",
      "stats",
      "members",
    ]);
  });

  it("hides closed resource tabs from students", () => {
    expect(visibleClassSections({ isAdmin: false, materialsEnabled: false, driveEnabled: true })).toEqual(["cases", "drive"]);
    expect(visibleClassSections({ isAdmin: false, materialsEnabled: true, driveEnabled: false })).toEqual(["materials", "cases"]);
    expect(visibleClassSections({ isAdmin: false, materialsEnabled: false, driveEnabled: false })).toEqual(["cases"]);
  });
});

describe("resolveClassSection", () => {
  it("falls back to the first visible section", () => {
    expect(resolveClassSection("materials", ["cases", "drive"])).toBe("cases");
    expect(resolveClassSection("drive", ["materials", "cases"])).toBe("materials");
    expect(resolveClassSection("cases", ["materials", "cases", "drive"])).toBe("cases");
    expect(resolveClassSection(null, ["cases"])).toBe("cases");
  });
});
