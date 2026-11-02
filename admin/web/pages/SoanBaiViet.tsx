import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { slugify } from "../../shared/slug";
import { dinhDangNgayGio, gioVnSangIso, isoSangGioVn } from "../../shared/thoiGian";
import { LOAI_BAI, NHAN_LOAI_BAI, TAC_GIA_MAC_DINH, type Article, type ArticleInput } from "../../shared/types";
import { GIOI_HAN, goiYSeo, validateDraft, validatePublish } from "../../shared/validate";
import { usePhien } from "../App";
import { LoiGoiApi, apiAdmin } from "../api";
import { HopXacNhan, type YeuCauXacNhan } from "../components/HopXacNhan";
import { KhungXemTruoc } from "../components/KhungXemTruoc";
import { NhanTrangThai } from "../components/NhanTrangThai";
import { ThanhCongCuMarkdown } from "../components/ThanhCongCuMarkdown";
import { docLuuTam, ghiLuuTam, xoaLuuTam, type BanLuuTam } from "../luuTam";

const TRONG: ArticleInput = {
  type: "seo",
  title: "",
  slug: "",
  description: "",
  markdown: "",
  coverImage: null,
  coverImageAlt: null,
  authorName: TAC_GIA_MAC_DINH,
};

function tuBai(b: Article): ArticleInput {
  const { type, title, slug, description, markdown, coverImage, coverImageAlt, authorName } = b;
  return { type, title, slug, description, markdown, coverImage, coverImageAlt, authorName };
}

const giongNhau = (a: ArticleInput, b: ArticleInput) => JSON.stringify(a) === JSON.stringify(b);
const coNoiDung = (d: ArticleInput) => !!(d.title || d.description || d.markdown);

interface ThongBao {
  loai: "loi" | "ok";
  noiDung: ReactNode;
  chiTiet?: string[];
}

/** Lỗi phía client, hiển thị giống lỗi validate của server. */
class LoiCucBo extends Error {
  readonly chiTiet: string[];
  constructor(message: string, chiTiet: string[]) {
    super(message);
    this.chiTiet = chiTiet;
  }
}

