import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { dinhDangNgayGio } from "../../shared/thoiGian";
import { LOAI_BAI, NHAN_LOAI_BAI, type ArticleStatus, type ArticleSummary } from "../../shared/types";
import { usePhien } from "../App";
import { apiAdmin } from "../api";
import { NhanTrangThai } from "../components/NhanTrangThai";

const NHAN_LOC_TRANG_THAI: Record<ArticleStatus, string> = {
  draft: "Nháp",
  scheduled: "Hẹn giờ",
  published: "Đã publish",
};

/** `/bai-viet` — danh sách mọi bài (file 14 mục 5.1). Hành động có hệ quả nằm trong trang soạn bài. */
export default function DanhSachBaiViet() {
  const { publicOrigin } = usePhien();
  const [bai, setBai] = useState<ArticleSummary[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [tuKhoa, setTuKhoa] = useState("");
  const [trangThai, setTrangThai] = useState<ArticleStatus | "">("");
  const [loai, setLoai] = useState("");

  useEffect(() => {
    apiAdmin.danhSach().then((r) => setBai(r.articles), (e: Error) => setLoi(e.message));
  }, []);

  const daLoc = useMemo(() => {
    const tim = tuKhoa.trim().toLowerCase();
    return (bai ?? []).filter(
      (b) =>
        (!tim || b.title.toLowerCase().includes(tim) || b.slug.includes(tim)) &&
        (!trangThai || b.status === trangThai) &&
        (!loai || b.type === loai),
    );
  }, [bai, tuKhoa, trangThai, loai]);

  return (
    <>
      <div className="tieu-de-trang">
        <h1>Bài viết</h1>
        <Link className="nut chinh" to="/bai-viet/moi">
          + Bài mới
        </Link>
      </div>

      <div className="bo-loc">
        <input type="search" placeholder="Tìm theo tiêu đề hoặc slug" value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} />
        <select value={trangThai} onChange={(e) => setTrangThai(e.target.value as ArticleStatus | "")}>
          <option value="">Mọi trạng thái</option>
          {Object.entries(NHAN_LOC_TRANG_THAI).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select value={loai} onChange={(e) => setLoai(e.target.value)}>
          <option value="">Mọi loại bài</option>
          {LOAI_BAI.map((l) => (
            <option key={l} value={l}>
              {NHAN_LOAI_BAI[l]}
            </option>
          ))}
        </select>
      </div>

      {loi && <p className="thong-bao loi">{loi}</p>}
      {!bai && !loi && <p className="mo">Đang tải…</p>}
      {bai && bai.length === 0 && (
        <p className="trong">
          Chưa có bài nào. <Link to="/bai-viet/moi">Viết bài đầu tiên</Link>.
        </p>
      )}
      {bai && bai.length > 0 && (
        <div className="bang-cuon">
          <table className="bang">
            <thead>
              <tr>
                <th>Tiêu đề</th>
                <th>Loại</th>
                <th>Trạng thái</th>
                <th>Cập nhật</th>
                <th>Publish lúc</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {daLoc.map((b) => (
                <tr key={b.id}>
                  <td>
                    <Link to={`/bai-viet/${b.id}`} className="tieu-de-bai">
                      {b.title || "(chưa có tiêu đề)"}
                    </Link>
                    <div className="slug">/bai-viet/{b.slug}</div>
                  </td>
                  <td>{NHAN_LOAI_BAI[b.type]}</td>
                  <td>
                    <NhanTrangThai bai={b} />
                  </td>
                  <td className="ngay">{dinhDangNgayGio(b.updatedAt)}</td>
                  <td className="ngay">{b.publishedAt ? dinhDangNgayGio(b.publishedAt) : "—"}</td>
                  <td className="hanh-dong">
                    <Link to={`/bai-viet/${b.id}`}>Sửa</Link>
                    {b.status === "published" && (
                      <a href={`${publicOrigin}/bai-viet/${b.slug}`} target="_blank" rel="noreferrer">
                        Xem ↗
                      </a>
                    )}
                  </td>
                </tr>
              ))}
              {daLoc.length === 0 && (
                <tr>
                  <td colSpan={6} className="trong">
                    Không có bài nào khớp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
