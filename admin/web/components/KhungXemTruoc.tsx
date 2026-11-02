import { useEffect, useState } from "react";
import type { ArticleInput } from "../../shared/types";
import { apiAdmin } from "../api";

/**
 * Xem trước HTML y hệt bản publish (server render bằng đúng hàm publish dùng) + snippet Google.
 * iframe `sandbox="allow-same-origin"` và KHÔNG `allow-scripts`: không script, không form, không
 * điều hướng trang cha. Cần cùng origin để request font mang cookie Access — origin `null` thì Access
 * chuyển hướng `/fonts/*` sang trang login và xem trước rơi về font dự phòng. Tuyệt đối không thêm
 * `allow-scripts` cạnh `allow-same-origin`: hai cờ đó cùng lúc thì iframe gỡ được sandbox của chính nó.
 */
export function KhungXemTruoc({ id, du, publicOrigin }: { id: string | null; du: ArticleInput; publicOrigin: string }) {
  const [tab, setTab] = useState<"trang" | "snippet">("trang");
  const [html, setHtml] = useState("");
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== "trang") return;
    let huy = false;
    const hen = setTimeout(() => {
      apiAdmin.xemTruoc(id, du).then(
        (r) => {
          if (huy) return;
          setHtml(r.html);
          setLoi(null);
        },
        (e: Error) => !huy && setLoi(e.message),
      );
    }, 800);
    return () => {
      huy = true;
      clearTimeout(hen);
    };
  }, [id, du, tab]);

  const host = publicOrigin.replace(/^https?:\/\//, "");

  return (
    <section className="khung-xem-truoc">
      <div className="tab" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "trang"} onClick={() => setTab("trang")}>
          Xem trước
        </button>
        <button type="button" role="tab" aria-selected={tab === "snippet"} onClick={() => setTab("snippet")}>
          Snippet Google
        </button>
      </div>
      {tab === "trang" ? (
        <>
          {loi && <p className="thong-bao loi">{loi}</p>}
          <iframe title="Xem trước bài viết" sandbox="allow-same-origin" srcDoc={html} className="iframe-xem-truoc" />
        </>
      ) : (
        <div className="snippet">
          <div className="snippet-url">
            {host} › bai-viet › {du.slug || "…"}
          </div>
          <div className="snippet-tieu-de">{du.title ? `${du.title} | QIChing` : "(chưa có tiêu đề)"}</div>
          <div className="snippet-mo-ta">{du.description || "(chưa có mô tả — Google sẽ tự trích một đoạn trong bài)"}</div>
        </div>
      )}
    </section>
  );
}