/** `/bai-viet/moi` và `/bai-viet/:id` — soạn bài (file 14 mục 5.2). */
export default function SoanBaiViet() {
  const { id: idUrl } = useParams();
  const navigate = useNavigate();
  const { publicOrigin } = usePhien();

  const [bai, setBai] = useState<Article | null>(null);
  const [du, setDu] = useState<ArticleInput>(TRONG);
  const [dangTai, setDangTai] = useState(!!idUrl);
  const [loiTai, setLoiTai] = useState<string | null>(null);
  const [slugTuDong, setSlugTuDong] = useState(!idUrl);
  const [dangChay, setDangChay] = useState<string | null>(null);
  const [dangUpload, setDangUpload] = useState(false);
  const [thongBao, setThongBao] = useState<ThongBao | null>(null);
  const [xungDot, setXungDot] = useState<Article | null>(null);
  const [banKhoiPhuc, setBanKhoiPhuc] = useState<BanLuuTam | null>(null);
  const [xacNhan, setXacNhan] = useState<YeuCauXacNhan | null>(null);
  const [gioHen, setGioHen] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const idBai = bai?.id ?? null;
  const coThayDoi = bai ? !giongNhau(du, tuBai(bai)) : coNoiDung(du);

  // ── Tải bài ──────────────────────────────────────────────────────────────
  useEffect(() => {
    // Vừa tạo bài xong thì URL đổi sang id mới nhưng state đã đúng — không tải lại.
    if (idUrl && idUrl === idBai) return;
    if (!idUrl) {
      setBai(null);
      setDu(TRONG);
      setSlugTuDong(true);
      setDangTai(false);
      const local = docLuuTam(null);
      setBanKhoiPhuc(local && coNoiDung(local.du) ? local : null);
      return;
    }
    let huy = false;
    setDangTai(true);
    apiAdmin.lay(idUrl).then(
      ({ article }) => {
        if (huy) return;
        setBai(article);
        setDu(tuBai(article));
        setSlugTuDong(false);
        setGioHen(article.scheduledAt ? isoSangGioVn(article.scheduledAt) : "");
        const local = docLuuTam(article.id);
        setBanKhoiPhuc(local && local.luc > article.updatedAt && !giongNhau(local.du, tuBai(article)) ? local : null);
        setDangTai(false);
      },
      (e: Error) => {
        if (huy) return;
        setLoiTai(e.message);
        setDangTai(false);
      },
    );
    return () => {
      huy = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ tải lại khi URL đổi
  }, [idUrl]);

  // ── Giữ bản đang soạn trên máy ─────────────────────────────────────────────
  useEffect(() => {
    if (dangTai || !coThayDoi) return;
    const hen = setTimeout(() => ghiLuuTam(idBai, du), 1000);
    return () => clearTimeout(hen);
  }, [du, idBai, coThayDoi, dangTai]);

  useEffect(() => {
    if (!coThayDoi) return;
    const canhBao = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", canhBao);
    return () => window.removeEventListener("beforeunload", canhBao);
  }, [coThayDoi]);

  const capNhat = useCallback(
    <K extends keyof ArticleInput>(truong: K, giaTri: ArticleInput[K]) => {
      setDu((d) => {
        const moi = { ...d, [truong]: giaTri };
        if (truong === "title" && slugTuDong) moi.slug = slugify(String(giaTri));
        return moi;
      });
    },
    [slugTuDong],
  );

  // ── Chạy thao tác ────────────────────────────────────────────────────────
  async function chay(nhan: string, viec: () => Promise<void>) {
    if (dangChay) return;
    setDangChay(nhan);
    setThongBao(null);
    try {
      await viec();
    } catch (e) {
      if (e instanceof LoiGoiApi && e.status === 409 && e.body.conflict) {
        setXungDot(e.body.current as Article);
        setThongBao({ loai: "loi", noiDung: "Bài đã bị sửa ở nơi khác. Nội dung bạn đang soạn vẫn còn nguyên — chọn cách xử lý bên dưới." });
      } else if (e instanceof LoiGoiApi) {
        setThongBao({ loai: "loi", noiDung: e.message, chiTiet: e.details.length > 1 || e.details[0] !== e.message ? e.details : undefined });
      } else if (e instanceof LoiCucBo) {
        setThongBao({ loai: "loi", noiDung: e.message, chiTiet: e.chiTiet });
      } else {
        setThongBao({ loai: "loi", noiDung: String(e) });
      }
    } finally {
      setDangChay(null);
    }
  }

  function apDungBai(b: Article) {
    setBai(b);
    setDu(tuBai(b));
    xoaLuuTam(b.id);
  }

  /** Lưu nếu có thay đổi (hoặc tạo nếu bài mới); trả bản đã lưu. */
  async function luuNeuCan(): Promise<Article> {
    const loi = validateDraft(du);
    if (loi.length) throw new LoiCucBo("Chưa lưu được bài:", loi);
    if (!bai) {
      const { article } = await apiAdmin.tao(du);
      apDungBai(article);
      xoaLuuTam(null);
      setSlugTuDong(false);
      navigate(`/bai-viet/${article.id}`, { replace: true });
      return article;
    }
    if (!coThayDoi) return bai;
    const { article } = await apiAdmin.luu(bai.id, du, bai.revision);
    apDungBai(article);
    return article;
  }

  const luu = () =>
    chay("Đang lưu…", async () => {
      await luuNeuCan();
      setThongBao({ loai: "ok", noiDung: "Đã lưu." });
    });

  function publish() {
    const loi = validatePublish(du, { publicOrigin });
    if (loi.length) {
      setThongBao({ loai: "loi", noiDung: "Chưa publish được bài:", chiTiet: loi });
      return;
    }
    const thucHien = () =>
      chay("Đang publish…", async () => {
        const daLuu = await luuNeuCan();
        const { article } = await apiAdmin.publish(daLuu.id);
        apDungBai(article);
        const url = `${publicOrigin}/bai-viet/${article.slug}`;
        setThongBao({
          loai: "ok",
          noiDung: (
            <>
              Đã publish:{" "}
              <a href={url} target="_blank" rel="noreferrer">
                {url}
              </a>{" "}
              (trình duyệt/CDN có thể giữ bản cũ tối đa 5 phút).
            </>
          ),
        });
      });
    if (bai?.publicSlug && du.slug !== bai.publicSlug) {
      setXacNhan({
        tieuDe: "Đổi đường dẫn bài đã publish?",
        noiDung: `URL cũ /bai-viet/${bai.publicSlug} sẽ chuyển hướng 301 sang /bai-viet/${du.slug}.`,
        nhanNut: "Đổi và publish",
        onDongY: thucHien,
      });
      return;
    }
    void thucHien();
  }

  function henGio() {
    const iso = gioVnSangIso(gioHen);
    if (!iso) {
      setThongBao({ loai: "loi", noiDung: "Chọn ngày giờ hẹn publish." });
      return;
    }
    const loi = validatePublish(du, { publicOrigin });
    if (loi.length) {
      setThongBao({ loai: "loi", noiDung: "Chưa hẹn giờ được:", chiTiet: loi });
      return;
    }
    void chay("Đang hẹn giờ…", async () => {
      const daLuu = await luuNeuCan();
      apDungBai((await apiAdmin.henGio(daLuu.id, iso)).article);
      setThongBao({ loai: "ok", noiDung: `Đã hẹn publish lúc ${dinhDangNgayGio(iso)}.` });
    });
  }

  const huyHenGio = () =>
    chay("Đang huỷ hẹn giờ…", async () => {
      apDungBai((await apiAdmin.huyHenGio(bai!.id)).article);
      setThongBao({ loai: "ok", noiDung: "Đã huỷ hẹn giờ, bài trở về nháp." });
    });

  const goBai = () =>
    setXacNhan({
      tieuDe: "Gỡ bài khỏi site?",
      noiDung: `URL ${publicOrigin}/bai-viet/${bai!.publicSlug} sẽ trả 404 và bị gỡ khỏi sitemap. Bài trở về nháp, publish lại được.`,
      nhanNut: "Gỡ bài",
      nguyHiem: true,
      onDongY: () =>
        void chay("Đang gỡ bài…", async () => {
          apDungBai((await apiAdmin.goBai(bai!.id)).article);
          setThongBao({ loai: "ok", noiDung: "Đã gỡ bài khỏi site." });
        }),
    });

  const xoa = () =>
    setXacNhan({
      tieuDe: "Xoá bài viết?",
      noiDung:
        bai!.status === "published"
          ? "Bài đang public sẽ bị gỡ (URL trả 404) rồi xoá. Không hoàn tác được trên giao diện (bản backup vẫn được giữ trong R2)."
          : "Không hoàn tác được trên giao diện (bản backup vẫn được giữ trong R2).",
      nhanNut: "Xoá bài",
      nguyHiem: true,
      onDongY: () =>
        void chay("Đang xoá…", async () => {
          await apiAdmin.xoa(bai!.id);
          xoaLuuTam(bai!.id);
          navigate("/bai-viet");
        }),
    });

  async function uploadAnh(file: File): Promise<string | null> {
    setDangUpload(true);
    try {
      return (await apiAdmin.uploadAnh(file, idBai)).url;
    } catch (e) {
      setThongBao({ loai: "loi", noiDung: `Không tải được ảnh: ${(e as Error).message}` });
      return null;
    } finally {
      setDangUpload(false);
    }
  }

  // ── Giao diện ────────────────────────────────────────────────────────────
  if (dangTai) return <p className="mo">Đang tải bài…</p>;
  if (loiTai)
    return (
      <p className="thong-bao loi">
        {loiTai} <Link to="/bai-viet">Về danh sách</Link>
      </p>
    );

  const goiY = goiYSeo(du);
  const daPublish = bai?.status === "published";
  const dirty = !!bai && daPublish && (coThayDoi || (!!bai.lastRenderedAt && bai.updatedAt > bai.lastRenderedAt));
  const khoa = !!dangChay;

  return (
    <div className="trang-soan">
      <div className="tieu-de-trang">
        <h1>{bai ? "Sửa bài" : "Bài mới"}</h1>
        {bai && <NhanTrangThai bai={{ ...bai, dirty }} />}
        {daPublish && (
          <a href={`${publicOrigin}/bai-viet/${bai.publicSlug}`} target="_blank" rel="noreferrer">
            Xem bài ↗
          </a>
        )}
        <Link to="/bai-viet" className="ve-danh-sach">
          ← Danh sách
        </Link>
      </div>

      {banKhoiPhuc && (
        <div className="thong-bao canh-bao">
          Có bản đang soạn dở chưa lưu trên máy này (lúc {dinhDangNgayGio(banKhoiPhuc.luc)}).{" "}
          <button
            type="button"
            className="nut nho"
            onClick={() => {
              setDu(banKhoiPhuc.du);
              setSlugTuDong(false);
              setBanKhoiPhuc(null);
            }}
          >
            Khôi phục
          </button>{" "}
          <button
            type="button"
            className="nut nho"
            onClick={() => {
              xoaLuuTam(idBai);
              setBanKhoiPhuc(null);
            }}
          >
            Bỏ qua
          </button>
        </div>
      )}

      {thongBao && (
        <div className={`thong-bao ${thongBao.loai}`} role={thongBao.loai === "loi" ? "alert" : "status"}>
          {thongBao.noiDung}
          {thongBao.chiTiet && (
            <ul>
              {thongBao.chiTiet.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {xungDot && (
        <div className="thong-bao canh-bao">
          Bản trên máy chủ được {xungDot.updatedBy} sửa lúc {dinhDangNgayGio(xungDot.updatedAt)}.{" "}
          <button
            type="button"
            className="nut nho"
            onClick={() => {
              apDungBai(xungDot);
              setXungDot(null);
              setThongBao(null);
            }}
          >
            Tải bản mới (bỏ thay đổi của tôi)
          </button>{" "}
          <button
            type="button"
            className="nut nho nguy-hiem"
            onClick={() =>
              void chay("Đang lưu…", async () => {
                const { article } = await apiAdmin.luu(xungDot.id, du, xungDot.revision);
                apDungBai(article);
                setXungDot(null);
                setThongBao({ loai: "ok", noiDung: "Đã ghi đè bằng nội dung của bạn." });
              })
            }
          >
            Ghi đè bằng bản của tôi
          </button>
        </div>
      )}

      <div className="hai-cot">
        <form className="cot-soan" onSubmit={(e) => (e.preventDefault(), void luu())}>
          <label>
            Tiêu đề
            <input value={du.title} onChange={(e) => capNhat("title", e.target.value)} placeholder="Quẻ Càn là gì?" />
            <span className={du.title.length > GIOI_HAN.tieuDeToiDa ? "dem vuot" : "dem"}>
              {du.title.length}/{GIOI_HAN.tieuDeToiDa}
            </span>
          </label>

          <label>
            Slug
            <div className="o-slug">
              <span>/bai-viet/</span>
              <input
                value={du.slug}
                onChange={(e) => {
                  setSlugTuDong(false);
                  capNhat("slug", e.target.value.toLowerCase());
                }}
                placeholder="que-can-la-gi"
              />
            </div>
            {bai?.publicSlug && du.slug !== bai.publicSlug && (
              <span className="goi-y">URL đang public là /bai-viet/{bai.publicSlug} — đổi sẽ có hiệu lực khi Publish lại (URL cũ tự 301).</span>
            )}
          </label>

          <label>
            Mô tả (meta description)
            <textarea rows={3} value={du.description} onChange={(e) => capNhat("description", e.target.value)} />
            <span className={du.description.length > GIOI_HAN.moTaToiDa ? "dem vuot" : "dem"}>
              {du.description.length}/{GIOI_HAN.moTaToiDa}
            </span>
          </label>
          {goiY.length > 0 && (
            <ul className="goi-y">
              {goiY.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          )}

          <div className="hang">
            <label>
              Loại bài
              <select value={du.type} onChange={(e) => capNhat("type", e.target.value as ArticleInput["type"])}>
                {LOAI_BAI.map((l) => (
                  <option key={l} value={l}>
                    {NHAN_LOAI_BAI[l]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tác giả
              <input value={du.authorName} onChange={(e) => capNhat("authorName", e.target.value)} />
            </label>
          </div>

          <fieldset className="anh-bia">
            <legend>Ảnh bìa (tuỳ chọn — dùng làm ảnh chia sẻ mạng xã hội)</legend>
            <div className="hang">
              <input
                value={du.coverImage ?? ""}
                onChange={(e) => capNhat("coverImage", e.target.value || null)}
                placeholder="https://… hoặc tải ảnh lên"
              />
              <label className="nut nho">
                {dangUpload ? "Đang tải…" : "Tải ảnh lên"}
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={dangUpload}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    const url = await uploadAnh(file);
                    if (url) capNhat("coverImage", url);
                  }}
                />
              </label>
            </div>
            {du.coverImage && (
              <input
                value={du.coverImageAlt ?? ""}
                onChange={(e) => capNhat("coverImageAlt", e.target.value || null)}
                placeholder="Mô tả ảnh (alt text) — bắt buộc khi có ảnh bìa"
              />
            )}
          </fieldset>

          <label className="o-markdown">
            Nội dung (Markdown — tiêu đề bài là H1, trong bài bắt đầu từ ##)
            <ThanhCongCuMarkdown textareaRef={textareaRef} onUploadAnh={uploadAnh} dangUpload={dangUpload} />
            <textarea
              ref={textareaRef}
              rows={24}
              value={du.markdown}
              onChange={(e) => capNhat("markdown", e.target.value)}
              spellCheck={false}
            />
          </label>
        </form>

        <KhungXemTruoc id={idBai} du={du} publicOrigin={publicOrigin} />
      </div>

      <div className="thanh-hanh-dong">
        <div className="nhom">
          <button type="button" className="nut" onClick={() => void luu()} disabled={khoa || (!!bai && !coThayDoi)}>
            {dangChay === "Đang lưu…" ? dangChay : bai && bai.status !== "draft" ? "Lưu" : "Lưu nháp"}
          </button>
          <button type="button" className="nut chinh" onClick={publish} disabled={khoa}>
            {dangChay === "Đang publish…" ? dangChay : daPublish ? "Publish lại" : bai?.status === "scheduled" ? "Publish ngay" : "Publish"}
          </button>
          {dangChay && dangChay !== "Đang lưu…" && dangChay !== "Đang publish…" && <span className="mo">{dangChay}</span>}
          {coThayDoi && !dangChay && <span className="mo">Có thay đổi chưa lưu</span>}
        </div>
        <div className="nhom">
          {!daPublish && bai?.status !== "scheduled" && (
            <>
              <input
                type="datetime-local"
                value={gioHen}
                onChange={(e) => setGioHen(e.target.value)}
                aria-label="Giờ hẹn publish (giờ Việt Nam)"
              />
              <button type="button" className="nut" onClick={henGio} disabled={khoa}>
                Hẹn giờ
              </button>
            </>
          )}
          {bai?.status === "scheduled" && (
            <button type="button" className="nut" onClick={() => void huyHenGio()} disabled={khoa}>
              Huỷ hẹn giờ
            </button>
          )}
          {daPublish && (
            <button type="button" className="nut nguy-hiem-vien" onClick={goBai} disabled={khoa}>
              Gỡ bài
            </button>
          )}
          {bai && (
            <button type="button" className="nut nguy-hiem-vien" onClick={xoa} disabled={khoa}>
              Xoá
            </button>
          )}
        </div>
      </div>

      {xacNhan && <HopXacNhan yeuCau={xacNhan} onDong={() => setXacNhan(null)} />}
    </div>
  );
}
