import { xuLyApi } from "./api";
import { xacThucAccess } from "./auth";
import type { Env } from "./env";
import { LoiApi, jsonLoi } from "./http";
import { laDuongDanBaiViet, xuLyPublic } from "./public";
import { ACTOR_CRON, publishBaiDenHan, renderLaiTatCa } from "./publisher";

/**
 * Một Worker, dispatch theo HOST (mục 5.1 file 15):
 * - host admin: `/api/*` → xác thực Access rồi vào API; còn lại → SPA admin (static assets).
 * - host public (qiching.org): `/bai-viet*` → trang bài viết từ R2.
 *
 * `run_worker_first: true` trong wrangler.jsonc là điều kiện để dispatch này có tác dụng: nếu
 * assets được phục vụ trước, SPA fallback sẽ trả index.html admin cho cả `qiching.org/bai-viet/x`.
 */

async function xuLyAdmin(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname.startsWith("/api/")) {
    try {
      return await xuLyApi(req, env, await xacThucAccess(req, env));
    } catch (loi) {
      if (loi instanceof LoiApi) return jsonLoi(loi);
      console.error(loi);
      return jsonLoi(new LoiApi(500, "Lỗi máy chủ, vui lòng thử lại"));
    }
  }

  const res = await env.ASSETS.fetch(req);
  const h = new Headers(res.headers);
  h.set("X-Robots-Tag", "noindex, nofollow");
  // Preview chạy trong `<iframe sandbox>` (origin rỗng) nên tải font là request chéo origin.
  if (url.pathname.startsWith("/fonts/")) h.set("Access-Control-Allow-Origin", "*");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.hostname === env.ADMIN_HOST) return xuLyAdmin(req, env);
    if (laDuongDanBaiViet(url.pathname)) return xuLyPublic(req, env);
    // Route `…/bai-viet*` khớp cả `/bai-vietnam`: không phải của Worker — chuyển nguyên request về
    // origin (Pages).
    if (url.pathname.startsWith("/bai-viet")) return fetch(req);
    // Chỉ xảy ra khi route trong wrangler.jsonc khai sai — không bao giờ để rơi vào SPA admin.
    return new Response("Not found", { status: 404 });
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      publishBaiDenHan(env).then((kq) => {
        if (kq.daPublish.length || kq.loi.length) console.log("cron hẹn giờ", kq);
      }),
    );
    ctx.waitUntil(
      renderLaiTatCa(env, ACTOR_CRON, false).then((kq) => {
        if (kq) console.log("cron render lại theo giao diện mới", kq);
      }),
    );
  },
} satisfies ExportedHandler<Env>;
