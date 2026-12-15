import { describe, expect, it } from "vitest";
import { filterMembers, type MemberFilterItem } from "./memberFilters";

const members: Array<MemberFilterItem & { id: string }> = [
  { id: "lin", name: "林小满", username: "13800138000", phone: "13800138000" },
  { id: "wang", name: "王五", username: "wangwu", phone: "13900139000" },
  { id: "zhao", name: "赵六", username: "zhaoliu", phone: null },
];

describe("filterMembers", () => {
  it("returns everyone when the search is empty", () => {
    expect(filterMembers(members, "")).toHaveLength(3);
    expect(filterMembers(members, "   ")).toHaveLength(3);
  });

  it("matches name, username and phone", () => {
    expect(filterMembers(members, "林小满").map((item) => item.id)).toEqual(["lin"]);
    expect(filterMembers(members, "wangwu").map((item) => item.id)).toEqual(["wang"]);
    expect(filterMembers(members, "13900139000").map((item) => item.id)).toEqual(["wang"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterMembers(members, "不存在")).toEqual([]);
  });
});
