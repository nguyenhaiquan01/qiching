import { escapeHtml } from "../../shared/html";
import { dinhDangNgay } from "../../shared/thoiGian";
import { NHAN_LOAI_BAI, type Article } from "../../shared/types";
import { duongDanBai, type CauHinhRender } from "./baiViet";
import { TEN_SITE, khungTrang } from "./layout";

const MO_TA_MUC_LUC =
  "Bài viết về Kinh Dịch của QIChing: ý nghĩa các quẻ, cách gieo và luận quẻ, Lục Hào, Ngũ Hành, Bát Quái và triết học phương Đông.";

/** Trang `/bai-viet` — bài mới nhất trước. `baiDaPublish` phải là bài đã published. */
export function renderTrangMucLuc(baiDaPublish: Article[], cauHinh: CauHinhRender): string {
  const e = escapeHtml;
  const canonical = `${cauHinh.canonicalOrigin}/bai-viet`;
  const sapXep = baiDaPublish
    .slice()
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

  const danhSach = sapXep.length
    ? `<ul class="danh-sach-bai">${sapXep
        .map(
          (b) => `<li>
<p class="ghi-chu">${e(NHAN_LOAI_BAI[b.type])} · <time datetime="${e(b.publishedAt ?? "")}">${b.publishedAt ? dinhDangNgay(b.publishedAt) : ""}</time></p>
<h2><a href="${duongDanBai(b.slug)}">${e(b.title)}</a></h2>
<p>${e(b.description)}</p>
</li>`,
        )
        .join("\n")}</ul>`
    : "<p>Chưa có bài viết nào.</p>";

  return khungTrang({
    title: `Bài viết về Kinh Dịch | ${TEN_SITE}`,
    description: MO_TA_MUC_LUC,
    canonical,
    ogType: "website",
    ogImage: `${cauHinh.canonicalOrigin}/og-image.png`,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Bài viết về Kinh Dịch",
        description: MO_TA_MUC_LUC,
        url: canonical,
        inLanguage: "vi",
        hasPart: sapXep.map((b) => ({
          "@type": "Article",
          headline: b.title,
          url: `${cauHinh.canonicalOrigin}${duongDanBai(b.slug)}`,
        })),
      },
    ],
    noindex: cauHinh.noindex,
    menuDangXem: "/bai-viet",
    than: `<div class="the">
<h1>Bài viết</h1>
<p>${e(MO_TA_MUC_LUC)}</p>
${danhSach}
</div>`,
  });
}

export function renderSitemap(baiDaPublish: Article[], canonicalOrigin: string): string {
  const moiNhat = baiDaPublish.map((b) => b.lastRenderedAt ?? b.updatedAt).sort().at(-1);
  const url = (loc: string, lastmod?: string) =>
    `  <url>\n    <loc>${escapeHtml(loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod.slice(0, 10)}</lastmod>` : ""}\n  </url>`;
  const dong = [
    url(`${canonicalOrigin}/bai-viet`, moiNhat),
    ...baiDaPublish
      .slice()
      .sort((a, b) => a.slug.localeCompare(b.slug))
      .map((b) => url(`${canonicalOrigin}${duongDanBai(b.slug)}`, b.lastRenderedAt ?? b.updatedAt)),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${dong.join("\n")}\n</urlset>\n`;
}
