/**
 * Mô hình dữ liệu bài viết — dùng chung cho Worker và SPA admin.
 * Xem `legacy/project-brain/15-admin-bai-viet-seo-design-tech-spec.md` mục 4.
 */

export const TRANG_THAI_BAI = ["draft", "scheduled", "published"] as const;
export type ArticleStatus = (typeof TRANG_THAI_BAI)[number];

/** Một hệ thống Article cho mọi loại nội dung — mục 22 file 12, không dựng hệ thống riêng cho từng loại. */
// Thứ tự = thứ tự chip lọc ở trang `/bai-viet` và ô chọn trong admin.
export const LOAI_BAI = ["intro", "guide", "seo", "research", "other"] as const;
export type ArticleType = (typeof LOAI_BAI)[number];

export const NHAN_LOAI_BAI: Record<ArticleType, string> = {
  intro: "Nhập môn",
  research: "Nghiên cứu",
  seo: "Kiến thức",
  guide: "Hướng dẫn",
  other: "Khác",
};

export const TAC_GIA_MAC_DINH = "QIChing";

export interface Article {
  /** ULID có tiền tố, ví dụ `art_01J…`. */
  id: string;
  /** Tăng 1 mỗi lần ghi — optimistic locking qua `If-Match`. */
  revision: number;
  status: ArticleStatus;
  type: ArticleType;
  title: string;
  slug: string;
  /** Slug đang public thật (null khi chưa publish). Khác `slug` khi admin đã đổi slug bài
   * published nhưng chưa bấm Publish lại — URL cũ vẫn sống tới lúc đó. */
  publicSlug: string | null;
  /** Các slug từng public, đang 301 về `publicSlug`. */
  oldSlugs: string[];
  description: string;
  markdown: string;
  coverImage: string | null;
  coverImageAlt: string | null;
  authorName: string;
  scheduledAt: string | null;
  /** Lỗi gần nhất khi cron tự publish — bài vẫn giữ `scheduled`. */
  lastError: string | null;
  /** Mọi mốc thời gian là UTC ISO 8601. */
  createdAt: string;
  updatedAt: string;
  /** Lần publish ĐẦU TIÊN — giữ nguyên khi publish lại. */
  publishedAt: string | null;
  lastRenderedAt: string | null;
  createdBy: string;
  updatedBy: string;
}

/** Phần admin được sửa trực tiếp; còn lại do server quản lý. */
export type ArticleInput = Pick<
  Article,
  "type" | "title" | "slug" | "description" | "markdown" | "coverImage" | "coverImageAlt" | "authorName"
>;

/** Một dòng ở trang danh sách — đọc từ `customMetadata` của R2, không cần tải nội dung bài. */
export interface ArticleSummary {
  id: string;
  title: string;
  slug: string;
  status: ArticleStatus;
  type: ArticleType;
  updatedAt: string;
  publishedAt: string | null;
  scheduledAt: string | null;
  /** Bài published có thay đổi chưa được publish lại (`updatedAt > lastRenderedAt`). */
  dirty: boolean;
  lastError: string | null;
}

export interface ApiError {
  error: string;
  details?: string[];
}
