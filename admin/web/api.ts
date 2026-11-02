import type { ApiError, Article, ArticleInput, ArticleSummary } from "../shared/types";

/** Lỗi từ API — giữ nguyên `details` (danh sách lỗi validate) và body (vd. bản hiện tại khi 409). */
export class LoiGoiApi extends Error {
  readonly status: number;
  readonly details: string[];
  readonly body: ApiError & Record<string, unknown>;

  constructor(status: number, body: ApiError & Record<string, unknown>) {
    super(body.error);
    this.status = status;
    this.details = body.details ?? [];
    this.body = body;
  }
}

async function goi<T>(duongDan: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(duongDan, { credentials: "same-origin", ...init });
  } catch {
    // Khi phiên Access hết hạn, Access chuyển hướng sang trang đăng nhập ở domain khác → fetch
    // báo lỗi mạng giống hệt mất kết nối, nên không phân biệt được hai trường hợp.
    throw new LoiGoiApi(0, {
      error: "Không gọi được máy chủ (mất mạng hoặc phiên đăng nhập hết hạn — thử tải lại trang). Nội dung đang soạn vẫn được giữ trên máy này.",
    });
  }
  // Phiên Access hết hạn: Access trả trang đăng nhập (HTML) hoặc chuyển hướng thay vì JSON.
  const laJson = res.headers.get("Content-Type")?.includes("application/json");
  if (!laJson) {
    throw new LoiGoiApi(res.status || 401, { error: "Phiên đăng nhập đã hết hạn. Tải lại trang để đăng nhập lại." });
  }
  const body = await res.json();
  if (!res.ok) throw new LoiGoiApi(res.status, body as ApiError & Record<string, unknown>);
  return body as T;
}

const guiJson = (method: string, data?: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json", ...headers },
  body: data === undefined ? undefined : JSON.stringify(data),
});

type KetQuaBai = { article: Article };

export const apiAdmin = {
  me: () => goi<{ email: string; environment: string; publicOrigin: string }>("/api/me"),
  danhSach: () => goi<{ articles: ArticleSummary[] }>("/api/articles"),
  lay: (id: string) => goi<KetQuaBai>(`/api/articles/${id}`),
  tao: (du: ArticleInput) => goi<KetQuaBai>("/api/articles", guiJson("POST", du)),
  luu: (id: string, du: ArticleInput, revision: number) =>
    goi<KetQuaBai>(`/api/articles/${id}`, guiJson("PUT", du, { "If-Match": String(revision) })),
  xoa: (id: string) => goi<{ ok: true }>(`/api/articles/${id}`, { method: "DELETE" }),
  publish: (id: string) => goi<KetQuaBai>(`/api/articles/${id}/publish`, { method: "POST" }),
  goBai: (id: string) => goi<KetQuaBai>(`/api/articles/${id}/unpublish`, { method: "POST" }),
  henGio: (id: string, scheduledAt: string) =>
    goi<KetQuaBai>(`/api/articles/${id}/schedule`, guiJson("POST", { scheduledAt })),
  huyHenGio: (id: string) => goi<KetQuaBai>(`/api/articles/${id}/unschedule`, { method: "POST" }),
  xemTruoc: (id: string | null, du: ArticleInput) =>
    goi<{ html: string }>("/api/preview", guiJson("POST", { id, article: du })),
  uploadAnh: (file: File, articleId: string | null) => {
    const form = new FormData();
    form.set("file", file);
    if (articleId) form.set("articleId", articleId);
    return goi<{ url: string }>("/api/media", { method: "POST", body: form });
  },
};
