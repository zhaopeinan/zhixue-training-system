import { describe, expect, it } from "vitest";
import { parsePdfProgress, pdfProgressKey } from "./pdfProgress";

describe("parsePdfProgress", () => {
  it("returns the saved page for valid entries", () => {
    expect(parsePdfProgress('{"page":12,"updatedAt":1}')).toBe(12);
  });

  it("ignores page 1, malformed JSON and invalid page values", () => {
    expect(parsePdfProgress('{"page":1}')).toBeNull();
    expect(parsePdfProgress('{"page":0}')).toBeNull();
    expect(parsePdfProgress('{"page":1.5}')).toBeNull();
    expect(parsePdfProgress('{"page":"abc"}')).toBeNull();
    expect(parsePdfProgress("{not-json")).toBeNull();
    expect(parsePdfProgress(null)).toBeNull();
  });
});

describe("pdfProgressKey", () => {
  it("scopes progress by user and material", () => {
    expect(pdfProgressKey(7, 21)).toBe("zhixue:pdf-progress:7:21");
    expect(pdfProgressKey(7, 21)).not.toBe(pdfProgressKey(8, 21));
  });
});
