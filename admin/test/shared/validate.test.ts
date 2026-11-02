import { describe, expect, it } from "vitest";
import type { ArticleInput } from "../../shared/types";
import { goiYSeo, validateDraft, validatePublish } from "../../shared/validate";

const tuyChon = { publicOrigin: "https://qiching.org" };

const baiDu: ArticleInput = {
  type: "seo",
  title: "Quẻ Càn là gì? Ý nghĩa quẻ Thuần Càn trong Kinh Dịch",
  slug: "que-can-la-gi",
  description:
    "Tìm hiểu quẻ Thuần Càn: hình quẻ, Thoán từ, Hào từ và cách luận quẻ Càn khi gieo được trong thực tế hằng ngày của bạn đọc.",
  markdown: "## Hình quẻ\n\nSáu hào dương.",
  coverImage: null,
  coverImageAlt: null,
  authorName: "QIChing",
};

describe("validateDraft", () => {
  it("nháp chỉ cần tiêu đề — nội dung trống vẫn lưu được", () => {
    expect(validateDraft({ ...baiDu, slug: "", description: "", markdown: "" })).toEqual([]);
  });

  it("thiếu tiêu đề", () => {
    expect(validateDraft({ ...baiDu, title: "   " })).toEqual(["Tiêu đề không được trống"]);
  });

  it("slug đã nhập thì phải đúng dạng", () => {
    expect(validateDraft({ ...baiDu, slug: "Quẻ Càn" })).toHaveLength(1);
  });
});

describe("validatePublish", () => {
  it("bài đủ thông tin hợp lệ", () => {
    expect(validatePublish(baiDu, tuyChon)).toEqual([]);
  });

  it("liệt kê mọi lỗi cùng lúc", () => {
    const loi = validatePublish({ ...baiDu, slug: "", description: "", markdown: "" }, tuyChon);
    expect(loi).toEqual([
      "Slug không được trống",
      "Mô tả (meta description) không được trống",
      "Nội dung bài viết đang trống",
    ]);
  });

  it("markdown chỉ có khoảng trắng/heading rỗng coi là trống", () => {
    expect(validatePublish({ ...baiDu, markdown: "\n\n   \n" }, tuyChon)).toContain("Nội dung bài viết đang trống");
  });

  it("giới hạn độ dài", () => {
    const loi = validatePublish({ ...baiDu, title: "a".repeat(71), description: "b".repeat(171) }, tuyChon);
    expect(loi).toEqual(["Tiêu đề dài 71 ký tự, tối đa 70", "Mô tả dài 171 ký tự, tối đa 170"]);
  });

  it("ảnh bìa phải hợp lệ và có alt", () => {
    expect(validatePublish({ ...baiDu, coverImage: "javascript:x", coverImageAlt: "" }, tuyChon)).toEqual([
      "Ảnh bìa phải là URL https hoặc ảnh đã upload",
      "Ảnh bìa cần mô tả ảnh (alt text)",
    ]);
    expect(
      validatePublish({ ...baiDu, coverImage: "/bai-viet/media/art_1/a.webp", coverImageAlt: "Quẻ Càn" }, tuyChon),
    ).toEqual([]);
  });
});

describe("goiYSeo", () => {
  it("không gợi ý khi nằm trong khoảng khuyến nghị", () => {
    expect(goiYSeo(baiDu)).toEqual([]);
  });

  it("gợi ý khi quá ngắn, bỏ qua ô trống", () => {
    expect(goiYSeo({ title: "Quẻ Càn", description: "" })).toEqual(["Tiêu đề nên dài 30–60 ký tự (hiện 7)"]);
  });

  it("gợi ý khi mô tả chỉ lặp lại tiêu đề", () => {
    const tieuDe = "Thử luận Âm Dương dưới góc nhìn của hậu thế";
    expect(goiYSeo({ title: tieuDe, description: `${tieuDe}.` })).toContainEqual(expect.stringContaining("lặp lại tiêu đề"));
    expect(goiYSeo({ title: "", description: tieuDe })).not.toContainEqual(expect.stringContaining("lặp lại tiêu đề"));
  });
});
