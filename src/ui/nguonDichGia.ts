/** 3 bản diễn giải 64 quẻ và lựa chọn bản đã lưu — dùng chung giữa trang chi tiết quẻ và phần
 * rê chuột ở trang danh sách 64 quẻ, để chọn bản ở trang này thì trang kia cũng theo. */
export type NguonDichGia = "nguyen-hien-le" | "ngo-tat-to" | "phan-boi-chau";

export const NHAN_NGUON: Record<NguonDichGia, string> = {
  "nguyen-hien-le": "Nguyễn Hiến Lê",
  "ngo-tat-to": "Ngô Tất Tố",
  "phan-boi-chau": "Phan Bội Châu",
};

const KHOA_NGUON_DA_LUU = "qiching-nguon-dich-gia";

/** Đọc lựa chọn dịch giả đã lưu (nếu có), không có thì trả về Nguyễn Hiến Lê. */
export function docNguonDaLuu(): NguonDichGia {
  try {
    const v = localStorage.getItem(KHOA_NGUON_DA_LUU);
    if (v === "ngo-tat-to" || v === "phan-boi-chau") return v;
  } catch {
    // localStorage có thể bị chặn (chế độ riêng tư) — bỏ qua, dùng mặc định.
  }
  return "nguyen-hien-le";
}

export function luuNguon(n: NguonDichGia): void {
  try {
    localStorage.setItem(KHOA_NGUON_DA_LUU, n);
  } catch {
    // không lưu được (chế độ riêng tư) — vẫn đổi hiển thị, chỉ không nhớ cho lần sau.
  }
}
