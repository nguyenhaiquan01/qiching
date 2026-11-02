import { slugify } from "../shared/slug";
import { TAC_GIA_MAC_DINH, type Article, type ArticleInput } from "../shared/types";
import { validateDraft, validatePublish } from "../shared/validate";
import type { Env } from "./env";
import { LoiApi } from "./http";
import { taoIdBai } from "./id";
import { ghiLog } from "./log";
import {
  KHOA_PHIEN_BAN_GIAO_DIEN,
  KHOA_SITEMAP,
  KHOA_TRANG_MUC_LUC,
  backupBai,
  coThayDoiChuaPublish,
  danhSachTomTat,
  docBai,
  docChiMucSlug,
  ghiBai,
  ghiChiMucSlug,
  khoaHtml,
  xoaChiMucSlug,
  xoaFileBai,
} from "./store";
import { renderTrangBai, type CauHinhRender } from "./templates/baiViet";
import { PHIEN_BAN_GIAO_DIEN } from "./templates/layout";
import { renderSitemap, renderTrangMucLuc } from "./templates/mucLuc";

/**
 * Nghiệp vụ bài viết — mục 5.4 file 15. Mọi hàm ném `LoiApi` khi không hợp lệ; router API đổi
 * thành response. Các bước ghi R2 xếp theo thứ tự "ghi cái mới trước, xoá cái cũ sau" để URL
 * public không có khoảnh khắc trả 404, và đều idempotent — lỗi giữa chừng thì publish lại là lành.
 */

export const ACTOR_CRON = "scheduled-cron";

export function cauHinhRender(env: Env): CauHinhRender {
  return { publicOrigin: env.PUBLIC_ORIGIN, canonicalOrigin: env.CANONICAL_ORIGIN, noindex: env.NOINDEX === "true" };
}

const tuyChonValidate = (env: Env) => ({ publicOrigin: env.PUBLIC_ORIGIN });

async function layBai(env: Env, id: string): Promise<Article> {
  const bai = await docBai(env, id);
  if (!bai) throw new LoiApi(404, "Không tìm thấy bài viết");
  return bai;
}

// ── Chuẩn hoá đầu vào ───────────────────────────────────────────────────────

function chuoi(giaTri: unknown, ten: string): string {
  if (giaTri === undefined || giaTri === null) return "";
  if (typeof giaTri !== "string") throw new LoiApi(400, `Trường "${ten}" phải là chuỗi`);
  return giaTri;
}

/** Chỉ nhận đúng các trường admin được sửa; slug trống thì sinh từ tiêu đề. */
export function chuanHoaInput(input: unknown): ArticleInput {
  if (!input || typeof input !== "object") throw new LoiApi(400, "Thiếu dữ liệu bài viết");
  const o = input as Record<string, unknown>;
  const title = chuoi(o.title, "title").trim();
  const slug = chuoi(o.slug, "slug").trim() || slugify(title);
  const coverImage = chuoi(o.coverImage, "coverImage").trim();
  const coverImageAlt = chuoi(o.coverImageAlt, "coverImageAlt").trim();
  return {
    type: (chuoi(o.type, "type") || "seo") as ArticleInput["type"],
    title,
    slug,
    description: chuoi(o.description, "description").trim(),
    markdown: chuoi(o.markdown, "markdown"),
    coverImage: coverImage || null,
    coverImageAlt: coverImageAlt || null,
    authorName: chuoi(o.authorName, "authorName").trim() || TAC_GIA_MAC_DINH,
  };
}

function nemNeuLoi(loi: string[], thongBao: string): void {
  if (loi.length) throw new LoiApi(400, thongBao, loi);
}

/** Slug phải duy nhất trên MỌI bài (kể cả nháp) và không đụng slug cũ đang redirect của bài khác. */
async function kiemTraSlugTrung(env: Env, slug: string, id: string): Promise<void> {
  if (!slug) return;
  const chiMuc = await docChiMucSlug(env, slug);
  let idTrung = chiMuc && chiMuc.id !== id ? chiMuc.id : null;
  const tomTat = await danhSachTomTat(env);
  if (!idTrung) idTrung = tomTat.find((b) => b.id !== id && b.slug === slug)?.id ?? null;
  if (!idTrung) return;
  const ten = tomTat.find((b) => b.id === idTrung)?.title ?? idTrung;
  throw new LoiApi(409, `Slug "${slug}" đang được bài "${ten}" sử dụng`, [
    `Slug "${slug}" đang được bài "${ten}" sử dụng`,
  ]);
}

// ── Tạo / sửa ──────────────────────────────────────────────────────────────

