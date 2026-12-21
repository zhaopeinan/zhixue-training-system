import { describe, expect, it } from "vitest";
import { isStudentPreview, previewRole } from "./previewRole";

describe("previewRole", () => {
  it("lets admins inspect content as a student", () => {
    expect(previewRole("admin", true)).toBe("user");
    expect(isStudentPreview("admin", true)).toBe(true);
  });

  it("keeps the real role when preview is off", () => {
    expect(previewRole("admin", false)).toBe("admin");
    expect(previewRole("admin")).toBe("admin");
    expect(previewRole("user", true)).toBe("user");
    expect(isStudentPreview("user", true)).toBe(false);
  });
});
