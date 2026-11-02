import type { Env } from "./env";
import { LoiApi, docJson, json } from "./http";
import { MAU_ID_BAI } from "./id";
import { uploadAnh } from "./media";
import {
  capNhatBai,
  goBai,
  henGioBai,
  huyHenGioBai,
  publishBai,
  renderLaiTatCa,
  taoBai,
  xemTruoc,
  xoaBai,
} from "./publisher";
import { danhSachTomTat, docBai } from "./store";

/** Router `/api/*` của admin — mục 5.3 file 15. Gọi SAU khi đã xác thực; `actor` là email từ JWT. */
export async function xuLyApi(req: Request, env: Env, actor: string): Promise<Response> {
  const { pathname } = new URL(req.url);
  const phuongThuc = req.method;

  // Chặn CSRF: request ghi phải đến từ chính trang admin. Cookie Access là SameSite=Lax nên
  // vốn đã không đi kèm POST chéo site; đây là lớp thứ hai.
  if (phuongThuc !== "GET" && phuongThuc !== "HEAD") {
    const origin = req.headers.get("Origin");
    if (origin && origin !== `https://${env.ADMIN_HOST}` && env.ENVIRONMENT !== "local") {
      throw new LoiApi(403, "Origin không hợp lệ");
    }
  }

  if (pathname === "/api/me" && phuongThuc === "GET") {
    return json({ email: actor, environment: env.ENVIRONMENT, publicOrigin: env.PUBLIC_ORIGIN });
  }

  if (pathname === "/api/articles") {
    if (phuongThuc === "GET") return json({ articles: await danhSachTomTat(env) });
    if (phuongThuc === "POST") return json({ article: await taoBai(env, await docJson(req), actor) }, 201);
  }

  if (pathname === "/api/preview" && phuongThuc === "POST") {
    const body = await docJson<{ id?: unknown; article?: unknown }>(req);
    const id = typeof body.id === "string" && MAU_ID_BAI.test(body.id) ? body.id : null;
    return json({ html: await xemTruoc(env, id, body.article) });
  }

  // Không cần đợi cron sau khi deploy giao diện mới.
  if (pathname === "/api/render-lai" && phuongThuc === "POST") {
    return json(await renderLaiTatCa(env, actor, true));
  }

  if (pathname === "/api/media" && phuongThuc === "POST") {
    return json(await uploadAnh(req, env, actor), 201);
  }

  const khop = /^\/api\/articles\/([^/]+)(?:\/(publish|unpublish|schedule|unschedule))?$/.exec(pathname);
  if (khop) {
    const [, id, hanhDong] = khop;
    if (!MAU_ID_BAI.test(id)) throw new LoiApi(404, "Không tìm thấy bài viết");

    if (!hanhDong) {
      if (phuongThuc === "GET") {
        const bai = await docBai(env, id);
        if (!bai) throw new LoiApi(404, "Không tìm thấy bài viết");
        return json({ article: bai });
      }
      if (phuongThuc === "PUT") {
        const revision = Number(req.headers.get("If-Match"));
        if (!Number.isInteger(revision) || revision < 1) {
          throw new LoiApi(428, "Thiếu header If-Match (revision của bài đang sửa)");
        }
        return json({ article: await capNhatBai(env, id, await docJson(req), revision, actor) });
      }
      if (phuongThuc === "DELETE") {
        await xoaBai(env, id, actor);
        return json({ ok: true });
      }
    } else if (phuongThuc === "POST") {
      if (hanhDong === "publish") {
        // Body tuỳ chọn: `{ publishedAt }` để giữ ngày đăng gốc của bài chuyển từ nơi khác về.
        const coBody = (await req.clone().text()).trim() !== "";
        const body = coBody ? await docJson<{ publishedAt?: unknown }>(req) : {};
        return json({ article: await publishBai(env, id, actor, body.publishedAt) });
      }
      if (hanhDong === "unpublish") return json({ article: await goBai(env, id, actor) });
      if (hanhDong === "unschedule") return json({ article: await huyHenGioBai(env, id, actor) });
      const body = await docJson<{ scheduledAt?: unknown }>(req);
      return json({ article: await henGioBai(env, id, body.scheduledAt, actor) });
    }
  }

  throw new LoiApi(404, "Không có API này");
}
