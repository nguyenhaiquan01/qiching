/**
 * Slug bài viết — CÙNG quy tắc với `boDau()` ở `src/ui/duongDan.ts` của site chính, để URL bài
 * viết và URL các trang khác không mỗi nơi một kiểu. Không import thẳng từ site chính vì file đó
 * kéo theo cả dữ liệu 64 quẻ vào bundle Worker; test `slug.test.ts` đối chiếu hai hàm với nhau.
 */
export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const MAU_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function laSlugHopLe(slug: string): boolean {
  return MAU_SLUG.test(slug);
}
