/**
 * Thời gian lưu UTC ISO, hiển thị theo giờ Việt Nam (mục 24 file 12). Việt Nam là UTC+7 cố định,
 * không có giờ mùa hè, nên cộng tay 7 giờ — chạy giống hệt nhau ở Worker lẫn trình duyệt, không
 * phụ thuộc dữ liệu múi giờ ICU của từng runtime.
 */
const LECH_VN_MS = 7 * 60 * 60 * 1000;

const hai = (n: number) => String(n).padStart(2, "0");

function theoGioVn(iso: string): Date {
  return new Date(new Date(iso).getTime() + LECH_VN_MS);
}

/** `05/09/2026` */
export function dinhDangNgay(iso: string): string {
  const d = theoGioVn(iso);
  return `${hai(d.getUTCDate())}/${hai(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** `05/09/2026 10:30` */
export function dinhDangNgayGio(iso: string): string {
  const d = theoGioVn(iso);
  return `${dinhDangNgay(iso)} ${hai(d.getUTCHours())}:${hai(d.getUTCMinutes())}`;
}

/** UTC ISO → giá trị cho `<input type="datetime-local">` theo giờ VN: `2026-09-05T10:30`. */
export function isoSangGioVn(iso: string): string {
  const d = theoGioVn(iso);
  return `${d.getUTCFullYear()}-${hai(d.getUTCMonth() + 1)}-${hai(d.getUTCDate())}T${hai(d.getUTCHours())}:${hai(d.getUTCMinutes())}`;
}

/** Ngược lại: `2026-09-05T10:30` (giờ VN) → UTC ISO. Sai định dạng → null. */
export function gioVnSangIso(giaTri: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(giaTri);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi) - LECH_VN_MS;
  return Number.isNaN(utc) ? null : new Date(utc).toISOString();
}
