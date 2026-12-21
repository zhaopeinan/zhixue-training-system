import { describe, expect, it } from "vitest";
import { crc32, createStoreZip, readStoreZip } from "./zipStore";

describe("createStoreZip", () => {
  it("round-trips stored files with UTF-8 names", () => {
    const zip = createStoreZip([
      { name: "复核闭环测试班/周复核_作品.txt", data: new TextEncoder().encode("hello") },
      { name: "清单.csv", data: new TextEncoder().encode("a,b") },
    ]);
    expect(crc32(new TextEncoder().encode("hello"))).toBe(0x3610a686);
    const files = readStoreZip(zip);
    expect(files.map((item) => item.name)).toEqual(["复核闭环测试班/周复核_作品.txt", "清单.csv"]);
    expect(new TextDecoder().decode(files[0]?.data)).toBe("hello");
    expect(new TextDecoder().decode(files[1]?.data)).toBe("a,b");
  });
});
