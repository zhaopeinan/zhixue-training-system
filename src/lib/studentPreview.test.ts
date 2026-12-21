import { describe, expect, it } from "vitest";
import { isStudentPreview, withStudentPreview, withoutStudentPreview } from "./studentPreview";

describe("student preview helpers", () => {
  it("only treats admins with preview=student as previewing", () => {
    expect(isStudentPreview("preview=student", true)).toBe(true);
    expect(isStudentPreview("?tab=cases&preview=student", true)).toBe(true);
    expect(isStudentPreview("preview=student", false)).toBe(false);
    expect(isStudentPreview("tab=cases", true)).toBe(false);
  });

  it("adds and removes the preview query without dropping other params", () => {
    expect(withStudentPreview("/classes/3?tab=cases", true)).toBe("/classes/3?tab=cases&preview=student");
    expect(withStudentPreview("/classes/3", false)).toBe("/classes/3");
    expect(withoutStudentPreview("/classes/3?tab=drive&preview=student")).toBe("/classes/3?tab=drive");
  });
});
