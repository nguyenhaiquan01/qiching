import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../../shared/markdown";

const render = (md: string) => renderMarkdown(md, { publicOrigin: "https://qiching.org" });

describe("renderMarkdown — chặn XSS", () => {
  it.each([
    ["thẻ script", "<script>alert(1)</script>"],
    ["script inline", "chữ <script>alert(1)</script> chữ"],
    ["img onerror", '<img src=x onerror="alert(1)">'],
    ["iframe", '<iframe src="https://evil.example"></iframe>'],
    ["thẻ inline có onclick", 'xem <a href="#" onclick="alert(1)">đây</a>'],
  ])("%s thành chữ, không thành thẻ", (_ten, md) => {
    const html = render(md);
    expect(html).not.toMatch(/<(script|img|iframe|a)[\s>]/i);
    expect(html).toContain("&lt;");
  });

  it.each([
    "[x](javascript:alert(1))",
    "[x](JaVaScRiPt:alert(1))",
    "[x](data:text/html;base64,PHNjcmlwdD4=)",
    "[x](vbscript:msgbox)",
    "[x](//evil.example/a)",
    "[x](/\\evil.example/a)",
  ])("link nguy hiểm %s chỉ còn chữ", (md) => {
    const html = render(md);
    expect(html).not.toContain("<a");
    expect(html).toContain("x");
  });

  it.each([
    "![x](javascript:alert(1))",
    "![x](data:image/png;base64,AAAA)",
    "![x](http://khong-https.example/a.png)",
    "![x](/duong-dan-khac/a.png)",
  ])("ảnh không hợp lệ %s chỉ còn alt", (md) => {
    expect(render(md)).not.toContain("<img");
  });

  it("escape dấu nháy trong thuộc tính", () => {
    const html = render('[x](https://a.example/"onmouseover="alert(1) "t\\"itle")');
    expect(html).not.toMatch(/"\s*onmouseover=/);
  });
});

describe("renderMarkdown — heading", () => {
  it("hạ # xuống h2 vì h1 dành cho tiêu đề bài", () => {
    const html = render("# Mở đầu\n\n## Phần 1\n\n#### Chi tiết");
    expect(html).not.toContain("<h1");
    expect(html).toContain('<h2 id="mo-dau">Mở đầu</h2>');
    expect(html).toContain('<h2 id="phan-1">Phần 1</h2>');
    expect(html).toContain('<h4 id="chi-tiet">Chi tiết</h4>');
  });

  it("id trùng được đánh số", () => {
    const html = render("## Ý nghĩa\n\n## Ý nghĩa");
    expect(html).toContain('id="y-nghia"');
    expect(html).toContain('id="y-nghia-2"');
  });

  it("bộ đếm id không rò giữa hai lần render", () => {
    render("## Ý nghĩa");
    expect(render("## Ý nghĩa")).toContain('id="y-nghia"');
  });
});

describe("renderMarkdown — link", () => {
  it("link nội bộ tương đối giữ cùng tab", () => {
    const html = render("[Quẻ Càn](/64-que/1-thuan-can)");
    expect(html).toContain('<a href="/64-que/1-thuan-can">Quẻ Càn</a>');
  });

  it("link tuyệt đối về chính site cũng là nội bộ", () => {
    expect(render("[a](https://qiching.org/64-que)")).not.toContain("target=");
    expect(render("[a](https://QICHING.org)")).not.toContain("target=");
  });

  it("domain giống tiền tố nhưng khác site là link ngoài", () => {
    expect(render("[a](https://qiching.org.evil.example/x)")).toContain('target="_blank"');
  });

  it("link ngoài mở tab mới với rel an toàn", () => {
    expect(render("[Wiki](https://vi.wikipedia.org/wiki/Kinh_Dịch)")).toContain(
      'target="_blank" rel="noopener noreferrer"',
    );
  });

  it("anchor và mailto", () => {
    expect(render("[lên](#mo-dau)")).toContain('<a href="#mo-dau">');
    const mail = render("[thư](mailto:a@b.vn)");
    expect(mail).toContain('href="mailto:a@b.vn"');
    expect(mail).not.toContain("target=");
  });
});

describe("renderMarkdown — khối khác", () => {
  it("ảnh đứng riêng thành figure, có chú thích từ title", () => {
    const html = render('![Hà Đồ](https://cdn.example/ha-do.png "Hình Hà Đồ")');
    expect(html).toContain("<figure><img");
    expect(html).toContain('alt="Hà Đồ"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("<figcaption>Hình Hà Đồ</figcaption>");
    expect(html).not.toContain("<p><figure>");
  });

  it("ảnh đã upload được chấp nhận", () => {
    expect(render("![a](/bai-viet/media/art_1/abc-a.webp)")).toContain('src="/bai-viet/media/art_1/abc-a.webp"');
  });

  it("ảnh nằm giữa đoạn văn vẫn là img trong p", () => {
    const html = render("chữ ![a](https://cdn.example/a.png) chữ");
    expect(html).toMatch(/^<p>chữ <img/);
  });

  it("danh sách có số, bảng bọc khung cuộn", () => {
    expect(render("1. một\n2. hai")).toContain("<ol>");
    const bang = render("| Quẻ | Số |\n|---|---|\n| Càn | 1 |");
    expect(bang).toMatch(/^<div class="bang-cuon"><table>/);
    expect(bang).toContain("<td>Càn</td>");
  });

  it("code block được escape", () => {
    expect(render("```\n<script>x</script>\n```")).toContain("&lt;script&gt;");
  });
});
