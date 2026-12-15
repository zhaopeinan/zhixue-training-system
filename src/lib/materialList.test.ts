import { describe, expect, it } from "vitest";
import { filterMaterials, moveItem } from "./materialList";

const materials = [
  { id: 1, title: "新员工入职指引", fileName: "guide.pdf" },
  { id: 2, title: "安全培训手册", fileName: "safety-manual.pdf" },
  { id: 3, title: "考核说明", fileName: "assessment.pdf" },
];

describe("filterMaterials", () => {
  it("matches titles and file names", () => {
    expect(filterMaterials(materials, "入职").map((item) => item.id)).toEqual([1]);
    expect(filterMaterials(materials, "safety").map((item) => item.id)).toEqual([2]);
  });

  it("returns all materials for an empty search", () => {
    expect(filterMaterials(materials, "")).toHaveLength(3);
    expect(filterMaterials(materials, "   ")).toHaveLength(3);
  });
});

describe("moveItem", () => {
  it("moves an item up and down without mutating the input", () => {
    expect(moveItem(materials, 1, -1).map((item) => item.id)).toEqual([2, 1, 3]);
    expect(moveItem(materials, 1, 1).map((item) => item.id)).toEqual([1, 3, 2]);
    expect(materials.map((item) => item.id)).toEqual([1, 2, 3]);
  });

  it("returns an unchanged copy at the edges", () => {
    expect(moveItem(materials, 0, -1).map((item) => item.id)).toEqual([1, 2, 3]);
    expect(moveItem(materials, 2, 1).map((item) => item.id)).toEqual([1, 2, 3]);
  });
});
