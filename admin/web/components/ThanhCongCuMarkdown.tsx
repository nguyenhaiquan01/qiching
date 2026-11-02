import { useRef, type RefObject } from "react";

/**
 * Toolbar chèn cú pháp Markdown vào textarea. Chèn qua `setRangeText` rồi phát sự kiện `input`
 * để React nhận giá trị mới như khi gõ phím (giữ được undo của trình duyệt ở đa số trình duyệt).
 */
export function ThanhCongCuMarkdown({
  textareaRef,
  onUploadAnh,
  dangUpload,
}: {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onUploadAnh: (file: File) => Promise<string | null>;
  dangUpload: boolean;
}) {
  const chonFile = useRef<HTMLInputElement>(null);

  function chen(truoc: string, sau = "", macDinh = "") {
    const ta = textareaRef.current;
    if (!ta) return;
    const { selectionStart: dau, selectionEnd: cuoi, value } = ta;
    const chon = value.slice(dau, cuoi) || macDinh;
    ta.focus();
    ta.setRangeText(`${truoc}${chon}${sau}`, dau, cuoi, "end");
    // Bôi đen lại phần chữ vừa bọc để gõ đè được ngay.
    ta.setSelectionRange(dau + truoc.length, dau + truoc.length + chon.length);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }

  /** Thêm tiền tố ở đầu dòng (heading, trích dẫn, danh sách). */
  function dauDong(tienTo: string, macDinh: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const dauDongHienTai = ta.value.lastIndexOf("\n", ta.selectionStart - 1) + 1;
    ta.setSelectionRange(dauDongHienTai, Math.max(ta.selectionEnd, dauDongHienTai));
    chen(tienTo, "", macDinh);
  }

  async function khiChonAnh(file: File | undefined) {
    if (!file) return;
    const url = await onUploadAnh(file);
    const tenGoc = file.name.replace(/\.[^.]*$/, "");
    if (url) chen("\n\n![", `](${url})\n\n`, tenGoc || "Mô tả ảnh");
  }

  return (
    <div className="thanh-cong-cu" role="toolbar" aria-label="Định dạng Markdown">
      <button type="button" onClick={() => dauDong("## ", "Tiêu đề mục")} title="Tiêu đề mục (H2)">
        H2
      </button>
      <button type="button" onClick={() => dauDong("### ", "Tiêu đề nhỏ")} title="Tiêu đề nhỏ (H3)">
        H3
      </button>
      <button type="button" onClick={() => chen("**", "**", "chữ đậm")} title="Đậm">
        <b>B</b>
      </button>
      <button type="button" onClick={() => chen("*", "*", "chữ nghiêng")} title="Nghiêng">
        <i>I</i>
      </button>
      <button type="button" onClick={() => chen("[", "](/64-que)", "chữ liên kết")} title="Liên kết">
        Liên kết
      </button>
      <button type="button" onClick={() => dauDong("> ", "Trích dẫn")} title="Trích dẫn">
        Trích dẫn
      </button>
      <button type="button" onClick={() => dauDong("- ", "Ý")} title="Danh sách">
        • Danh sách
      </button>
      <button type="button" onClick={() => chonFile.current?.click()} disabled={dangUpload} title="Chèn ảnh">
        {dangUpload ? "Đang tải ảnh…" : "Ảnh"}
      </button>
      <input
        ref={chonFile}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        hidden
        onChange={(e) => {
          void khiChonAnh(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
