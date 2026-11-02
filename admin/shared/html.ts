/** Escape cho cả nội dung text lẫn giá trị thuộc tính (đã có `"` và `'`). */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Bỏ thẻ để lấy phần chữ — chỉ dùng để kiểm tra "có nội dung hay không", không dùng để hiển thị. */
export function htmlSangText(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}
