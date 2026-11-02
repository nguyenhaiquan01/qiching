import { TEN_SITE, khungTrang } from "./layout";

export function renderTrang404(canonicalOrigin: string): string {
  return khungTrang({
    title: `Không tìm thấy bài viết | ${TEN_SITE}`,
    description: "Bài viết này không tồn tại hoặc đã được gỡ.",
    canonical: null,
    ogType: "website",
    ogImage: `${canonicalOrigin}/og-image.png`,
    jsonLd: [],
    // 404 không bao giờ được index, kể cả ở production.
    noindex: true,
    menuDangXem: "/bai-viet",
    than: `<div class="the">
<h1>Không tìm thấy bài viết</h1>
<p>Bài viết này không tồn tại hoặc đã được gỡ.</p>
<a class="nut" href="/bai-viet">Xem tất cả bài viết</a><a class="nut phu" href="/">Gieo quẻ</a>
</div>`,
  });
}
