import { dinhDangNgayGio } from "../../shared/thoiGian";
import type { ArticleSummary } from "../../shared/types";

type ThongTin = Pick<ArticleSummary, "status" | "scheduledAt" | "dirty" | "lastError">;

/** Badge trạng thái — file 14 mục 5.1. */
export function NhanTrangThai({ bai }: { bai: ThongTin }) {
  return (
    <span className="nhom-nhan">
      {bai.status === "draft" && <span className="nhan nhap">Nháp</span>}
      {bai.status === "scheduled" && (
        <span className="nhan hen-gio">Hẹn {bai.scheduledAt ? dinhDangNgayGio(bai.scheduledAt) : ""}</span>
      )}
      {bai.status === "published" && <span className="nhan da-publish">Đã publish</span>}
      {bai.dirty && <span className="nhan chua-publish">Có thay đổi chưa publish</span>}
      {bai.lastError && (
        <span className="nhan loi" title={bai.lastError}>
          Lỗi tự publish
        </span>
      )}
    </span>
  );
}
