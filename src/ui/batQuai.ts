import { useEffect, useState } from "react";

/** Thứ tự Bát Quái Tiên Thiên dùng cho cả hai trục của bảng 8×8 (hàng = thượng quái, cột =
 * hạ quái). Ô ở hàng i, cột j đánh số i*8 + j + 1: 1 Càn Vi Thiên, 2 Thiên Trạch Lý, … */
export const BAT_QUAI = ["Càn", "Đoài", "Ly", "Chấn", "Tốn", "Khảm", "Cấn", "Khôn"] as const;

export const TUONG_QUAI: Record<string, string> = {
  Càn: "Thiên", Đoài: "Trạch", Ly: "Hỏa", Chấn: "Lôi",
  Tốn: "Phong", Khảm: "Thủy", Cấn: "Sơn", Khôn: "Địa",
};

/** Xếp danh sách quẻ vào bảng 8×8 theo cặp (queThuong, queHa). */
export function xepBangBatQuai<T extends { queThuong: string; queHa: string }>(
  ds: readonly T[],
): { viTri: number; que: T | undefined }[][] {
  const theoCap = new Map(ds.map((q) => [`${q.queThuong}|${q.queHa}`, q]));
  return BAT_QUAI.map((thuong, hang) =>
    BAT_QUAI.map((ha, cot) => ({ viTri: hang * 8 + cot + 1, que: theoCap.get(`${thuong}|${ha}`) })),
  );
}

/** "CÀN VI THIÊN" -> "Càn Vi Thiên" */
export function vietHoaChuDau(s: string): string {
  return s
    .toLocaleLowerCase("vi")
    .split(" ")
    .map((w) => (w ? w[0].toLocaleUpperCase("vi") + w.slice(1) : w))
    .join(" ");
}

export type CachXep = "van-vuong" | "bat-quai";
const KHOA_CACH_XEP = "qiching.cachXep64Que";

/** Cách xếp 64 quẻ, dùng chung giữa trang "64 Quẻ" và "Học ghi nhớ". Mặc định "van-vuong"
 * để khớp bản server render/prerender; đọc lựa chọn đã lưu sau khi mount. */
export function useCachXep(): [CachXep, (v: CachXep) => void] {
  const [cachXep, setCachXep] = useState<CachXep>("van-vuong");
  useEffect(() => {
    try {
      const v = localStorage.getItem(KHOA_CACH_XEP);
      if (v === "van-vuong" || v === "bat-quai") setCachXep(v);
    } catch {
      /* localStorage không dùng được: giữ mặc định */
    }
  }, []);
  const doi = (v: CachXep) => {
    setCachXep(v);
    try {
      localStorage.setItem(KHOA_CACH_XEP, v);
    } catch {
      /* bỏ qua */
    }
  };
  return [cachXep, doi];
}
