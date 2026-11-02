import { MAU_SLUG } from "../shared/slug";
import type { Env } from "./env";
import { cauHinhRender } from "./publisher";
import { KHOA_SITEMAP, KHOA_TRANG_MUC_LUC, docBai, docChiMucSlug, khoaHtml } from "./store";
import { renderTrang404 } from "./templates/khongThay";
import { renderSitemap, renderTrangMucLuc } from "./templates/mucLuc";

/**
 * Trang public `/bai-viet*` — mục 5.5 file 15. Chỉ phục vụ thứ đã render sẵn trên R2; không
 * bao giờ lộ nguồn Markdown, backup hay log.
 */

export function laDuongDanBaiViet(pathname: string): boolean {
  return pathname === "/bai-viet" || pathname.startsWith("/bai-viet/");
}

const HTML = "text/html; charset=utf-8";

function headerChung(env: Env, contentType: string, cacheControl = "public, max-age=300"): Headers {
  const h = new Headers({
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
  });
  // Response của Worker KHÔNG đi qua `public/_headers` của Pages, nên chính sách noindex UAT
  // ở đó không tự áp dụng ở đây — phải gắn tay.
  if (env.NOINDEX === "true") h.set("X-Robots-Tag", "noindex, nofollow");
  return h;
}

function traVe(req: Request, body: BodyInit | null, status: number, headers: Headers): Response {
  return new Response(req.method === "HEAD" ? null : body, { status, headers });
}

function chuyenHuong(req: Request, env: Env, duongDan: string): Response {
  const dich = new URL(duongDan, req.url);
  dich.search = new URL(req.url).search;
  const h = headerChung(env, HTML);
  h.set("Location", dich.toString());
  return traVe(req, null, 301, h);
}

function khongThay(req: Request, env: Env): Response {
  return traVe(req, renderTrang404(env.CANONICAL_ORIGIN), 404, headerChung(env, HTML, "public, max-age=60"));
}

export async function xuLyPublic(req: Request, env: Env): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const { pathname } = new URL(req.url);

  // Một nội dung một URL: bỏ `/` cuối bằng 301 (cùng quy ước với site chính).
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return chuyenHuong(req, env, pathname.replace(/\/+$/, ""));
  }

  if (pathname === "/bai-viet") {
    const obj = await env.R2.get(KHOA_TRANG_MUC_LUC);
    // Bucket mới tinh chưa publish bài nào: vẫn trả trang mục lục rỗng chứ không 404.
    const body = obj ? obj.body : renderTrangMucLuc([], cauHinhRender(env));
    return traVe(req, body, 200, headerChung(env, HTML));
  }

  if (pathname === "/bai-viet/sitemap.xml") {
    const obj = await env.R2.get(KHOA_SITEMAP);
    const body = obj ? obj.body : renderSitemap([], env.CANONICAL_ORIGIN);
    return traVe(req, body, 200, headerChung(env, "application/xml; charset=utf-8"));
  }

  if (pathname.startsWith("/bai-viet/media/")) {
    const khoa = `media/${pathname.slice("/bai-viet/media/".length)}`;
    if (khoa.includes("..")) return khongThay(req, env);
    const obj = await env.R2.get(khoa);
    if (!obj) return khongThay(req, env);
    const loai = obj.httpMetadata?.contentType ?? "application/octet-stream";
    // Tên file có hash nội dung → không bao giờ đổi nội dung dưới cùng URL.
    return traVe(req, obj.body, 200, headerChung(env, loai, "public, max-age=31536000, immutable"));
  }

  // Slug sai dạng (HOA, có dấu...) → 404, KHÔNG tự chuẩn hoá rồi 301: cùng triết lý
  // `phanGiaiSlugQue` ở site chính, không để URL bịa ra "sống" được.
  const slug = pathname.slice("/bai-viet/".length);
  if (!MAU_SLUG.test(slug)) return khongThay(req, env);

  const chiMuc = await docChiMucSlug(env, slug);
  if (!chiMuc) return khongThay(req, env);

  if (chiMuc.kind === "redirect") {
    const bai = await docBai(env, chiMuc.id);
    return bai?.publicSlug ? chuyenHuong(req, env, `/bai-viet/${bai.publicSlug}`) : khongThay(req, env);
  }

  const obj = await env.R2.get(khoaHtml(slug));
  if (!obj) return khongThay(req, env);
  return traVe(req, obj.body, 200, headerChung(env, HTML));
}
