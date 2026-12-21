import { describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { assertClassSectionOpen, canAccessClassSection, classSectionClosedMessage } from "./classSections";

describe("class section access", () => {
  it("lets admins manage a closed section", () => {
    expect(canAccessClassSection("admin", false)).toBe(true);
    expect(() => assertClassSectionOpen("admin", false, "materials")).not.toThrow();
  });

  it("blocks students when a section is closed", () => {
    expect(canAccessClassSection("user", false)).toBe(false);
    expect(canAccessClassSection("user", true)).toBe(true);
    expect(() => assertClassSectionOpen("user", false, "drive")).toThrow(TRPCError);
    expect(() => assertClassSectionOpen("user", false, "materials")).toThrow("本班培训课件尚未开放");
    expect(classSectionClosedMessage("drive")).toBe("本班班级网盘尚未开放");
  });
});
