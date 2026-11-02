import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ArticleSummary } from "../../shared/types";
import { ACTOR_CRON, publishBaiDenHan, renderLaiTatCa } from "../../worker/publisher";
import { KHOA_PHIEN_BAN_GIAO_DIEN, khoaHtml } from "../../worker/store";
import { BAI_DU, api, caiDatAccess, donR2, env, taoVaPublish, trangPublic, type BaiJson } from "./troGiup";

beforeAll(caiDatAccess);
beforeEach(donR2);

const docBai = async (res: Response) => ((await res.json()) as BaiJson).article;
const danhSach = async () =>
  ((await (await api("/api/articles")).json()) as { articles: ArticleSummary[] }).articles;

async function luu(id: string, revision: number, du: object) {
  return api(`/api/articles/${id}`, { method: "PUT", json: du, headers: { "If-Match": String(revision) } });
}

describe("nháp", () => {
  it("lưu được chỉ với tiêu đề; slug tự sinh", async () => {
    const res = await api("/api/articles", { method: "POST", json: { title: "Hà Đồ và Lạc Thư" } });
    expect(res.status).toBe(201);
    const bai = await docBai(res);
    expect(bai).toMatchObject({ status: "draft", slug: "ha-do-va-lac-thu", revision: 1, createdBy: "admin@qiching.test" });
    expect(await danhSach()).toEqual([expect.objectContaining({ id: bai.id, title: "Hà Đồ và Lạc Thư", status: "draft" })]);
  });

  it("thiếu tiêu đề → 400 kèm chi tiết", async () => {
    const res = await api("/api/articles", { method: "POST", json: { markdown: "x" } });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: ["Tiêu đề không được trống"] });
  });

  it("slug trùng bài khác → 409 nêu tên bài", async () => {
    await api("/api/articles", { method: "POST", json: { title: "Bài A", slug: "trung" } });
    const res = await api("/api/articles", { method: "POST", json: { title: "Bài B", slug: "trung" } });
    expect(res.status).toBe(409);
    expect((await res.json()) as { error: string }).toMatchObject({ error: expect.stringContaining('"Bài A"') });
  });

  it("lưu cần If-Match; revision cũ → 409 kèm bản hiện tại", async () => {
    const bai = await docBai(await api("/api/articles", { method: "POST", json: { title: "Bài" } }));
    expect((await api(`/api/articles/${bai.id}`, { method: "PUT", json: { title: "x" } })).status).toBe(428);

    const lan1 = await luu(bai.id, 1, { title: "Tab 1" });
    expect(lan1.status).toBe(200);
    expect((await docBai(lan1)).revision).toBe(2);

    const lan2 = await luu(bai.id, 1, { title: "Tab 2" });
    expect(lan2.status).toBe(409);
    expect(await lan2.json()).toMatchObject({ conflict: true, current: { title: "Tab 1", revision: 2 } });
  });

  it("id sai dạng → 404", async () => {
    expect((await api("/api/articles/%2E%2E%2Fsecrets")).status).toBe(404);
    expect((await api("/api/articles/art_khong-ton-tai")).status).toBe(404);
  });
});

