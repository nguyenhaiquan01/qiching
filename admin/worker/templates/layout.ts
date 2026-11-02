import { escapeHtml } from "../../shared/html";
import { CSS, PRELOAD_FONT } from "./theme";

/** Menu y hệt `TRANG` ở `src/App.tsx` của site chính (test `cauHinh.test.ts` đối chiếu). Link
 * tương đối vì trang bài viết nằm cùng origin; là `<a href>` thật để bot bò được sang các trang
 * công cụ. */
export const MENU = [
  { nhan: "Xem quẻ", duongDan: "/" },
  { nhan: "Tìm ngày tốt", duongDan: "/tim-ngay-tot" },
  { nhan: "64 Quẻ Kinh Dịch", duongDan: "/64-que" },
  { nhan: "Học ghi nhớ", duongDan: "/hoc-ghi-nho" },
  { nhan: "Quẻ đã lưu", duongDan: "/que-da-luu" },
  { nhan: "Hướng dẫn", duongDan: "/huong-dan" },
  { nhan: "Bài viết", duongDan: "/bai-viet" },
  { nhan: "Giới thiệu", duongDan: "/gioi-thieu" },
] as const;

export const TEN_SITE = "QIChing";

/** Đổi chuỗi này mỗi khi sửa template/CSS trang public: cron thấy khác bản đã ghi trong R2 sẽ tự
 * render lại mọi bài published (`renderLaiTatCa`), không phải bấm Publish lại từng bài. */
export const PHIEN_BAN_GIAO_DIEN = "2026-11-03-stitch";

export interface ThongTinTrang {
  /** Nội dung `<title>` đầy đủ. */
  title: string;
  description: string;
  /** URL tuyệt đối; null = không khai canonical (trang 404). */
  canonical: string | null;
  ogType: "article" | "website";
  ogImage: string;
  /** Các object JSON-LD — mỗi cái một thẻ script. */
  jsonLd: object[];
  noindex: boolean;
  /** Mục menu đang xem (đường dẫn), để tô sáng. */
  menuDangXem?: string;
  /** Thẻ `<meta>` bổ sung trong head — đã escape sẵn. */
  headBoSung?: string;
  /** Nội dung `<main>` (các thẻ `.the`) — đã escape sẵn. */
  than: string;
}

/** Nhúng JSON vào `<script>`: chặn `</script>` và `<!--` bằng cách escape `<`. */
export function jsonTrongScript(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function khungTrang(t: ThongTinTrang): string {
  const e = escapeHtml;
  const menu = MENU.map(
    (m) =>
      `<a href="${m.duongDan}"${m.duongDan === t.menuDangXem ? ' class="active" aria-current="page"' : ""}>${e(m.nhan)}</a>`,
  ).join("");
  const jsonLd = t.jsonLd
    .map((d) => `<script type="application/ld+json">${jsonTrongScript(d)}</script>`)
    .join("\n");

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t.title)}</title>
<meta name="description" content="${e(t.description)}">
${t.canonical ? `<link rel="canonical" href="${e(t.canonical)}">` : ""}
${t.noindex ? '<meta name="robots" content="noindex, nofollow">' : ""}
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
${PRELOAD_FONT}
<meta property="og:type" content="${t.ogType}">
<meta property="og:site_name" content="${TEN_SITE}">
<meta property="og:locale" content="vi_VN">
<meta property="og:title" content="${e(t.title)}">
<meta property="og:description" content="${e(t.description)}">
${t.canonical ? `<meta property="og:url" content="${e(t.canonical)}">` : ""}
<meta property="og:image" content="${e(t.ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(t.title)}">
<meta name="twitter:description" content="${e(t.description)}">
<meta name="twitter:image" content="${e(t.ogImage)}">
${t.headBoSung ?? ""}
${jsonLd}
<style>${CSS}</style>
</head>
<body>
<div class="app-shell theme-stitch">
<header class="app-header"><a class="ten-site" href="/">${TEN_SITE}</a><span class="app-slogan">Hiểu Dịch · Hiểu Thời · Hiểu Mình</span></header>
<nav class="app-nav" aria-label="Điều hướng chính">${menu}</nav>
<main>
${t.than}
</main>
</div>
</body>
</html>
`;
}
