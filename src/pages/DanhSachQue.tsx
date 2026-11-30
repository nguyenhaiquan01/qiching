import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BangBatQuai, ChonCachXep } from "../components/BangBatQuai";
import { BoLocMucNoiDung } from "../components/BoLocMucNoiDung";
import { HinhQue } from "../components/HinhQue";
import { HoverInfo } from "../components/HoverInfo";
import type { NoiDungQueRow } from "../core/data/noiDungQue";
import { useCachXep, vietHoaChuDau } from "../ui/batQuai";
import { duongDanQue } from "../ui/duongDan";
import { docMucAnDaLuu, hienKhoi, luuMucAn, type MucNoiDung } from "../ui/mucNoiDungQue";

/** Danh sách 64 quẻ theo đúng thứ tự (tương tự cohoc.net/64-que-dich.html) — bấm vào một
 * quẻ để xem trang chi tiết, rê chuột vào ô quẻ để xem nhanh Giải nghĩa + Thoán Từ (cùng cơ
 * chế `HoverInfo` dùng ở phần Lập Quẻ/Kết quả).
 *
 * Mỗi ô là `<Link>` (tức `<a href>` thật) chứ không phải `<button>`: đây là 64 đường đi duy
 * nhất từ trang danh sách tới từng trang quẻ, không có link thật thì bot không bò tới được —
 * xem `project-brain/10-ke-hoach-seo.md` Giai đoạn A. */
export function DanhSachQue({ danhSach }: { danhSach: NoiDungQueRow[] }) {
  // Cùng khoá localStorage với ChiTietQue.tsx nên lựa chọn "mục hiển thị" nhất quán giữa
  // trang danh sách và trang chi tiết — mặc định tập rỗng (hiện đủ) để khớp bản server render.
  const [mucAn, setMucAn] = useState<Set<MucNoiDung>>(() => new Set());

  useEffect(() => {
    setMucAn(docMucAnDaLuu());
  }, []);

  function doiMuc(id: MucNoiDung) {
    setMucAn((truoc) => {
      const sau = new Set(truoc);
      if (sau.has(id)) sau.delete(id);
      else sau.add(id);
      luuMucAn(sau);
      return sau;
    });
  }

  const [cachXep, doiCachXep] = useCachXep();

  const hienYNghiaChinh = hienKhoi(mucAn, "y-nghia-chinh");
  const hienThoanTu = hienKhoi(mucAn, "thoan-tu");
  const hienMuc = { hienYNghiaChinh, hienThoanTu };

  return (
    <div className="the">
      <h2>64 Quẻ Kinh Dịch</h2>
      <BoLocMucNoiDung mucAn={mucAn} onDoi={doiMuc} />
      <ChonCachXep cachXep={cachXep} onDoi={doiCachXep} />
      {cachXep === "van-vuong" ? (
        <div className="luoi-64-que">
          {danhSach.map((q) => (
            <OQue key={q.tenQueChuan} q={q} so={`Quẻ ${q.soThuTu}`} ten={q.tenQue} {...hienMuc} />
          ))}
        </div>
      ) : (
        <BangBatQuai
          className="bang-64-que"
          danhSach={danhSach}
          renderO={(q, viTri) => (
            <OQue
              q={q}
              so={String(viTri)}
              ten={vietHoaChuDau(q.tenQueChuan)}
              ghiChu={`Quẻ ${q.soThuTu}`}
              {...hienMuc}
            />
          )}
        />
      )}
    </div>
  );
}

/** Một ô quẻ: link sang trang chi tiết, rê chuột xem nhanh Giải nghĩa + Thoán Từ. */
function OQue({
  q,
  so,
  ten,
  ghiChu,
  hienYNghiaChinh,
  hienThoanTu,
}: {
  q: NoiDungQueRow;
  so: string;
  ten: string;
  ghiChu?: string;
  hienYNghiaChinh: boolean;
  hienThoanTu: boolean;
}) {
  return (
    <HoverInfo
      wrapperClassName="the-que-hover-boc"
      triggerClassName="the-que-hover-trigger"
      trigger={
        <Link className="the-que" to={duongDanQue(q)}>
          <HinhQue queThuong={q.queThuong} queHa={q.queHa} cachDong="gon" />
          <div>
            <div className="the-que-so">{so}</div>
            <div className="the-que-ten">{ten}</div>
            {ghiChu && <div className="bq-ghi-chu">{ghiChu}</div>}
          </div>
        </Link>
      }
    >
      {hienYNghiaChinh && (
        <>
          <h4>Giải nghĩa</h4>
          <p>{q.giaiNghia}</p>
        </>
      )}
      {hienThoanTu && (
        <>
          <h4>Thoán Từ</h4>
          {q.thoanTu.hanTu && <p className="han-tu">{q.thoanTu.hanTu}</p>}
          <p>{q.thoanTu.dich}</p>
        </>
      )}
    </HoverInfo>
  );
}
