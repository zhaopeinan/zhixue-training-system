import { describe, expect, it } from "vitest";
import { fileNameFromDisposition } from "./downloadCasePack";

describe("pack download filename", () => {
  it("prefers the UTF-8 filename from Content-Disposition", () => {
    expect(fileNameFromDisposition(`attachment; filename="submissions.zip"; filename*=UTF-8''${encodeURIComponent("复核闭环测试班-案例二-学员作品.zip")}`)).toBe("复核闭环测试班-案例二-学员作品.zip");
    expect(fileNameFromDisposition(null)).toBe("学员作品.zip");
  });
});
