import { escapeHtml } from "../../shared/html";
import { dinhDangNgay } from "../../shared/thoiGian";
import { LOAI_BAI, NHAN_LOAI_BAI, type Article } from "../../shared/types";
import { duongDanBai, type CauHinhRender } from "./baiViet";
import { TEN_SITE, khungTrang } from "./layout";

const MO_TA_MUC_LUC =
  "Bài viết về Kinh Dịch của QIChing: ý nghĩa các quẻ, cách gieo và luận quẻ, Lục Hào, Ngũ Hành, Bát Quái và triết học phương Đông.";

// Lọc + tìm kiếm chạy hoàn toàn phía trình duyệt (trang tĩnh trong R2, không có query server).
// Thanh công cụ để `hidden` trong HTML: không có JS thì người đọc vẫn thấy đủ danh sách, không
// thấy nút bấm không chạy. Tìm kiếm bỏ dấu tiếng Việt: "nap giap" khớp "Nạp Giáp".
const SCRIPT_LOC = `(function(){
var cc=document.querySelector(".cong-cu");if(!cc)return;cc.hidden=false;
var ds=[].slice.call(document.querySelectorAll(".danh-sach-bai li")),loai="",o=cc.querySelector(".o-tim"),kt=document.querySelector(".khong-thay");
function bo(t){return t.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").toLowerCase()}
ds.forEach(function(li){li._t=bo(li.textContent)});
function ap(){var q=bo(o.value.trim()),n=0;ds.forEach(function(li){var hien=(!loai||li.dataset.loai===loai)&&(!q||li._t.indexOf(q)>=0);li.hidden=!hien;if(hien)n++});kt.hidden=n>0}
cc.addEventListener("click",function(e){var b=e.target.closest(".chip-loc");if(!b)return;loai=b.dataset.loai;cc.querySelectorAll(".chip-loc").forEach(function(x){x.setAttribute("aria-pressed",x===b?"true":"false")});ap()});
o.addEventListener("input",ap);
})();`;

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
          (b) => `<li data-loai="${b.type}">
<p class="ghi-chu">${e(NHAN_LOAI_BAI[b.type])} · <time datetime="${e(b.publishedAt ?? "")}">${b.publishedAt ? dinhDangNgay(b.publishedAt) : ""}</time></p>
<h2><a href="${duongDanBai(b.slug)}">${e(b.title)}</a></h2>
<p class="mo-ta">${e(b.description)}</p>
</li>`,
        )
        .join("\n")}</ul>`
    : "<p>Chưa có bài viết nào.</p>";

  // Chỉ hiện chip cho loại đang có bài — chip bấm vào ra danh sách rỗng chỉ gây bối rối.
  const loaiCoBai = LOAI_BAI.filter((l) => sapXep.some((b) => b.type === l));
  const congCu =
    sapXep.length > 1
      ? `<div class="cong-cu" hidden>
${
  loaiCoBai.length > 1
    ? `<div class="hang-chip" role="group" aria-label="Lọc theo loại bài">
<button type="button" class="chip-loc" data-loai="" aria-pressed="true">Tất cả</button>${loaiCoBai.map((l) => `<button type="button" class="chip-loc" data-loai="${l}" aria-pressed="false">${e(NHAN_LOAI_BAI[l])}</button>`).join("")}
</div>`
    : ""
}
<input type="search" class="o-tim" placeholder="Tìm bài viết…" aria-label="Tìm bài viết">
</div>`
      : "";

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
<p class="gioi-thieu">${e(MO_TA_MUC_LUC)}</p>
${congCu}
${danhSach}
<p class="khong-thay" hidden>Không có bài nào khớp.</p>
</div>
${congCu ? `<script>${SCRIPT_LOC}</script>` : ""}`,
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
