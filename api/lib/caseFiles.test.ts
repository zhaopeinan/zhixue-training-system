import { describe, expect, it } from "vitest";
import { caseResultFileKeys } from "./caseFiles";

describe("caseResultFileKeys", () => {
  it("extracts result file keys for uploaded case files", () => {
    expect(caseResultFileKeys({ resultFile: { fileKey: "case-results/1/file.pdf", fileName: "file.pdf" } })).toEqual(["case-results/1/file.pdf"]);
  });

  it("returns an empty list for title forms and malformed data", () => {
    expect(caseResultFileKeys({ personal: { name: "测试" } })).toEqual([]);
    expect(caseResultFileKeys(null)).toEqual([]);
    expect(caseResultFileKeys({ resultFile: null })).toEqual([]);
    expect(caseResultFileKeys({ resultFile: { fileKey: 123 } })).toEqual([]);
  });
});
