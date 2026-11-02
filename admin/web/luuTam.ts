import type { ArticleInput } from "../shared/types";

/**
 * Giữ bản đang soạn trong trình duyệt (mục 4.4 file 15): lưu thất bại, mất mạng hay lỡ đóng tab
 * thì không mất chữ. Mọi thao tác bọc try/catch — trình duyệt chặn storage thì chỉ mất tính
 * năng này, không làm hỏng editor.
 */

export interface BanLuuTam {
  du: ArticleInput;
  luc: string;
}

const khoa = (id: string | null) => `qiching-admin:draft:${id ?? "moi"}`;

export function docLuuTam(id: string | null): BanLuuTam | null {
  try {
    const raw = localStorage.getItem(khoa(id));
    return raw ? (JSON.parse(raw) as BanLuuTam) : null;
  } catch {
    return null;
  }
}

export function ghiLuuTam(id: string | null, du: ArticleInput): void {
  try {
    localStorage.setItem(khoa(id), JSON.stringify({ du, luc: new Date().toISOString() }));
  } catch {
    // bỏ qua
  }
}

export function xoaLuuTam(id: string | null): void {
  try {
    localStorage.removeItem(khoa(id));
  } catch {
    // bỏ qua
  }
}
