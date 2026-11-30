import { useEffect, useState, type ComponentProps } from "react";
import { Link } from "react-router";
import { BangBatQuai, ChonCachXep } from "../components/BangBatQuai";
import { BoLocMucNoiDung } from "../components/BoLocMucNoiDung";
import { HinhQue } from "../components/HinhQue";
import { HoverInfo } from "../components/HoverInfo";
import type { NoiDungQueRow } from "../core/data/noiDungQue";
import type { NoiDungQueNgoTatToRow } from "../core/data/noiDungQueNgoTatTo";
import type { NoiDungQuePhanBoiChauRow } from "../core/data/noiDungQuePhanBoiChau";
import { useCachXep, vietHoaChuDau } from "../ui/batQuai";
import { NHAN_NGUON, docNguonDaLuu, luuNguon, type NguonDichGia } from "../ui/nguonDichGia";
import { duongDanQue } from "../ui/duongDan";
import { docMucAnDaLuu, hienKhoi, luuMucAn, type MucNoiDung } from "../ui/mucNoiDungQue";

/** Dữ liệu 2 bản Ngô Tất Tố / Phan Bội Châu, tra theo `tenQueChuan` — tải động khi cần. */
type BangNguonPhu = {
  "ngo-tat-to"?: Map<string, NoiDungQueNgoTatToRow>;
  "phan-boi-chau"?: Map<string, NoiDungQuePhanBoiChauRow>;
};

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

  // Nguồn nội dung khi rê chuột. Mặc định Nguyễn Hiến Lê (dữ liệu có sẵn trong `danhSach`,
  // khớp bản server render); đọc lựa chọn đã lưu sau khi mount — cùng khoá với trang chi tiết.
  const [nguon, setNguon] = useState<NguonDichGia>("nguyen-hien-le");
  const [nguonPhu, setNguonPhu] = useState<BangNguonPhu>({});

  useEffect(() => {
    setMucAn(docMucAnDaLuu());
    setNguon(docNguonDaLuu());
  }, []);

  // Hai bản kia mỗi bản >1MB nên chỉ import động khi người dùng chọn tới, và chỉ một lần.
  useEffect(() => {
    if (nguon === "ngo-tat-to" && !nguonPhu["ngo-tat-to"]) {
      import("../core/data/noiDungQueNgoTatTo").then((m) => {
        const map = new Map(m.NOI_DUNG_QUE_NGO_TAT_TO.map((r) => [r.tenQueChuan, r]));
        setNguonPhu((t) => ({ ...t, "ngo-tat-to": map }));
      });
    } else if (nguon === "phan-boi-chau" && !nguonPhu["phan-boi-chau"]) {
      import("../core/data/noiDungQuePhanBoiChau").then((m) => {
        const map = new Map(m.NOI_DUNG_QUE_PHAN_BOI_CHAU.map((r) => [r.tenQueChuan, r]));
        setNguonPhu((t) => ({ ...t, "phan-boi-chau": map }));
      });
    }
  }, [nguon, nguonPhu]);

  function doiNguon(n: NguonDichGia) {
    setNguon(n);
    luuNguon(n);
  }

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
  const hienMuc = {
    nguon,
    nguonPhu,
    hienYNghiaChinh,
    hienThoanTu,
    hienDaiTuong: hienKhoi(mucAn, "dai-tuong-truyen"),
  };

  return (
    <div className="the">
      <h2>64 Quẻ Kinh Dịch</h2>
      <div className="the khong-in">
        <h2>Nguồn khi rê chuột</h2>
        <div className="hang-form" role="group" aria-label="Chọn nguồn nội dung khi rê chuột">
          {(Object.keys(NHAN_NGUON) as NguonDichGia[]).map((n) => (
            <button
              key={n}
              type="button"
              className={`nut${nguon === n ? "" : " phu"}`}
              onClick={() => doiNguon(n)}
              aria-pressed={nguon === n}
            >
              {NHAN_NGUON[n]}
            </button>
          ))}
        </div>
      </div>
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

/** Nội dung rê chuột theo từng bản, tôn trọng bộ lọc "Mục hiển thị":
 * - Nguyễn Hiến Lê: Giải nghĩa (Dẫn Nhập) + Thoán Từ.
 * - Ngô Tất Tố: Thoán Từ (mệnh đề LỜI KINH đầu tiên) + Giải nghĩa đi kèm (Dẫn Nhập).
 * - Phan Bội Châu: Mở đầu (Dẫn Nhập) + Soán Từ + Đại Tượng Truyện (Hán tự + Hán Việt; phần
 *   giảng quá dài cho bảng rê chuột, xem đủ ở trang chi tiết). */
function NoiDungRe({
  q,
  nguon,
  nguonPhu,
  hienYNghiaChinh,
  hienThoanTu,
  hienDaiTuong,
}: {
  q: NoiDungQueRow;
  nguon: NguonDichGia;
  nguonPhu: BangNguonPhu;
  hienYNghiaChinh: boolean;
  hienThoanTu: boolean;
  hienDaiTuong: boolean;
}) {
  const nhanNguon = <p className="re-nguon">Bản {NHAN_NGUON[nguon]}</p>;

  if (nguon === "ngo-tat-to") {
    const bang = nguonPhu["ngo-tat-to"];
    if (!bang) return <p className="giai-thich">Đang tải bản Ngô Tất Tố…</p>;
    const md = bang.get(q.tenQueChuan)?.quaiTu[0];
    if (!md) return <p className="giai-thich">Chưa có bản Ngô Tất Tố cho quẻ này.</p>;
    return (
      <>
        {nhanNguon}
        {hienThoanTu && (
          <>
            <h4>Thoán Từ</h4>
            {md.loiKinh.hanTu && <p className="han-tu">{md.loiKinh.hanTu}</p>}
            {md.loiKinh.dichAm && <p>{md.loiKinh.dichAm}</p>}
            {md.loiKinh.dichNghia && <p>{md.loiKinh.dichNghia}</p>}
          </>
        )}
        {hienYNghiaChinh && md.giaiNghia && (
          <>
            <h4>Giải nghĩa</h4>
            <p>{md.giaiNghia}</p>
          </>
        )}
      </>
    );
  }

  if (nguon === "phan-boi-chau") {
    const bang = nguonPhu["phan-boi-chau"];
    if (!bang) return <p className="giai-thich">Đang tải bản Phan Bội Châu…</p>;
    const r = bang.get(q.tenQueChuan);
    if (!r) return <p className="giai-thich">Chưa có bản Phan Bội Châu cho quẻ này.</p>;
    return (
      <>
        {nhanNguon}
        {hienYNghiaChinh && r.moDau && (
          <>
            <h4>Dẫn Nhập</h4>
            <p>{r.moDau}</p>
          </>
        )}
        {hienThoanTu && (
          <>
            <h4>Soán Từ</h4>
            {r.soanTu.hanTu && <p className="han-tu">{r.soanTu.hanTu}</p>}
            <p>{r.soanTu.hanViet}</p>
          </>
        )}
        {hienDaiTuong && (
          <>
            <h4>Đại Tượng Truyện</h4>
            {r.daiTuongTruyen.hanTu && <p className="han-tu">{r.daiTuongTruyen.hanTu}</p>}
            <p>{r.daiTuongTruyen.hanViet}</p>
          </>
        )}
      </>
    );
  }

  return (
    <>
      {nhanNguon}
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
    </>
  );
}

/** Một ô quẻ: link sang trang chi tiết, rê chuột xem nhanh nội dung theo bản đang chọn. */
function OQue({
  q,
  so,
  ten,
  ghiChu,
  ...noiDung
}: {
  q: NoiDungQueRow;
  so: string;
  ten: string;
  ghiChu?: string;
} & Omit<ComponentProps<typeof NoiDungRe>, "q">) {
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
      <NoiDungRe q={q} {...noiDung} />
    </HoverInfo>
  );
}
