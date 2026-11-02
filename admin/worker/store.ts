import type { Article, ArticleStatus, ArticleSummary, ArticleType } from "../shared/types";
import type { Env } from "./env";

/**
 * Truy cập R2 — layout key ở mục 4.1 file 15. Mọi chỗ khác chỉ đi qua module này, không tự
 * ghép key.
 */

const TIEN_TO_BAI = "articles/";
export const KHOA_TRANG_MUC_LUC = "rendered/_index.html";
export const KHOA_SITEMAP = "rendered/_sitemap.xml";
/** Phiên bản giao diện đã dùng để render HTML public hiện có — xem `PHIEN_BAN_GIAO_DIEN`. */
export const KHOA_PHIEN_BAN_GIAO_DIEN = "meta/giao-dien.txt";

export const khoaBai = (id: string) => `${TIEN_TO_BAI}${id}.json`;
export const khoaHtml = (slug: string) => `rendered/${slug}.html`;
const khoaSlug = (slug: string) => `slugs/${slug}.json`;

export interface ChiMucSlug {
  id: string;
  /** `current`: slug đang public của bài; `redirect`: slug cũ, 301 về slug hiện tại. */
  kind: "current" | "redirect";
}

// ── Bài viết ────────────────────────────────────────────────────────────────

export async function docBai(env: Env, id: string): Promise<Article | null> {
  const obj = await env.R2.get(khoaBai(id));
  return obj ? ((await obj.json()) as Article) : null;
}

/** Ghi bài kèm `customMetadata` để trang danh sách không phải tải từng file (mục 4.2 file 15). */
export async function ghiBai(env: Env, bai: Article): Promise<void> {
  await env.R2.put(khoaBai(bai.id), JSON.stringify(bai), {
    httpMetadata: { contentType: "application/json" },
    customMetadata: metadataTuBai(bai),
  });
}

export async function xoaFileBai(env: Env, id: string): Promise<void> {
  await env.R2.delete(khoaBai(id));
}

export function coThayDoiChuaPublish(bai: Pick<Article, "status" | "updatedAt" | "lastRenderedAt">): boolean {
  return bai.status === "published" && !!bai.lastRenderedAt && bai.updatedAt > bai.lastRenderedAt;
}

// R2 giới hạn customMetadata 2 KB; tiếng Việt tốn 2–3 byte/ký tự nên cắt bớt cho chắc.
const cat = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

function metadataTuBai(bai: Article): Record<string, string> {
  return {
    title: cat(bai.title, 200),
    slug: bai.slug,
    status: bai.status,
    type: bai.type,
    updatedAt: bai.updatedAt,
    publishedAt: bai.publishedAt ?? "",
    scheduledAt: bai.scheduledAt ?? "",
    dirty: coThayDoiChuaPublish(bai) ? "1" : "0",
    lastError: cat(bai.lastError ?? "", 200),
  };
}

export async function danhSachTomTat(env: Env): Promise<ArticleSummary[]> {
  const ketQua: ArticleSummary[] = [];
  let cursor: string | undefined;
  do {
    const trang = await env.R2.list({ prefix: TIEN_TO_BAI, cursor, include: ["customMetadata"] });
    for (const obj of trang.objects) {
      const m = obj.customMetadata ?? {};
      ketQua.push({
        id: obj.key.slice(TIEN_TO_BAI.length, -".json".length),
        title: m.title ?? "",
        slug: m.slug ?? "",
        status: (m.status ?? "draft") as ArticleStatus,
        type: (m.type ?? "other") as ArticleType,
        updatedAt: m.updatedAt ?? obj.uploaded.toISOString(),
        publishedAt: m.publishedAt || null,
        scheduledAt: m.scheduledAt || null,
        dirty: m.dirty === "1",
        lastError: m.lastError || null,
      });
    }
    cursor = trang.truncated ? trang.cursor : undefined;
  } while (cursor);
  return ketQua.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// ── Backup ──────────────────────────────────────────────────────────────────

export async function backupBai(env: Env, bai: Article): Promise<void> {
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  await env.R2.put(`backups/${ts}-${bai.id}.json`, JSON.stringify(bai), {
    httpMetadata: { contentType: "application/json" },
  });
}

// ── Chỉ mục slug ────────────────────────────────────────────────────────────

export async function docChiMucSlug(env: Env, slug: string): Promise<ChiMucSlug | null> {
  const obj = await env.R2.get(khoaSlug(slug));
  return obj ? ((await obj.json()) as ChiMucSlug) : null;
}

export async function ghiChiMucSlug(env: Env, slug: string, chiMuc: ChiMucSlug): Promise<void> {
  await env.R2.put(khoaSlug(slug), JSON.stringify(chiMuc), { httpMetadata: { contentType: "application/json" } });
}

export async function xoaChiMucSlug(env: Env, slug: string): Promise<void> {
  await env.R2.delete(khoaSlug(slug));
}
