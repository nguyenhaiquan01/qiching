import { Marked, Renderer, type Tokens } from "marked";
import { escapeHtml } from "./html";
import { slugify } from "./slug";

/**
 * Markdown → HTML an toàn cho bài viết. MỘT hàm dùng chung cho preview và publish nên bản xem
 * trước giống bản public 100%. Xem `15-admin-bai-viet-seo-design-tech-spec.md` mục 6.
 *
 * An toàn theo kiểu allowlist chứ không "lọc cái xấu":
 * - KHÔNG cho raw HTML đi qua (mọi thẻ HTML viết trong Markdown thành chữ thường) → không cần
 *   thư viện sanitize DOM, vốn không chạy được trong Worker.
 * - Link chỉ nhận http(s), mailto, đường dẫn tương đối trong site; ảnh chỉ nhận https hoặc ảnh
 *   đã upload. Còn lại (`javascript:`, `data:`, `//host`...) bị hạ thành chữ.
 */

export interface TuyChonRender {
  /** Origin của site public, ví dụ `https://qiching.org` — link tuyệt đối về chính origin này coi là nội bộ. */
  publicOrigin: string;
}

/** Ảnh upload được phục vụ ở đây (mục 5.5 file 15). */
export const TIEN_TO_MEDIA = "/bai-viet/media/";

type LoaiLienKet = "noi-bo" | "ngoai" | "mailto";

export function phanLoaiLienKet(href: string, publicOrigin: string): LoaiLienKet | null {
  const h = href.trim();
  if (h.startsWith("#")) return "noi-bo";
  // `//host` và `/\host` đều bị trình duyệt hiểu là URL sang host khác.
  if (h.startsWith("/")) return h[1] === "/" || h[1] === "\\" ? null : "noi-bo";
  if (/^mailto:/i.test(h)) return "mailto";
  if (/^https?:\/\//i.test(h)) {
    const goc = publicOrigin.toLowerCase();
    const thuong = h.toLowerCase();
    return thuong === goc || thuong.startsWith(`${goc}/`) ? "noi-bo" : "ngoai";
  }
  return null;
}

export function laAnhHopLe(src: string): boolean {
  const s = src.trim();
  return /^https:\/\//i.test(s) || s.startsWith(TIEN_TO_MEDIA);
}

function theAnh(token: Tokens.Image): string {
  return `<img src="${escapeHtml(token.href)}" alt="${escapeHtml(token.text)}" loading="lazy" decoding="async">`;
}

export function renderMarkdown(markdown: string, { publicOrigin }: TuyChonRender): string {
  // Id của heading phải unique trong MỘT bài, nên bộ đếm sống theo từng lần render.
  const daDungId = new Map<string, number>();
  const marked = new Marked({ gfm: true, breaks: false });

  marked.use({
    renderer: {
      html({ text, block }: Tokens.HTML | Tokens.Tag) {
        return block ? `<p>${escapeHtml(text)}</p>\n` : escapeHtml(text);
      },

      heading({ tokens, depth, text }: Tokens.Heading) {
        // H1 dành cho tiêu đề bài (template tự render) — `#` trong thân bài hạ xuống H2.
        const cap = Math.max(depth, 2);
        let id = slugify(text);
        if (id) {
          const lan = (daDungId.get(id) ?? 0) + 1;
          daDungId.set(id, lan);
          if (lan > 1) id = `${id}-${lan}`;
        }
        const thuocTinhId = id ? ` id="${id}"` : "";
        return `<h${cap}${thuocTinhId}>${this.parser.parseInline(tokens)}</h${cap}>\n`;
      },

      link({ href, title, tokens }: Tokens.Link) {
        const noiDung = this.parser.parseInline(tokens);
        const loai = phanLoaiLienKet(href, publicOrigin);
        if (!loai) return noiDung;
        const tieuDe = title ? ` title="${escapeHtml(title)}"` : "";
        const tabMoi = loai === "ngoai" ? ` target="_blank" rel="noopener noreferrer"` : "";
        return `<a href="${escapeHtml(href.trim())}"${tieuDe}${tabMoi}>${noiDung}</a>`;
      },

      image(token: Tokens.Image) {
        return laAnhHopLe(token.href) ? theAnh(token) : escapeHtml(token.text);
      },

      paragraph({ tokens }: Tokens.Paragraph) {
        // Ảnh đứng riêng một đoạn → <figure> (đặt <figure> trong <p> là HTML sai).
        const [dau] = tokens;
        if (tokens.length === 1 && dau.type === "image" && laAnhHopLe(dau.href)) {
          const anh = dau as Tokens.Image;
          const chuThich = anh.title ? `<figcaption>${escapeHtml(anh.title)}</figcaption>` : "";
          return `<figure>${theAnh(anh)}${chuThich}</figure>\n`;
        }
        return `<p>${this.parser.parseInline(tokens)}</p>\n`;
      },

      table(token: Tokens.Table) {
        // Bảng rộng cuộn ngang trong khung riêng thay vì làm tràn cả trang trên mobile.
        return `<div class="bang-cuon">${Renderer.prototype.table.call(this, token)}</div>\n`;
      },
    },
  });

  return marked.parse(markdown, { async: false });
}
