import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN, api, caiDatAccess, donR2, env, goiWorker, taoVaPublish, trangPublic } from "./troGiup";

beforeAll(caiDatAccess);
beforeEach(donR2);

// PNG 1x1 hợp lệ.
const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="),
  (c) => c.charCodeAt(0),
);

function form(du: Uint8Array, ten: string, articleId?: string): FormData {
  const f = new FormData();
  f.set("file", new File([du], ten));
  if (articleId) f.set("articleId", articleId);
  return f;
}

describe("trang public", () => {
  it("bucket mới tinh: mục lục và sitemap vẫn 200", async () => {
    const mucLuc = await trangPublic("/bai-viet");
    expect(mucLuc.status).toBe(200);
    expect(await mucLuc.text()).toContain("Chưa có bài viết nào");
    expect((await trangPublic("/bai-viet/sitemap.xml")).headers.get("Content-Type")).toContain("application/xml");
  });

  it("dấu / cuối → 301 về URL không có /", async () => {
    const res = await trangPublic("/bai-viet/que-can-la-gi/");
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe(`${env.PUBLIC_ORIGIN}/bai-viet/que-can-la-gi`);
    expect((await trangPublic("/bai-viet/")).headers.get("Location")).toBe(`${env.PUBLIC_ORIGIN}/bai-viet`);
  });

  it("slug sai dạng hoặc không tồn tại → 404 thật có giao diện, noindex", async () => {
    await taoVaPublish();
    for (const duongDan of ["/bai-viet/QUE-CAN-LA-GI", "/bai-viet/khong-co", "/bai-viet/a/b"]) {
      const res = await trangPublic(duongDan);
      expect(res.status, duongDan).toBe(404);
      const html = await res.text();
      expect(html).toContain("Không tìm thấy bài viết");
      expect(html).toContain('content="noindex, nofollow"');
    }
  });

  it("HEAD trả header không body; POST → 405", async () => {
    await taoVaPublish();
    const head = await trangPublic("/bai-viet/que-can-la-gi", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
    expect((await trangPublic("/bai-viet/que-can-la-gi", { method: "POST" })).status).toBe(405);
  });

  it("không bao giờ lộ nguồn bài, backup, log", async () => {
    const bai = await taoVaPublish();
    for (const p of [`/bai-viet/media/../articles/${bai.id}.json`, "/bai-viet/media/..%2Farticles"]) {
      expect((await trangPublic(p)).status).toBe(404);
    }
  });

  it("host public ngoài /bai-viet không bao giờ rơi vào SPA admin", async () => {
    const res = await goiWorker(new Request(`${env.PUBLIC_ORIGIN}/admin`));
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("<!doctype html>");
  });

  it("host admin ngoài /api → SPA, có noindex", async () => {
    const res = await goiWorker(new Request(`${ADMIN}/bai-viet/moi`));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });
});

describe("upload ảnh", () => {
  it("PNG → lưu dưới tên có hash, phục vụ public với cache immutable", async () => {
    const res = await api("/api/media", { method: "POST", body: form(PNG, "Hình Quẻ Càn.png") });
    expect(res.status).toBe(201);
    const { url } = (await res.json()) as { url: string };
    expect(url).toMatch(/^\/bai-viet\/media\/chung\/[0-9a-f]{8}-hinh-que-can\.png$/);

    const anh = await trangPublic(url);
    expect(anh.status).toBe(200);
    expect(anh.headers.get("Content-Type")).toBe("image/png");
    expect(anh.headers.get("Cache-Control")).toContain("immutable");
  });

  it("file không phải ảnh (dù đặt đuôi .png) → 415", async () => {
    const gia = new TextEncoder().encode("<svg onload=alert(1)>đây không phải ảnh</svg>");
    expect((await api("/api/media", { method: "POST", body: form(gia, "x.png") })).status).toBe(415);
  });

  it("quá 5 MB → 413", async () => {
    const to = new Uint8Array(5 * 1024 * 1024 + 1);
    to.set(PNG);
    expect((await api("/api/media", { method: "POST", body: form(to, "to.png") })).status).toBe(413);
  });
});

describe("ranh giới route với site chính", () => {
  it("/bai-viet có query string vẫn do Worker trả", async () => {
    const res = await trangPublic("/bai-viet?utm_source=fb");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('class="app-shell theme-stitch"');
  });

  it("path chỉ trùng tiền tố (/bai-vietnam) được chuyển nguyên về Pages", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("trang cua pages", { status: 200 }));
    const res = await trangPublic("/bai-vietnam?x=1");
    expect(await res.text()).toBe("trang cua pages");
    const req = fetchSpy.mock.calls.at(-1)?.[0] as Request;
    expect(req.url).toBe(`${env.PUBLIC_ORIGIN}/bai-vietnam?x=1`);
  });
});
