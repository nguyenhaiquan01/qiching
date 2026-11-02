import { describe, expect, it } from "vitest";
import { boDau } from "../../../src/ui/duongDan";
import { laSlugHopLe, slugify } from "../../shared/slug";

describe("slugify", () => {
  it("khớp boDau() của site chính trên bộ mẫu", () => {
    const mau = [
      "Quẻ Càn là gì?",
      "Địa Phong Thăng",
      "Lôi Trạch Quy Muội",
      "ĐOÀI vi TRẠCH",
      "  Hà Đồ & Lạc Thư — khác nhau thế nào?  ",
      "Tiên Thiên / Hậu Thiên Bát Quái",
      "Cách gieo quẻ bằng 3 đồng xu",
      "---",
      "",
    ];
    for (const s of mau) expect(slugify(s)).toBe(boDau(s));
  });

  it("ra slug hợp lệ cho tiêu đề tiếng Việt", () => {
    expect(slugify("Quẻ Càn là gì?")).toBe("que-can-la-gi");
    expect(laSlugHopLe(slugify("Hà Đồ & Lạc Thư"))).toBe(true);
  });
});

describe("laSlugHopLe", () => {
  it.each(["que-can", "64-que", "a"])("nhận %s", (s) => expect(laSlugHopLe(s)).toBe(true));
  it.each(["", "Que-Can", "que--can", "-que", "que-", "quẻ", "que can", "que/can"])("từ chối %j", (s) =>
    expect(laSlugHopLe(s)).toBe(false),
  );
});
