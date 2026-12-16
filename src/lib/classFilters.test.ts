import { describe, expect, it } from "vitest";
import { filterClasses, type ClassFilterItem } from "./classFilters";

const studentClasses: Array<ClassFilterItem & { id: string }> = [
  { id: "locked", name: "待解锁班", category: "内部培训", description: null, status: "active", unlocked: false, caseCount: 3, submittedCaseCount: 0 },
  { id: "materials-only", name: "新员工培训", category: "新员工培训", description: "完成入职指引", status: "active", unlocked: true, caseCount: 0, submittedCaseCount: 0 },
  { id: "in-progress", name: "案例实训班", category: "内部培训", description: "完成实训案例", status: "active", unlocked: true, caseCount: 4, submittedCaseCount: 1 },
  { id: "completed", name: "已结业班", category: "内部培训", description: "全部完成", status: "active", unlocked: true, caseCount: 2, submittedCaseCount: 2 },
  { id: "archived", name: "已归档班", category: "内部培训", description: null, status: "archived", unlocked: true, caseCount: 2, submittedCaseCount: 1 },
];

describe("filterClasses for students", () => {
  it("returns every visible class for the all filter", () => {
    expect(filterClasses(studentClasses, { role: "user", filter: "all", search: "" })).toHaveLength(5);
  });

  it("finds locked classes", () => {
    expect(filterClasses(studentClasses, { role: "user", filter: "locked", search: "" }).map((item) => item.id)).toEqual(["locked"]);
  });

  it("finds unlocked classes that still have work", () => {
    expect(filterClasses(studentClasses, { role: "user", filter: "inProgress", search: "" }).map((item) => item.id)).toEqual(["materials-only", "in-progress"]);
  });

  it("finds closed classes the student already joined", () => {
    expect(filterClasses(studentClasses, { role: "user", filter: "archived", search: "" }).map((item) => item.id)).toEqual(["archived"]);
  });

  it("finds classes with every case submitted", () => {
    expect(filterClasses(studentClasses, { role: "user", filter: "completed", search: "" }).map((item) => item.id)).toEqual(["completed"]);
  });

  it("combines search with the status filter", () => {
    expect(filterClasses(studentClasses, { role: "user", filter: "inProgress", search: "新员工" }).map((item) => item.id)).toEqual(["materials-only"]);
  });
});

describe("filterClasses for administrators", () => {
  it("filters active and archived classes by class status", () => {
    expect(filterClasses(studentClasses, { role: "admin", filter: "inProgress", search: "" }).every((item) => item.status === "active")).toBe(true);
    expect(filterClasses(studentClasses, { role: "admin", filter: "archived", search: "" }).map((item) => item.id)).toEqual(["archived"]);
  });

  it("searches names, categories and descriptions", () => {
    expect(filterClasses(studentClasses, { role: "admin", filter: "all", search: "入职" }).map((item) => item.id)).toEqual(["materials-only"]);
    expect(filterClasses(studentClasses, { role: "admin", filter: "all", search: "内部培训" }).every((item) => item.category === "内部培训")).toBe(true);
  });
});
