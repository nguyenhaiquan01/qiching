import { escapeHtml } from "../../shared/html";
import { renderMarkdown } from "../../shared/markdown";
import { dinhDangNgay } from "../../shared/thoiGian";
import { NHAN_LOAI_BAI, TAC_GIA_MAC_DINH, type Article } from "../../shared/types";
import { TEN_SITE, khungTrang } from "./layout";

export interface CauHinhRender {
  /** Origin đang phục vụ — để phân biệt link nội bộ trong Markdown. */
  publicOrigin: string;
  /** Origin cho canonical/OG/JSON-LD — luôn production. */
  canonicalOrigin: string;
  noindex: boolean;
}

export const duongDanBai = (slug: string) => `/bai-viet/${slug}`;

/** Ảnh upload lưu dạng đường dẫn tương đối; OG/JSON-LD cần URL tuyệt đối. */
function anhTuyetDoi(url: string, origin: string): string {
  return url.startsWith("/") ? `${origin}${url}` : url;
}

/**
 * Trang HTML hoàn chỉnh của một bài — render lúc publish (và lúc preview), không render mỗi
 * request. `bai.slug` là slug sẽ public.
 */
export function renderTrangBai(bai: Article, cauHinh: CauHinhRender): string {
  const e = escapeHtml;
  const { canonicalOrigin } = cauHinh;
  const canonical = `${canonicalOrigin}${duongDanBai(bai.slug)}`;
  const anhOg = bai.coverImage ? anhTuyetDoi(bai.coverImage, canonicalOrigin) : `${canonicalOrigin}/og-image.png`;
  // Preview bài chưa publish: chưa có ngày đăng, lấy thời điểm đang xem cho JSON-LD/hiển thị.
  const ngayDang = bai.publishedAt ?? bai.updatedAt;
  const ngaySua = bai.updatedAt;
  const nhanLoai = NHAN_LOAI_BAI[bai.type];

  const tacGia =
    bai.authorName === TAC_GIA_MAC_DINH
      ? { "@type": "Organization", name: TEN_SITE, url: canonicalOrigin }
      : { "@type": "Person", name: bai.authorName };

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: bai.title,
      description: bai.description,
      image: [anhOg],
      datePublished: ngayDang,
      dateModified: ngaySua,
      author: tacGia,
      publisher: { "@type": "Organization", name: TEN_SITE, url: canonicalOrigin },
      mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
      inLanguage: "vi",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: TEN_SITE, item: `${canonicalOrigin}/` },
        { "@type": "ListItem", position: 2, name: "Bài viết", item: `${canonicalOrigin}/bai-viet` },
        { "@type": "ListItem", position: 3, name: bai.title, item: canonical },
      ],
    },
  ];

  const daSua = dinhDangNgay(ngaySua) !== dinhDangNgay(ngayDang);
  const ghiChu = [
    `<a href="/bai-viet">Bài viết</a>`,
    e(nhanLoai),
    `Đăng <time datetime="${e(ngayDang)}">${dinhDangNgay(ngayDang)}</time>`,
    daSua ? `cập nhật <time datetime="${e(ngaySua)}">${dinhDangNgay(ngaySua)}</time>` : "",
    e(bai.authorName),
  ]
    .filter(Boolean)
    .join(" · ");

  const anhBia = bai.coverImage
    ? `<figure class="anh-bia"><img src="${e(bai.coverImage)}" alt="${e(bai.coverImageAlt ?? "")}" fetchpriority="high"></figure>`
    : "";

  // Như các trang hướng dẫn của site: mỗi mục `##` là một thẻ `.the` riêng, tiêu đề mục làm
  // tiêu đề thẻ. Cắt an toàn theo `<h2`: HTML thô trong Markdown đã bị escape thành `&lt;h2`,
  // nên chuỗi này chỉ có thể do renderer sinh ra.
  const [moDau, ...cacMuc] = renderMarkdown(bai.markdown, { publicOrigin: cauHinh.publicOrigin }).split(/(?=<h2[\s>])/);

  const than = `<article>
<header class="the">
<h1>${e(bai.title)}</h1>
<p class="ghi-chu">${ghiChu}</p>
${bai.description ? `<p>${e(bai.description)}</p>` : ""}
${anhBia}
<div class="noi-dung">
${moDau}
</div>
</header>
${cacMuc.map((muc) => `<section class="the noi-dung">\n${muc}</section>`).join("\n")}
<aside class="the">
<p class="tieu-de-the">Thử áp dụng</p>
<p>Gieo một quẻ cho việc bạn đang băn khoăn, hoặc tra cứu ý nghĩa 64 quẻ.</p>
<a class="nut" href="/">Gieo quẻ ngay</a><a class="nut phu" href="/64-que">Xem 64 quẻ</a>
</aside>
</article>`;

  return khungTrang({
    title: `${bai.title} | ${TEN_SITE}`,
    description: bai.description,
    canonical,
    ogType: "article",
    ogImage: anhOg,
    jsonLd,
    noindex: cauHinh.noindex,
    menuDangXem: "/bai-viet",
    headBoSung: [
      `<meta property="article:published_time" content="${e(ngayDang)}">`,
      `<meta property="article:modified_time" content="${e(ngaySua)}">`,
    ].join("\n"),
    than,
  });
}