describe("publish", () => {
  it("bài thiếu thông tin → 400 liệt kê đủ lỗi", async () => {
    const bai = await docBai(await api("/api/articles", { method: "POST", json: { title: "Nháp dở" } }));
    const res = await api(`/api/articles/${bai.id}/publish`, { method: "POST" });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { details: string[] }).details).toEqual([
      "Mô tả (meta description) không được trống",
      "Nội dung bài viết đang trống",
    ]);
  });

  it("publish → HTML public đủ SEO, có trong mục lục và sitemap", async () => {
    const bai = await taoVaPublish();
    expect(bai).toMatchObject({ status: "published", publicSlug: "que-can-la-gi" });
    expect(bai.publishedAt).toBe(bai.lastRenderedAt);

    const res = await trangPublic("/bai-viet/que-can-la-gi");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow"); // env test giống UAT
    const html = await res.text();
    expect(html).toContain(`<title>${BAI_DU.title} | QIChing</title>`);
    expect(html).toContain('<link rel="canonical" href="https://qiching.org/bai-viet/que-can-la-gi">');
    expect(html).toContain('"@type":"Article"');
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain('<h2 id="mo-dau">Mở đầu</h2>');
    expect(html).toContain('<a href="/64-que/1-thuan-can">quẻ Càn</a>');

    const mucLuc = await (await trangPublic("/bai-viet")).text();
    expect(mucLuc).toContain('href="/bai-viet/que-can-la-gi"');
    const sitemap = await (await trangPublic("/bai-viet/sitemap.xml")).text();
    expect(sitemap).toContain("<loc>https://qiching.org/bai-viet/que-can-la-gi</loc>");
  });

  it("sửa bài đã publish: public giữ bản cũ tới khi Publish lại", async () => {
    const bai = await taoVaPublish();
    const daLuu = await docBai(await luu(bai.id, bai.revision, { ...BAI_DU, title: "Tiêu đề mới về quẻ Càn trong Kinh Dịch" }));
    expect((await danhSach()).find((b) => b.id === bai.id)?.dirty).toBe(true);
    expect(await (await trangPublic("/bai-viet/que-can-la-gi")).text()).toContain(BAI_DU.title);

    await api(`/api/articles/${daLuu.id}/publish`, { method: "POST" });
    expect(await (await trangPublic("/bai-viet/que-can-la-gi")).text()).toContain("Tiêu đề mới về quẻ Càn");
    expect((await danhSach()).find((b) => b.id === bai.id)?.dirty).toBe(false);
  });

  it("đổi slug + publish lại → slug cũ 301, sitemap chỉ còn slug mới", async () => {
    const bai = await taoVaPublish();
    await luu(bai.id, bai.revision, { ...BAI_DU, slug: "y-nghia-que-can" });
    // Chưa publish lại: URL cũ vẫn sống.
    expect((await trangPublic("/bai-viet/que-can-la-gi")).status).toBe(200);

    const moi = await docBai(await api(`/api/articles/${bai.id}/publish`, { method: "POST" }));
    expect(moi.oldSlugs).toEqual(["que-can-la-gi"]);
    const cu = await trangPublic("/bai-viet/que-can-la-gi?utm=x");
    expect(cu.status).toBe(301);
    expect(cu.headers.get("Location")).toBe(`${env.PUBLIC_ORIGIN}/bai-viet/y-nghia-que-can?utm=x`);
    expect((await trangPublic("/bai-viet/y-nghia-que-can")).status).toBe(200);

    const sitemap = await (await trangPublic("/bai-viet/sitemap.xml")).text();
    expect(sitemap).toContain("/bai-viet/y-nghia-que-can<");
    expect(sitemap).not.toContain("/bai-viet/que-can-la-gi<");

    // Slug cũ đang redirect vẫn được giữ chỗ — bài khác không lấy được.
    const tranh = await api("/api/articles", { method: "POST", json: { title: "Bài khác", slug: "que-can-la-gi" } });
    expect(tranh.status).toBe(409);
  });

  it("gỡ bài → URL và slug cũ đều 404, biến khỏi mục lục", async () => {
    const bai = await taoVaPublish();
    await luu(bai.id, bai.revision, { ...BAI_DU, slug: "slug-moi" });
    const moi = await docBai(await api(`/api/articles/${bai.id}/publish`, { method: "POST" }));

    const go = await api(`/api/articles/${moi.id}/unpublish`, { method: "POST" });
    expect(await docBai(go)).toMatchObject({ status: "draft", publicSlug: null, oldSlugs: [] });
    expect((await trangPublic("/bai-viet/slug-moi")).status).toBe(404);
    expect((await trangPublic("/bai-viet/que-can-la-gi")).status).toBe(404);
    expect(await (await trangPublic("/bai-viet")).text()).not.toContain("slug-moi");
  });

  it("xoá bài đã publish → có backup, URL 404", async () => {
    const bai = await taoVaPublish();
    const res = await api(`/api/articles/${bai.id}`, { method: "DELETE" });
    expect(res.status).toBe(200);
    expect((await trangPublic("/bai-viet/que-can-la-gi")).status).toBe(404);
    expect((await api(`/api/articles/${bai.id}`)).status).toBe(404);
    const backup = await env.R2.list({ prefix: "backups/" });
    expect(backup.objects.some((o) => o.key.endsWith(`${bai.id}.json`))).toBe(true);
  });

  it("có ghi log kèm người thao tác", async () => {
    await taoVaPublish();
    const log = await env.R2.list({ prefix: "logs/" });
    const noiDung = await Promise.all(log.objects.map(async (o) => (await env.R2.get(o.key))!.json()));
    expect(noiDung).toContainEqual(expect.objectContaining({ action: "article_publish", actor: "admin@qiching.test" }));
  });
});