export async function taoBai(env: Env, input: unknown, actor: string): Promise<Article> {
  const du = chuanHoaInput(input);
  nemNeuLoi(validateDraft(du), "Chưa lưu được bài");
  const id = taoIdBai();
  await kiemTraSlugTrung(env, du.slug, id);
  const bayGio = new Date().toISOString();
  const bai: Article = {
    ...du,
    id,
    revision: 1,
    status: "draft",
    publicSlug: null,
    oldSlugs: [],
    scheduledAt: null,
    lastError: null,
    createdAt: bayGio,
    updatedAt: bayGio,
    publishedAt: null,
    lastRenderedAt: null,
    createdBy: actor,
    updatedBy: actor,
  };
  await ghiBai(env, bai);
  await ghiLog(env, "article_create", actor, { articleId: id, slug: bai.slug });
  return bai;
}

/**
 * Lưu bài. `revisionClient` là revision admin đang sửa (header `If-Match`) — lệch với bản trên
 * R2 nghĩa là bài đã bị sửa ở nơi khác, trả 409 kèm bản hiện tại thay vì âm thầm ghi đè.
 * Sửa bài published chỉ đổi bản nguồn; HTML public giữ nguyên tới khi Publish lại.
 */
export async function capNhatBai(
  env: Env,
  id: string,
  input: unknown,
  revisionClient: number,
  actor: string,
): Promise<Article> {
  const cu = await layBai(env, id);
  if (revisionClient !== cu.revision) {
    throw new LoiApi(409, "Bài đã bị sửa ở nơi khác", undefined, { conflict: true, current: cu });
  }
  const du = chuanHoaInput(input);
  nemNeuLoi(validateDraft(du), "Chưa lưu được bài");
  if (du.slug !== cu.slug) await kiemTraSlugTrung(env, du.slug, id);
  const moi: Article = {
    ...cu,
    ...du,
    revision: cu.revision + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
  await ghiBai(env, moi);
  await ghiLog(env, "article_update", actor, { articleId: id, slug: moi.slug });
  return moi;
}

// ── Publish / gỡ ────────────────────────────────────────────────────────────

/** Ngày đăng lùi về quá khứ — chỉ cho lần publish đầu (bài chuyển từ nơi khác về giữ ngày gốc). */
function ngayDangGoc(bai: Article, giaTri: unknown, bayGio: string): string | null {
  if (giaTri === undefined || giaTri === null) return null;
  if (bai.publishedAt) throw new LoiApi(400, "Bài đã từng publish — không đổi được ngày đăng");
  const ngay = typeof giaTri === "string" ? new Date(giaTri) : null;
  if (!ngay || Number.isNaN(ngay.getTime())) throw new LoiApi(400, "publishedAt không phải thời điểm hợp lệ");
  const iso = ngay.toISOString();
  if (iso > bayGio) throw new LoiApi(400, "publishedAt không được ở tương lai — dùng Hẹn giờ");
  return iso;
}

export async function publishBai(env: Env, id: string, actor: string, publishedAt?: unknown): Promise<Article> {
  const bai = await layBai(env, id);
  nemNeuLoi(validatePublish(bai, tuyChonValidate(env)), "Chưa publish được bài");
  await kiemTraSlugTrung(env, bai.slug, id);
  const bayGio = new Date().toISOString();
  const ngayGoc = ngayDangGoc(bai, publishedAt, bayGio);
  await backupBai(env, bai);

  // Đổi slug của bài đang public: slug cũ chuyển thành redirect 301 về slug mới.
  const slugCu = bai.publicSlug && bai.publicSlug !== bai.slug ? bai.publicSlug : null;
  const oldSlugs = [...new Set([...bai.oldSlugs, ...(slugCu ? [slugCu] : [])])].filter((s) => s !== bai.slug);
  const daPublish: Article = {
    ...bai,
    status: "published",
    publicSlug: bai.slug,
    oldSlugs,
    scheduledAt: null,
    lastError: null,
    publishedAt: ngayGoc ?? bai.publishedAt ?? bayGio,
    // Bài giữ ngày gốc: chưa sửa gì sau ngày đó, nên dateModified = ngày đăng (trang không hiện "cập nhật").
    updatedAt: ngayGoc ?? bayGio,
    lastRenderedAt: bayGio,
    revision: bai.revision + 1,
    updatedBy: actor,
  };

  await env.R2.put(khoaHtml(daPublish.slug), renderTrangBai(daPublish, cauHinhRender(env)), {
    httpMetadata: { contentType: "text/html; charset=utf-8" },
  });
  await ghiChiMucSlug(env, daPublish.slug, { id, kind: "current" });
  if (slugCu) {
    await ghiChiMucSlug(env, slugCu, { id, kind: "redirect" });
    await env.R2.delete(khoaHtml(slugCu));
  }
  await ghiBai(env, daPublish);
  await taiTaoTrangChung(env);
  await ghiLog(env, "article_publish", actor, { articleId: id, slug: daPublish.slug, oldSlug: slugCu });
  return daPublish;
}

/** Gỡ khỏi public: URL (và mọi slug cũ đang redirect) trả 404, bài về nháp. */
async function goKhoiPublic(env: Env, bai: Article): Promise<void> {
  if (bai.publicSlug) {
    await env.R2.delete(khoaHtml(bai.publicSlug));
    await xoaChiMucSlug(env, bai.publicSlug);
  }
  for (const s of bai.oldSlugs) await xoaChiMucSlug(env, s);
}

export async function goBai(env: Env, id: string, actor: string): Promise<Article> {
  const bai = await layBai(env, id);
  if (bai.status !== "published") throw new LoiApi(400, "Bài chưa được publish");
  await backupBai(env, bai);
  await goKhoiPublic(env, bai);
  const nhap: Article = {
    ...bai,
    status: "draft",
    publicSlug: null,
    oldSlugs: [],
    lastRenderedAt: null,
    revision: bai.revision + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
  await ghiBai(env, nhap);
  await taiTaoTrangChung(env);
  await ghiLog(env, "article_unpublish", actor, { articleId: id, slug: bai.publicSlug });
  return nhap;
}

export async function xoaBai(env: Env, id: string, actor: string): Promise<void> {
  const bai = await layBai(env, id);
  await backupBai(env, bai);
  if (bai.status === "published") await goKhoiPublic(env, bai);
  await xoaFileBai(env, id);
  if (bai.status === "published") await taiTaoTrangChung(env);
  await ghiLog(env, "article_delete", actor, { articleId: id, slug: bai.slug, status: bai.status });
}

// ── Hẹn giờ ────────────────────────────────────────────────────────────────

export async function henGioBai(env: Env, id: string, scheduledAt: unknown, actor: string): Promise<Article> {
  const bai = await layBai(env, id);
  if (bai.status === "published") throw new LoiApi(400, "Bài đã publish, không hẹn giờ được");
  const thoiDiem = typeof scheduledAt === "string" ? new Date(scheduledAt) : null;
  if (!thoiDiem || Number.isNaN(thoiDiem.getTime())) throw new LoiApi(400, "Thời điểm hẹn giờ không hợp lệ");
  if (thoiDiem.getTime() <= Date.now()) throw new LoiApi(400, "Thời điểm hẹn giờ phải ở tương lai");
  // Hẹn giờ = cam kết sẽ publish, nên phải qua đúng kiểm tra của publish ngay từ bây giờ.
  nemNeuLoi(validatePublish(bai, tuyChonValidate(env)), "Chưa hẹn giờ được");
  await kiemTraSlugTrung(env, bai.slug, id);
  const moi: Article = {
    ...bai,
    status: "scheduled",
    scheduledAt: thoiDiem.toISOString(),
    lastError: null,
    revision: bai.revision + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
  await ghiBai(env, moi);
  await ghiLog(env, "article_schedule", actor, { articleId: id, scheduledAt: moi.scheduledAt });
  return moi;
}

export async function huyHenGioBai(env: Env, id: string, actor: string): Promise<Article> {
  const bai = await layBai(env, id);
  if (bai.status !== "scheduled") throw new LoiApi(400, "Bài không ở trạng thái hẹn giờ");
  const moi: Article = {
    ...bai,
    status: "draft",
    scheduledAt: null,
    lastError: null,
    revision: bai.revision + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
  await ghiBai(env, moi);
  await ghiLog(env, "article_unschedule", actor, { articleId: id });
  return moi;
}

/** Cron: publish mọi bài hẹn giờ đã đến hạn. Lỗi thì bài giữ `scheduled` và ghi `lastError`. */
export async function publishBaiDenHan(env: Env, bayGio = new Date()): Promise<{ daPublish: string[]; loi: string[] }> {
  const denHan = (await danhSachTomTat(env)).filter(
    (b) => b.status === "scheduled" && b.scheduledAt && b.scheduledAt <= bayGio.toISOString(),
  );
  const ketQua = { daPublish: [] as string[], loi: [] as string[] };
  for (const { id } of denHan) {
    try {
      await publishBai(env, id, ACTOR_CRON);
      ketQua.daPublish.push(id);
    } catch (e) {
      const thongBao = e instanceof LoiApi ? [e.message, ...(e.details ?? [])].join(" — ") : String(e);
      ketQua.loi.push(id);
      const bai = await docBai(env, id);
      if (bai) await ghiBai(env, { ...bai, lastError: thongBao, revision: bai.revision + 1 });
      await ghiLog(env, "article_publish_failed", ACTOR_CRON, { articleId: id, error: thongBao });
    }
  }
  return ketQua;
}

// ── Trang chung ─────────────────────────────────────────────────────────────

/** Sinh lại `/bai-viet` và sitemap từ toàn bộ bài published. Chạy sau mọi thay đổi trạng thái public. */
export async function taiTaoTrangChung(env: Env): Promise<void> {
  const idPublished = (await danhSachTomTat(env)).filter((b) => b.status === "published").map((b) => b.id);
  const bai = (await Promise.all(idPublished.map((id) => docBai(env, id)))).filter(
    (b): b is Article => b?.status === "published",
  );
  const cauHinh = cauHinhRender(env);
  await env.R2.put(KHOA_TRANG_MUC_LUC, renderTrangMucLuc(bai, cauHinh), {
    httpMetadata: { contentType: "text/html; charset=utf-8" },
  });
  await env.R2.put(KHOA_SITEMAP, renderSitemap(bai, cauHinh.canonicalOrigin), {
    httpMetadata: { contentType: "application/xml; charset=utf-8" },
  });
}

// ── Render lại khi đổi giao diện ────────────────────────────────────────────

export interface KetQuaRenderLai {
  phienBan: string;
  daRender: number;
  /** Bài có thay đổi chưa publish: KHÔNG render lại (sẽ lộ bản nháp), giữ HTML cũ tới khi Publish lại. */
  boQua: string[];
}

/**
 * Render lại HTML public của mọi bài published bằng template hiện tại. Store không giữ bản đã
 * publish riêng, nên chỉ bài "sạch" (bản nguồn = bản đang public) mới render lại được.
 * `batBuoc = false` (cron): chỉ chạy khi `PHIEN_BAN_GIAO_DIEN` khác bản đã ghi — trả `null` nếu không làm gì.
 */
export async function renderLaiTatCa(env: Env, actor: string, batBuoc: boolean): Promise<KetQuaRenderLai | null> {
  if (!batBuoc && (await (await env.R2.get(KHOA_PHIEN_BAN_GIAO_DIEN))?.text()) === PHIEN_BAN_GIAO_DIEN) return null;

  const ketQua: KetQuaRenderLai = { phienBan: PHIEN_BAN_GIAO_DIEN, daRender: 0, boQua: [] };
  const cauHinh = cauHinhRender(env);
  for (const t of (await danhSachTomTat(env)).filter((b) => b.status === "published")) {
    const bai = await docBai(env, t.id);
    if (bai?.status !== "published" || !bai.publicSlug) continue;
    if (coThayDoiChuaPublish(bai) || bai.slug !== bai.publicSlug) {
      ketQua.boQua.push(bai.id);
      continue;
    }
    await env.R2.put(khoaHtml(bai.publicSlug), renderTrangBai(bai, cauHinh), {
      httpMetadata: { contentType: "text/html; charset=utf-8" },
    });
    ketQua.daRender++;
  }
  await taiTaoTrangChung(env);
  await env.R2.put(KHOA_PHIEN_BAN_GIAO_DIEN, PHIEN_BAN_GIAO_DIEN);
  await ghiLog(env, "articles_rerender", actor, { ...ketQua });
  return ketQua;
}

// ── Xem trước ───────────────────────────────────────────────────────────────

/**
 * HTML y hệt bản publish cho nội dung CHƯA lưu (admin không phải lưu mới xem được). Luôn
 * `noindex`. `id` tuỳ chọn: có thì ghép lên bài thật để lấy ngày đăng/tác giả hiện có.
 */
export async function xemTruoc(env: Env, id: string | null, input: unknown): Promise<string> {
  const du = chuanHoaInput(input);
  const cu = id ? await docBai(env, id) : null;
  const bayGio = new Date().toISOString();
  const tam: Article = {
    id: id ?? "xem-truoc",
    revision: 0,
    status: "draft",
    publicSlug: null,
    oldSlugs: [],
    scheduledAt: null,
    lastError: null,
    createdAt: bayGio,
    publishedAt: null,
    lastRenderedAt: null,
    createdBy: "",
    updatedBy: "",
    ...cu,
    ...du,
    slug: du.slug || "xem-truoc",
    updatedAt: bayGio,
  };
  return renderTrangBai(tam, { ...cauHinhRender(env), noindex: true });
}
