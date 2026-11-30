import React from "react";
import { BAT_QUAI, TUONG_QUAI, xepBangBatQuai, type CachXep } from "../ui/batQuai";
import "./BangBatQuai.css";

/** Nút chuyển giữa "Thứ tự Văn Vương" và "Bảng Bát Quái 8×8". */
export function ChonCachXep({ cachXep, onDoi }: { cachXep: CachXep; onDoi: (v: CachXep) => void }) {
  const nut = (v: CachXep, nhan: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={cachXep === v}
      className={`cach-xep-nut ${cachXep === v ? "dang-chon" : ""}`}
      onClick={() => onDoi(v)}
    >
      {nhan}
    </button>
  );
  return (
    <div className="cach-xep" role="tablist" aria-label="Cách xếp 64 quẻ">
      {nut("van-vuong", "Thứ tự Văn Vương")}
      {nut("bat-quai", "Bảng Bát Quái 8×8")}
    </div>
  );
}

function TieuDe({ que }: { que: string }) {
  return (
    <div className="bq-tieu-de">
      <strong>{que}</strong>
      <span>{TUONG_QUAI[que]}</span>
    </div>
  );
}

/** Bảng 8×8: hàng = thượng quái, cột = hạ quái, kèm hàng/cột tiêu đề quẻ đơn. Cách vẽ từng ô
 * do trang gọi quyết định (`renderO`), `viTri` là số 1–64 theo vị trí trong bảng. */
export function BangBatQuai<T extends { queThuong: string; queHa: string }>({
  danhSach,
  renderO,
  className = "",
}: {
  danhSach: readonly T[];
  renderO: (que: T, viTri: number) => React.ReactNode;
  className?: string;
}) {
  const bang = xepBangBatQuai(danhSach);
  return (
    <div className="bang-bat-quai-cuon">
      <div className={`bang-bat-quai ${className}`}>
        <div className="bq-goc">
          <span>Thượng ↓</span>
          <span>Hạ →</span>
        </div>
        {BAT_QUAI.map((ha) => (
          <TieuDe key={`cot-${ha}`} que={ha} />
        ))}
        {bang.map((hang, i) => (
          <React.Fragment key={`hang-${BAT_QUAI[i]}`}>
            <TieuDe que={BAT_QUAI[i]} />
            {hang.map(({ viTri, que }) => (
              <div key={viTri} className="bq-o">
                {que ? renderO(que, viTri) : null}
              </div>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
