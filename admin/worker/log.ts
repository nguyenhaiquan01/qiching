import type { Env } from "./env";

export type HanhDong =
  | "article_create"
  | "article_update"
  | "article_publish"
  | "article_unpublish"
  | "article_schedule"
  | "article_unschedule"
  | "article_delete"
  | "article_publish_failed"
  | "articles_rerender"
  | "media_upload";

/**
 * Nhật ký thao tác — mỗi dòng một object `logs/YYYY-MM/<thời điểm>-<ngẫu nhiên>.json`.
 * Khác TDC (đọc → push → ghi lại một file JSON mỗi tháng): R2 không có transaction, hai thao
 * tác đồng thời ở cách cũ sẽ ghi đè mất log của nhau; ghi object riêng thì không tranh chấp.
 * Lỗi ghi log không được làm hỏng thao tác chính.
 */
export async function ghiLog(
  env: Env,
  hanhDong: HanhDong,
  actor: string,
  chiTiet: Record<string, unknown> = {},
): Promise<void> {
  const luc = new Date().toISOString();
  const khoa = `logs/${luc.slice(0, 7)}/${luc.replace(/[:.]/g, "-")}-${crypto.randomUUID().slice(0, 8)}.json`;
  try {
    await env.R2.put(khoa, JSON.stringify({ action: hanhDong, actor, timestamp: luc, ...chiTiet }), {
      httpMetadata: { contentType: "application/json" },
    });
  } catch (loi) {
    console.error("ghiLog thất bại", loi);
  }
}
