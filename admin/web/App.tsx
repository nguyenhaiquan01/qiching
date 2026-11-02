import { createContext, useContext, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes } from "react-router";
import { apiAdmin } from "./api";
import DanhSachBaiViet from "./pages/DanhSachBaiViet";
import SoanBaiViet from "./pages/SoanBaiViet";

interface PhienLamViec {
  email: string;
  environment: string;
  /** Origin trang public của môi trường này, ví dụ `https://uat.qiching.org`. */
  publicOrigin: string;
}

const NguCanhPhien = createContext<PhienLamViec | null>(null);

export function usePhien(): PhienLamViec {
  const phien = useContext(NguCanhPhien);
  if (!phien) throw new Error("usePhien phải nằm trong NguCanhPhien");
  return phien;
}

export default function App() {
  const [phien, setPhien] = useState<PhienLamViec | null>(null);
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    apiAdmin.me().then(setPhien, (e: Error) => setLoi(e.message));
  }, []);

  if (loi) return <p className="thong-bao loi khung-giua">{loi}</p>;
  if (!phien) return <p className="khung-giua mo">Đang tải…</p>;

  return (
    <NguCanhPhien.Provider value={phien}>
      <header className="thanh-tren">
        <Link to="/bai-viet" className="ten-app">
          QIChing Admin
        </Link>
        {phien.environment !== "production" && <span className="nhan-moi-truong">{phien.environment.toUpperCase()}</span>}
        <nav>
          <Link to="/bai-viet">Bài viết</Link>
          <a href={phien.publicOrigin} target="_blank" rel="noreferrer">
            Xem site ↗
          </a>
        </nav>
        <span className="email">{phien.email}</span>
      </header>
      <main className="noi-dung-chinh">
        <Routes>
          <Route path="/" element={<Navigate to="/bai-viet" replace />} />
          <Route path="/bai-viet" element={<DanhSachBaiViet />} />
          {/* Cùng một instance cho "moi" và ":id": tạo bài xong URL đổi sang id mà không dựng
              lại component (giữ thông báo, trạng thái đang publish). */}
          <Route path="/bai-viet/moi" element={<SoanBaiViet />} />
          <Route path="/bai-viet/:id" element={<SoanBaiViet />} />
          <Route path="*" element={<p>Không có trang này. <Link to="/bai-viet">Về danh sách bài viết</Link></p>} />
        </Routes>
      </main>
    </NguCanhPhien.Provider>
  );
}
