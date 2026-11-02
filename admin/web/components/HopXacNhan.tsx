import { useEffect, useRef } from "react";

export interface YeuCauXacNhan {
  tieuDe: string;
  noiDung: string;
  nhanNut: string;
  nguyHiem?: boolean;
  onDongY: () => void;
}

/** Hộp xác nhận cho thao tác có hệ quả (file 14 mục 5.2) — dùng `<dialog>` gốc để có sẵn focus trap và phím Esc. */
export function HopXacNhan({ yeuCau, onDong }: { yeuCau: YeuCauXacNhan; onDong: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="hop-xac-nhan" onClose={onDong}>
      <h2>{yeuCau.tieuDe}</h2>
      <p>{yeuCau.noiDung}</p>
      <div className="hang-nut">
        <button type="button" className="nut" onClick={onDong} autoFocus>
          Huỷ
        </button>
        <button
          type="button"
          className={yeuCau.nguyHiem ? "nut nguy-hiem" : "nut chinh"}
          onClick={() => {
            onDong();
            yeuCau.onDongY();
          }}
        >
          {yeuCau.nhanNut}
        </button>
      </div>
    </dialog>
  );
}