describe("hẹn giờ", () => {
  const sau = (phut: number) => new Date(Date.now() + phut * 60_000).toISOString();

  it("thời điểm quá khứ → 400; bài chưa đủ → 400", async () => {
    const du = await docBai(await api("/api/articles", { method: "POST", json: BAI_DU }));
    const quaKhu = await api(`/api/articles/${du.id}/schedule`, { method: "POST", json: { scheduledAt: sau(-5) } });
    expect(quaKhu.status).toBe(400);
    const doDang = await docBai(await api("/api/articles", { method: "POST", json: { title: "Dở dang" } }));
    const res = await api(`/api/articles/${doDang.id}/schedule`, { method: "POST", json: { scheduledAt: sau(10) } });
    expect(res.status).toBe(400);
  });

  it("cron publish bài đến hạn, không đụng bài chưa đến hạn", async () => {
    const a = await docBai(await api("/api/articles", { method: "POST", json: BAI_DU }));
    const b = await docBai(await api("/api/articles", { method: "POST", json: { ...BAI_DU, slug: "bai-b" } }));
    await api(`/api/articles/${a.id}/schedule`, { method: "POST", json: { scheduledAt: sau(10) } });
    await api(`/api/articles/${b.id}/schedule`, { method: "POST", json: { scheduledAt: sau(60) } });
    expect((await trangPublic("/bai-viet/que-can-la-gi")).status).toBe(404);

    const kq = await publishBaiDenHan(env, new Date(Date.now() + 11 * 60_000));
    expect(kq).toEqual({ daPublish: [a.id], loi: [] });
    expect((await trangPublic("/bai-viet/que-can-la-gi")).status).toBe(200);
    const ds = await danhSach();
    expect(ds.find((x) => x.id === a.id)?.status).toBe("published");
    expect(ds.find((x) => x.id === b.id)?.status).toBe("scheduled");
  });

  it("cron gặp lỗi → bài giữ scheduled và ghi lastError", async () => {
    const a = await docBai(await api("/api/articles", { method: "POST", json: BAI_DU }));
    await api(`/api/articles/${a.id}/schedule`, { method: "POST", json: { scheduledAt: sau(10) } });
    // Giả lập slug bị chiếm sau khi đã hẹn giờ.
    await env.R2.put("slugs/que-can-la-gi.json", JSON.stringify({ id: "art_KHAC", kind: "current" }));

    const kq = await publishBaiDenHan(env, new Date(Date.now() + 11 * 60_000));
    expect(kq.loi).toEqual([a.id]);
    const sauLoi = (await danhSach()).find((x) => x.id === a.id)!;
    expect(sauLoi.status).toBe("scheduled");
    expect(sauLoi.lastError).toContain("que-can-la-gi");
  });

  it("huỷ hẹn giờ → về nháp", async () => {
    const a = await docBai(await api("/api/articles", { method: "POST", json: BAI_DU }));
    await api(`/api/articles/${a.id}/schedule`, { method: "POST", json: { scheduledAt: sau(10) } });
    const res = await api(`/api/articles/${a.id}/unschedule`, { method: "POST" });
    expect(await docBai(res)).toMatchObject({ status: "draft", scheduledAt: null });
  });
});

describe("xem trước", () => {
  it("render nội dung chưa lưu, luôn noindex", async () => {
    const res = await api("/api/preview", { method: "POST", json: { article: { ...BAI_DU, title: "Chưa lưu" } } });
    const { html } = (await res.json()) as { html: string };
    expect(html).toContain("<h1>Chưa lưu</h1>");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  });
});

