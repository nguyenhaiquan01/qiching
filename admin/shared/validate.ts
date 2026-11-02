import { htmlSangText } from "./html";
import { laAnhHopLe, renderMarkdown, type TuyChonRender } from "./markdown";
import { laSlugHopLe } from "./slug";
import { LOAI_BAI, type ArticleInput } from "./types";

/**
 * Kiểm tra bài viết — chạy ở cả client (báo lỗi tức thì) lẫn server (chốt chặn thật).
 * Trả về MỌI lỗi cùng lúc để admin sửa một lượt (file 14 mục 5.2), mảng rỗng = hợp lệ.
 *
 * Hai mức (mục 29–31 file 12): nháp được phép dở dang, publish thì phải đủ.
 * Kiểm tra slug trùng KHÔNG ở đây — cần đọc dữ liệu, server tự làm.
 */

export const GIOI_HAN = {
  tieuDeToiDa: 70,
  moTaToiDa: 170,
  /** Khoảng khuyến nghị cho snippet Google — vượt ra chỉ cảnh báo, không chặn. */
  tieuDeGoiY: [30, 60],
  moTaGoiY: [120, 160],
} as const;

export function validateDraft(bai: ArticleInput): string[] {
  const loi: string[] = [];
  if (!bai.title.trim()) loi.push("Tiêu đề không được trống");
  if (bai.slug && !laSlugHopLe(bai.slug)) {
    loi.push("Slug chỉ dùng chữ thường không dấu, số và dấu gạch ngang (ví dụ: que-can-la-gi)");
  }
  if (!LOAI_BAI.includes(bai.type)) loi.push("Loại bài không hợp lệ");
  return loi;
}

export function validatePublish(bai: ArticleInput, tuyChon: TuyChonRender): string[] {
  const loi = validateDraft(bai);
  const tieuDe = bai.title.trim();
  const moTa = bai.description.trim();

  if (tieuDe.length > GIOI_HAN.tieuDeToiDa) {
    loi.push(`Tiêu đề dài ${tieuDe.length} ký tự, tối đa ${GIOI_HAN.tieuDeToiDa}`);
  }
  if (!bai.slug) loi.push("Slug không được trống");
  if (!moTa) loi.push("Mô tả (meta description) không được trống");
  else if (moTa.length > GIOI_HAN.moTaToiDa) {
    loi.push(`Mô tả dài ${moTa.length} ký tự, tối đa ${GIOI_HAN.moTaToiDa}`);
  }
  if (!htmlSangText(renderMarkdown(bai.markdown, tuyChon))) loi.push("Nội dung bài viết đang trống");
  if (bai.coverImage) {
    if (!laAnhHopLe(bai.coverImage)) loi.push("Ảnh bìa phải là URL https hoặc ảnh đã upload");
    if (!bai.coverImageAlt?.trim()) loi.push("Ảnh bìa cần mô tả ảnh (alt text)");
  }
  if (!bai.authorName.trim()) loi.push("Tác giả không được trống");
  return loi;
}

/** Cảnh báo SEO không chặn publish — hiện cạnh ô nhập. */
export function goiYSeo(bai: Pick<ArticleInput, "title" | "description">): string[] {
  const goiY: string[] = [];
  const dt = bai.title.trim().length;
  const dm = bai.description.trim().length;
  const [tdMin, tdMax] = GIOI_HAN.tieuDeGoiY;
  const [mtMin, mtMax] = GIOI_HAN.moTaGoiY;
  if (dt && (dt < tdMin || dt > tdMax)) goiY.push(`Tiêu đề nên dài ${tdMin}–${tdMax} ký tự (hiện ${dt})`);
  if (dm && (dm < mtMin || dm > mtMax)) goiY.push(`Mô tả nên dài ${mtMin}–${mtMax} ký tự (hiện ${dm})`);
  const chuan = (t: string) => t.trim().toLowerCase().replace(/[.!?…\s]+$/u, "");
  if (dt && dm && chuan(bai.description).startsWith(chuan(bai.title))) {
    goiY.push("Mô tả đang lặp lại tiêu đề — nên nói thêm người đọc sẽ hiểu/làm được gì sau bài");
  }
  return goiY;
}
