import React, { useMemo } from "react";
import { BangBatQuai, ChonCachXep } from "./BangBatQuai";
import { useCachXep, vietHoaChuDau } from "../ui/batQuai";
import { layLoiQuanTu } from "../ui/loiQuanTu";
import { HinhQue } from "./HinhQue";
import { HoverInfo } from "./HoverInfo";
import { NOI_DUNG_QUE } from "../core/data/noiDungQue";
import { NOI_DUNG_QUE_PHAN_BOI_CHAU } from "../core/data/noiDungQuePhanBoiChau";
import "./QueSelectionGrid.css";

interface QueSelectionGridProps {
  selectedQueNumbers: Set<number>;
  onToggleQue: (queNumber: number) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  onRandomSelect: (count: number) => void;
  /** Loại nội dung đang chọn học — quyết định dòng chữ ở cuối mỗi ô: Soán Từ (Hán Việt),
   * lời "quân tử dĩ …" của Đại Tượng Truyện, hoặc cả hai. */
  hienSoanTu?: boolean;
  hienDaiTuong?: boolean;
}

export const QueSelectionGrid: React.FC<QueSelectionGridProps> = ({
  selectedQueNumbers,
  onToggleQue,
  onSelectAll,
  onClearAll,
  onRandomSelect,
  hienSoanTu = false,
  hienDaiTuong = true,
}) => {
  // Tra nội dung Hán tự/Hán dịch (Phan Bội Châu) theo `soThuTu` để hiện khi rê chuột — cùng
  // nguồn `NOI_DUNG_QUE_PHAN_BOI_CHAU` mà `LearnCard`/`HocGhiNho` dùng cho thẻ học.
  const phanBoiChauTheoSo = useMemo(() => {
    const map = new Map<number, (typeof NOI_DUNG_QUE_PHAN_BOI_CHAU)[number]>();
    for (const row of NOI_DUNG_QUE_PHAN_BOI_CHAU) map.set(row.soThuTu, row);
    return map;
  }, []);

  // Cùng nguồn `NOI_DUNG_QUE` (Nguyễn Hiến Lê) mà trang "64 Quẻ Kinh Dịch" (`DanhSachQue.tsx`)
  // dùng, để tên quẻ và hình hexagram khớp đúng định dạng hiển thị ở đó (không suy ra tên quẻ
  // từ `tenQue.split(" ")[0]` của bản Phan Bội Châu — chuỗi đó luôn bắt đầu bằng "QUẺ ..." nên
  // tách từ đầu chỉ ra được chữ "QUẺ" cho mọi quẻ).
  const gridItems = useMemo(() => {
    return NOI_DUNG_QUE.map((que) => ({
      soThuTu: que.soThuTu,
      tenQue: que.tenQue,
      tenQueChuan: que.tenQueChuan,
      queThuong: que.queThuong,
      queHa: que.queHa,
      isSelected: selectedQueNumbers.has(que.soThuTu),
      phanBoiChau: phanBoiChauTheoSo.get(que.soThuTu),
      loiQuanTu: layLoiQuanTu(phanBoiChauTheoSo.get(que.soThuTu)?.daiTuongTruyen.hanViet),
    }));
  }, [selectedQueNumbers, phanBoiChauTheoSo]);

  const [cachXep, doiCachXep] = useCachXep();

  const renderO = (
    item: (typeof gridItems)[number],
    soHienThi: number,
    tenHienThi: string,
    ghiChu?: string,
  ) => (
    <HoverInfo
      wrapperClassName="grid-button-hover-boc"
      triggerClassName="grid-button-hover-trigger"
      trigger={
        <button
          type="button"
          className={`grid-button ${item.isSelected ? "selected" : ""}`}
          onClick={() => onToggleQue(item.soThuTu)}
          aria-pressed={item.isSelected}
          title={item.tenQue}
        >
          <span className="grid-dau-chon" aria-hidden="true">{item.isSelected ? "✓" : ""}</span>
          <div className="grid-dau">
            <div className="grid-name">
              <span className="grid-number">{soHienThi}</span> {tenHienThi}
            </div>
            {ghiChu && <div className="bq-ghi-chu">{ghiChu}</div>}
          </div>

          <HinhQue queThuong={item.queThuong} queHa={item.queHa} cachDong="gon" />

          {(hienSoanTu || hienDaiTuong) && (
            <div className="grid-day">
            {hienSoanTu && item.phanBoiChau?.soanTu.hanViet && (
              <div className="grid-cuoi grid-soan-tu">
                {hienDaiTuong && <span className="grid-cuoi-nhan">Soán: </span>}
                {item.phanBoiChau.soanTu.hanViet}
              </div>
            )}
            {hienDaiTuong && item.loiQuanTu && (
              <div className="grid-cuoi grid-quan-tu">
                {hienSoanTu && <span className="grid-cuoi-nhan">Tượng: </span>}
                {item.loiQuanTu}
              </div>
            )}
            </div>
          )}
        </button>
      }
    >
      {item.phanBoiChau && (
        <>
          <h4>Soán Từ</h4>
          {item.phanBoiChau.soanTu.hanTu && (
            <p className="han-tu">{item.phanBoiChau.soanTu.hanTu}</p>
          )}
          <p>{item.phanBoiChau.soanTu.hanViet}</p>

          <h4>Đại Tượng Truyện</h4>
          {item.phanBoiChau.daiTuongTruyen.hanTu && (
            <p className="han-tu">{item.phanBoiChau.daiTuongTruyen.hanTu}</p>
          )}
          <p>{item.phanBoiChau.daiTuongTruyen.hanViet}</p>
        </>
      )}
    </HoverInfo>
  );

  const handleRandomClick = (count: number) => {
    if (count > 64) count = 64;
    onRandomSelect(count);
  };

  return (
    <div className="que-selection-grid">
      <div className="hang-chip quick-actions" role="group" aria-label="Chọn nhanh">
        {[5, 10, 20].map((n) => (
          <button key={n} type="button" className="chip-loc" onClick={() => handleRandomClick(n)}>
            🎲 Ngẫu nhiên {n}
          </button>
        ))}
        <button type="button" className="chip-loc" onClick={onSelectAll}>
          Chọn tất cả 64
        </button>
        <button type="button" className="chip-loc" onClick={onClearAll}>
          Bỏ chọn tất cả
        </button>
        <span className="selection-stats">
          Đã chọn <strong>{selectedQueNumbers.size}</strong> / 64 quẻ
        </span>
      </div>

      <ChonCachXep cachXep={cachXep} onDoi={doiCachXep} />

      {cachXep === "van-vuong" ? (
        <div className="que-grid">
          {gridItems.map((item) => (
            <div key={item.soThuTu} className="grid-item">
              {renderO(item, item.soThuTu, item.tenQue)}
            </div>
          ))}
        </div>
      ) : (
        <BangBatQuai
          className="que-grid-bq"
          danhSach={gridItems}
          renderO={(item, viTri) =>
            renderO(item, viTri, vietHoaChuDau(item.tenQueChuan), `Quẻ ${item.soThuTu}`)
          }
        />
      )}
    </div>
  );
};

export default QueSelectionGrid;