describe("render lại khi đổi giao diện", () => {
  beforeAll(caiDatAccess);
  beforeEach(donR2);

  it("render lại bài sạch, bỏ qua bài có thay đổi chưa publish (không lộ bản nháp)", async () => {
    const sach = await taoVaPublish();
    const ban = await taoVaPublish({ slug: "que-khon-la-gi", title: "Quẻ Khôn là gì? Ý nghĩa quẻ Thuần Khôn trong Kinh Dịch" });
    await luu(ban.id, ban.revision, { ...BAI_DU, slug: "que-khon-la-gi", title: "Bản nháp chưa publish của quẻ Khôn ok" });
    // Giả lập HTML render bằng giao diện cũ.
    await env.R2.put(khoaHtml("que-can-la-gi"), "giao-dien-cu");
    await env.R2.put(khoaHtml("que-khon-la-gi"), "giao-dien-cu");

    const res = await api("/api/render-lai", { method: "POST" });
    expect(await res.json()).toMatchObject({ daRender: 1, boQua: [ban.id] });
    const htmlSach = await (await trangPublic("/bai-viet/que-can-la-gi")).text();
    expect(htmlSach).toContain('class="app-shell theme-stitch"');
    expect(htmlSach).toContain(sach.title);
    expect(htmlSach).not.toContain("Thử áp dụng");
    expect(await (await trangPublic("/bai-viet/que-khon-la-gi")).text()).toBe("giao-dien-cu");
  });

  it("cron chỉ render lại khi phiên bản giao diện đổi", async () => {
    await taoVaPublish();
    await env.R2.put(KHOA_PHIEN_BAN_GIAO_DIEN, "phien-ban-cu");
    expect(await renderLaiTatCa(env, ACTOR_CRON, false)).toMatchObject({ daRender: 1 });
    expect(await renderLaiTatCa(env, ACTOR_CRON, false)).toBeNull();
  });
});

describe("publish giữ ngày đăng gốc", () => {
  beforeAll(caiDatAccess);
  beforeEach(donR2);

  const tao = async () => docBai(await api("/api/articles", { method: "POST", json: BAI_DU }));

  it("lần publish đầu nhận publishedAt trong quá khứ, trang không hiện 'cập nhật'", async () => {
    const bai = await tao();
    const res = await api(`/api/articles/${bai.id}/publish`, { method: "POST", json: { publishedAt: "2026-10-03T03:00:00.000Z" } });
    const pub = await docBai(res);
    expect(pub.publishedAt).toBe("2026-10-03T03:00:00.000Z");
    expect((await danhSach()).find((b) => b.id === bai.id)?.dirty).toBe(false);
    const html = await (await trangPublic("/bai-viet/que-can-la-gi")).text();
    expect(html).toContain("Đăng <time datetime=\"2026-10-03T03:00:00.000Z\">03/10/2026</time>");
    expect(html).not.toContain("cập nhật");
  });

  it("từ chối ngày tương lai, ngày sai dạng, và đổi ngày của bài đã từng publish", async () => {
    const bai = await tao();
    const goi = (publishedAt: unknown) => api(`/api/articles/${bai.id}/publish`, { method: "POST", json: { publishedAt } });
    expect((await goi("2999-01-01T00:00:00Z")).status).toBe(400);
    expect((await goi("không phải ngày")).status).toBe(400);
    expect((await api(`/api/articles/${bai.id}/publish`, { method: "POST" })).status).toBe(200);
    expect((await goi("2026-10-03T03:00:00Z")).status).toBe(400);
  });
});

describe("trang mục lục", () => {
  beforeAll(caiDatAccess);
  beforeEach(donR2);

  it("chip lọc cho từng loại đang có bài, không còn khối lộ trình", async () => {
    await taoVaPublish({ slug: "luc-than-la-gi", type: "guide" });
    await taoVaPublish({ slug: "bai-khac", type: "seo", title: "Một bài kiến thức khác về Kinh Dịch cho người đọc" });
    const html = await (await trangPublic("/bai-viet")).text();
    expect(html).not.toContain("lo-trinh");
    expect(html).toContain('data-loai="guide" aria-pressed="false">Hướng dẫn</button>');
    expect(html).toContain('data-loai="seo" aria-pressed="false">Kiến thức</button>');
    expect(html).not.toContain('data-loai="research"');
    expect(html).toContain('<div class="cong-cu" hidden>');
  });
});
