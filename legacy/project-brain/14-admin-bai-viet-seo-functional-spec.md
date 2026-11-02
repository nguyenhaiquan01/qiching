# 14 — Admin QIChing: Bài viết SEO (Functional Spec)

> Trạng thái: **ĐÃ CODE + ĐÃ DEPLOY UAT** (2026-11-02) · **UAT ĐÃ NGHIỆM THU** (2026-11-03): Cloudflare Access bật, E2E 16/16 PASS trên `admin-uat.qiching.org`. Production chưa deploy.
> Thiết kế kỹ thuật + tech stack: [`15-admin-bai-viet-seo-design-tech-spec.md`](15-admin-bai-viet-seo-design-tech-spec.md).
> Bối cảnh/yêu cầu gốc: [`12-QICHING_ADMIN_ARTICLES_PROMPT.md`](12-QICHING_ADMIN_ARTICLES_PROMPT.md).
> Mô hình tham chiếu: chức năng "Bài viết SEO" của Web Admin Thở Đi Con
> (`phapthoaithiensuthichnhathanh/project-brain/web-admin/web-admin-seo-article-publisher-spec.md`,
> code ở `phapthoaithiensuthichnhathanh/web-admin/worker/src/handlers/articles.ts`).

---

## 0. Quyết định nền tảng (đóng câu hỏi mở ở mục 0 của file 12)

File 12 yêu cầu chọn giữa **Option A** (CMS động: backend + storage + auth) và **Option B**
(content-as-code: viết Markdown trong repo → build → deploy). Đến nay mới có phần tự động hoá
deploy UAT khi push (`.github/workflows/deploy-uat.yml`), chưa có tooling soạn bài nào.

**Chủ sở hữu đã chọn: publish bài trực tiếp từ Admin, không qua git/build** → đi theo
**Option A**, cụ thể là sao chép mô hình đã chạy thật ở Thở Đi Con:

- Admin lưu Markdown + metadata vào **Cloudflare R2**.
- Bấm **Publish** → Worker render ra **file HTML tĩnh hoàn chỉnh** (đủ title/meta/canonical/OG/JSON-LD)
  và ghi vào R2.
- Public URL `qiching.org/bai-viet/*` do **Worker** phục vụ từ R2, đi trước Cloudflare Pages.

Hệ quả cần chấp nhận (khác với hiện trạng "$0-infra, không backend") — **chủ sở hữu đã đồng ý
2026-11-02**:

| Hạng mục | Thay đổi |
|---|---|
| Hạ tầng | Thêm 1 Worker + 1 R2 bucket mỗi môi trường (UAT, prod). Nằm trong Free tier ở quy mô hiện tại. |
| Auth | Thêm Cloudflare Access (Google login, allowlist email) cho `admin.qiching.org`. |
| Site chính | **Không đổi** cách build/prerender/deploy. Bài viết sống ở một namespace URL riêng, không đi qua `prerender.mjs`. |
| Vận hành | Có thêm thứ cần giữ an toàn: secret, bucket, log. |

Site chính (`src/`, `scripts/prerender.mjs`, Cloudflare Pages) vẫn là "content-as-code" như cũ —
hai hệ thống sống song song, chia ranh giới theo URL prefix `/bai-viet`.

---

## 1. Mục tiêu

1. Admin tạo / sửa / preview / publish / publish lại / gỡ / xoá bài viết dạng Markdown **mà không
   cần commit, build hay deploy lại qiching.org**.
2. Bài đã publish là **HTML thật** (nội dung có sẵn trong HTML trả về, không cần JS) để Google
   crawl tốt — đúng chuẩn SEO đã đặt ra ở `10-ke-hoach-seo.md` (canonical, 404 thật, sitemap).
3. Bài viết **trông như một phần của qiching.org** (cùng font EB Garamond, bảng màu, header điều
   hướng về các công cụ) chứ không phải một blog tách rời.
4. Một hệ thống Article duy nhất cho mọi loại nội dung (nghiên cứu, SEO, hướng dẫn) — đúng mục 22
   của file 12, không dựng nhiều hệ thống song song.

## 2. Phạm vi

### 2.1 Có trong MVP (V1)

Giống Thở Đi Con, cộng các điểm điều chỉnh cho QIChing (đánh dấu ★):

- Danh sách bài (draft + scheduled + published), tìm theo title/slug, lọc theo status / loại bài.
- Tạo bài, sửa bài, **Lưu nháp**.
- **Preview** HTML y hệt bản sẽ publish.
- **Publish**, **Publish lại** (sau khi sửa bài đã published), **Gỡ bài** (unpublish).
- **Hẹn giờ publish** / huỷ hẹn giờ (cron mỗi 5 phút).
- **Xoá** bài (luôn backup trước, luôn có hộp xác nhận).
- Upload ảnh (cover + ảnh trong bài) lên R2.
- SEO fields: title, slug, meta description, loại bài, cover/OG image, canonical (tự sinh).
- ★ **Lịch sử slug + 301**: đổi slug bài đã published thì slug cũ tự redirect 301 sang slug mới
  (spec TDC có ghi `oldSlugs` nhưng code TDC chưa làm — QIChing làm từ V1 vì mục 40 file 12 và
  SEO plan coi ổn định URL là ưu tiên cao).
- ★ **Chống ghi đè lẫn nhau** (optimistic locking): hai tab cùng sửa một bài thì tab lưu sau nhận
  lỗi "bài đã bị sửa ở nơi khác" thay vì âm thầm ghi đè.
- ★ **Giữ nội dung chưa lưu** trong trình duyệt khi lưu thất bại / đóng tab nhầm (mục 34 file 12).
- ★ Markdown đầy đủ hơn TDC: danh sách có số, H2–H4, bảng, link nội bộ cùng tab (TDC chỉ nhận link
  `https://` và mở tab mới mọi link — bất lợi cho internal linking).
- Trang mục lục `/bai-viet` liệt kê bài đã publish.
- Sitemap riêng cho bài viết, `noindex` tự động ở UAT.
- Log hành động (ai làm gì, lúc nào).

### 2.2 Không nằm trong V1

- Rich-text/WYSIWYG editor (V1 dùng textarea Markdown + preview).
- Nhiều vai trò (EDITOR/ADMIN), quy trình duyệt nhiều bước — V1 chỉ một vai trò "admin" qua
  allowlist email.
- Version history/rollback theo từng bài trên UI (backup vẫn được ghi vào R2, khôi phục thủ công).
- Migrate 6 bài `/huong-dan/*` hiện có sang Article (xem mục 9).
- Gợi ý ảnh Pexels, AI viết bài, related articles tự động, tìm kiếm public, đa ngôn ngữ.
- Tự submit Google Search Console / purge cache tự động.

## 3. Người dùng & quyền

| Vai trò | Ai | Quyền |
|---|---|---|
| Admin | Email nằm trong allowlist của Cloudflare Access | Toàn quyền: tạo, sửa, preview, publish, gỡ, hẹn giờ, xoá, upload ảnh |
| Khách / Googlebot | Bất kỳ ai | Chỉ đọc HTML đã publish, `/bai-viet`, sitemap bài viết |

Người chưa đăng nhập vào `admin.qiching.org` bị Cloudflare Access chặn **trước khi** request tới
Worker. Admin không bao giờ được index (`noindex` + Access).

## 4. Mô hình bài viết

### 4.1 Trạng thái

```text
          Lưu nháp            Publish                 Gỡ bài
  (mới) ───────────▶ DRAFT ───────────────▶ PUBLISHED ────────▶ DRAFT
                      │  ▲                     │  ▲
           Hẹn giờ    │  │ Huỷ hẹn giờ          │  └─ Publish lại (sau khi sửa)
                      ▼  │                     │
                   SCHEDULED ── cron đến giờ ──┘
```

- `draft` — không có HTML public, không trong sitemap.
- `scheduled` — đã qua validate publish, chờ cron; vẫn chưa public.
- `published` — có HTML public, có trong sitemap.
- "Preview" là **hành động**, không phải trạng thái (đúng mục 4 file 12).
- Sửa bài `published` rồi **Lưu** chỉ cập nhật bản nguồn; HTML public **giữ nguyên** cho đến khi
  bấm **Publish lại**. UI phải hiện rõ nhãn "Có thay đổi chưa publish" khi `updatedAt > lastRenderedAt`.

### 4.2 Trường dữ liệu

| Trường | Bắt buộc khi Lưu nháp | Bắt buộc khi Publish | Ghi chú |
|---|---|---|---|
| `title` | ✅ | ✅ ≤ 70 ký tự | Là H1 của trang |
| `slug` | tự sinh từ title nếu trống | ✅ `^[a-z0-9]+(?:-[a-z0-9]+)*$`, duy nhất | Bỏ dấu tiếng Việt cùng quy tắc `boDau()` ở `src/ui/duongDan.ts` |
| `description` | — | ✅ ≤ 170 ký tự (khuyến nghị 120–160) | meta description + OG |
| `type` | mặc định `seo` | ✅ | `research` · `seo` · `guide` · `other` (mục 22 file 12) |
| `markdown` | — | ✅ render ra nội dung không rỗng | Không chứa H1 (H1 tự động là title) |
| `coverImage` | — | — | URL ảnh; trống thì OG dùng `og-image.png` của site |
| `coverImageAlt` | — | ✅ nếu có cover | Alt text (SEO + accessibility, mục 41 file 12) |
| `authorName` | mặc định "QIChing" | ✅ | Không bịa tác giả (mục 37 file 12) |
| `scheduledAt` | — | — | Chỉ khi `scheduled` |
| `oldSlugs` | hệ thống tự ghi | — | Slug cũ đã từng public → 301 |
| `createdAt` / `updatedAt` / `publishedAt` / `lastRenderedAt` | hệ thống | hệ thống | UTC ISO; hiển thị `dd/MM/yyyy HH:mm` giờ Việt Nam |

Khác TDC: **lưu nháp được phép thiếu nội dung** (mục 29–30 file 12: "Draft may be incomplete").
TDC hiện bắt buộc đủ mọi trường kể cả khi lưu nháp.

## 5. Màn hình Admin

Domain: `admin.qiching.org` (UAT: `admin-uat.qiching.org`).

### 5.1 `/bai-viet` — Danh sách

Bảng (sắp xếp mặc định: `updatedAt` mới nhất trước):

| Tiêu đề | Slug | Loại | Trạng thái | Cập nhật | Publish lúc | Hành động |
|---|---|---|---|---|---|---|

- Badge trạng thái: Nháp (xám) · Hẹn giờ (vàng, kèm giờ) · Đã publish (xanh) · Đã publish + "Có
  thay đổi chưa publish" (xanh viền cam).
- Hành động theo trạng thái: **Sửa** · **Xem bài** (mở URL public tab mới, chỉ khi published).
  Các hành động có hệ quả (publish/gỡ/xoá) làm trong trang sửa, không đặt ở bảng — tránh bấm nhầm.
- Bộ lọc: ô tìm (title/slug), trạng thái, loại bài.
- Nút **+ Bài mới**.

### 5.2 `/bai-viet/moi` và `/bai-viet/:id` — Soạn bài

Desktop 2 cột:

```text
┌──────────────────────────────────┬──────────────────────────────────┐
│ Tiêu đề                          │ [Xem trước] [Snippet Google]     │
│ Slug  (qiching.org/bai-viet/…)   │                                  │
│ Mô tả (đếm ký tự 0/160)          │   iframe preview (HTML thật)     │
│ Loại bài ▾   Tác giả             │                                  │
│ Ảnh bìa [Upload] + Alt           │                                  │
│ ─ Markdown ───────────────────── │                                  │
│ [toolbar: H2 H3 B I link ảnh]    │                                  │
│ textarea                         │                                  │
└──────────────────────────────────┴──────────────────────────────────┘
 Thanh hành động cố định đáy:
 [Lưu nháp]  [Publish]            ……            [Hẹn giờ ▾]  [Gỡ bài]  [Xoá]
```

Mobile: 1 cột, preview là tab riêng.

Nút theo trạng thái (động từ mô tả đúng chuyển trạng thái — mục 32 file 12):

| Trạng thái | Nút chính | Nút phụ | Nút nguy hiểm (tách xa, màu đỏ) |
|---|---|---|---|
| Bài mới / draft | **Lưu nháp**, **Publish** | Hẹn giờ | Xoá |
| scheduled | **Lưu**, **Publish ngay** | Huỷ hẹn giờ | Xoá |
| published | **Lưu**, **Publish lại** | Xem bài | Gỡ bài, Xoá |

Xác nhận (mục 33 file 12) — **chỉ** cho:
- Gỡ bài: "URL qiching.org/bai-viet/{slug} sẽ trả 404 và bị gỡ khỏi sitemap."
- Xoá: "Không hoàn tác được trên giao diện (bản backup vẫn được giữ trong R2)."
- Đổi slug của bài đã published: "URL cũ sẽ chuyển hướng 301 sang URL mới."

Trạng thái nút khi đang chạy: "Đang lưu…", "Đang publish…", khoá nút để không gửi trùng.

Lỗi validate khi publish: liệt kê tất cả lỗi một lần, **không mất nội dung đang soạn**:

```text
Chưa publish được bài:
• Mô tả (meta description) đang trống
• Slug "que-can" đã được bài "Quẻ Càn là gì?" sử dụng
```

### 5.3 Snippet Google

```text
Quẻ Càn là gì? Ý nghĩa quẻ Thuần Càn trong Kinh Dịch
https://qiching.org/bai-viet/que-can-la-gi
Tìm hiểu quẻ Thuần Càn: hình quẻ, Thoán từ, Hào từ và cách…
```

Gợi ý: title 30–60 ký tự, description 120–160 ký tự (cảnh báo vàng, không chặn).

## 6. Trang public

| URL | Nội dung | Ghi chú |
|---|---|---|
| `/bai-viet` | Mục lục bài đã publish, mới nhất trước, mỗi bài có nhãn loại | Indexable |
| `/bai-viet/{slug}` | Bài viết | Indexable. **Không có dấu `/` cuối** — cùng quy ước với `/huong-dan/nap-giap`, `/64-que/1-thuan-can` |
| `/bai-viet/{slug}/` | 301 → không có `/` cuối | |
| `/bai-viet/{slug-cũ}` | 301 → slug hiện tại | Từ `oldSlugs` |
| `/bai-viet/{không tồn tại}` | **HTTP 404** + trang 404 cùng giao diện | Không rơi về SPA |
| `/bai-viet/sitemap.xml` | Sitemap bài viết | Khai thêm trong `public/robots.txt` |
| `/bai-viet/media/...` | Ảnh đã upload | Cache dài hạn |

Mỗi trang bài viết gồm: header điều hướng giống site (logo QIChing + Xem quẻ · 64 quẻ · Tìm ngày tốt
· Hướng dẫn · Bài viết), H1, ngày đăng/cập nhật, ảnh bìa, nội dung, footer có liên kết về công cụ
gieo quẻ. HTML ngữ nghĩa `<article><header><h1>`… (mục 36 file 12), JSON-LD `Article` (mục 37),
canonical tuyệt đối về `https://qiching.org/bai-viet/{slug}` (mục 40).

Ở **UAT**, mọi response của `/bai-viet/*` có `X-Robots-Tag: noindex, nofollow` — giống chính sách
`public/_headers` hiện tại (Worker response **không** đi qua `_headers` của Pages nên Worker phải tự
gắn header này).

## 7. Hẹn giờ publish

- Chỉ hẹn giờ được bài chưa published; `scheduledAt` phải ở tương lai; phải qua validate publish.
- Cron chạy mỗi 5 phút, publish mọi bài `scheduled` có `scheduledAt <= now`. Log actor
  `scheduled-cron`.
- Lỗi khi auto-publish (ví dụ slug bị trùng do bài khác publish trước): bài giữ `scheduled`, ghi
  `lastError`, hiện badge đỏ trong danh sách.
- Người dùng nhập giờ theo giờ Việt Nam (UTC+7); lưu UTC.

## 8. Tiêu chí nghiệm thu

### Admin
- AC01 Chưa đăng nhập vào `admin.qiching.org` → bị Cloudflare Access chặn; gọi thẳng API Worker
  không kèm JWT Access hợp lệ → 401.
- AC02 Lưu nháp chỉ với title, markdown trống → thành công.
- AC03 Publish bài thiếu description → báo lỗi liệt kê đủ, nội dung trong editor còn nguyên.
- AC04 Publish bài hợp lệ → trong ≤ 5 phút `https://qiching.org/bai-viet/{slug}` trả 200.
- AC05 Sửa bài published + Lưu → URL public vẫn là bản cũ; Publish lại → bản mới.
- AC06 Hai tab cùng sửa một bài: tab lưu sau nhận 409 "bài đã bị sửa ở nơi khác", nội dung tab đó không mất.
- AC07 Đổi slug bài published + Publish lại → slug cũ 301 sang slug mới; sitemap chỉ có slug mới.
- AC08 Gỡ bài → URL trả 404, biến mất khỏi `/bai-viet` và sitemap.
- AC09 Xoá bài → có bản backup trong R2; nếu đang published thì URL trả 404.
- AC10 Hẹn giờ 10 phút tới → sau ≤ 15 phút bài tự lên, status `published`.
- AC11 Trùng slug với bài khác → 409, báo tên bài đang dùng slug đó.

### Public SEO
- AC20 `view-source` bài đã publish có sẵn toàn bộ nội dung, `<title>`, meta description,
  canonical tuyệt đối, OG, JSON-LD `Article` hợp lệ (Rich Results Test).
- AC21 Chỉ có đúng một `<h1>`; `#` trong Markdown bị hạ xuống `<h2>`.
- AC22 `<script>`, `onclick=`, `javascript:` trong Markdown không xuất hiện ở output.
- AC23 `/bai-viet/sitemap.xml` chỉ chứa bài published; `/robots.txt` khai báo nó.
- AC24 UAT: header `X-Robots-Tag: noindex` có mặt trên mọi URL `/bai-viet/*`.

### Không hồi quy
- AC30 Mọi route hiện có của qiching.org (`/`, `/64-que/*`, `/huong-dan/*`, `/sitemap.xml`, `404.html`)
  hoạt động y như trước; `npm run build` của site chính không đổi output.
- AC31 Không route nào trong `DANH_SACH_DUONG_DAN` bắt đầu bằng `/bai-viet` (có test chặn).

## 9. Bài `/huong-dan/*` cũ — ĐÃ CHUYỂN sang Bài viết (2026-11-03)

Quyết định ban đầu (2026-11-02) là giữ 6 bài ở dạng React component. Ngày 2026-11-03 chủ sở hữu
đổi ý:

- 6 bài được nhập vào Bài viết (loại `guide`, ngày đăng 03/10/2026) từ bản Markdown gốc ở
  `legacy/project-brain/drafts-huong-dan/`; link chéo giữa các bài trỏ `/bai-viet/<slug>`.
- Mục "Hướng dẫn" bị bỏ khỏi menu site; 7 trang React (`HuongDan*.tsx`) và route `/huong-dan/*`
  bị xoá. `public/_redirects` chuyển 301 `/huong-dan/*` → `/bai-viet/<slug>` tương ứng.
- Đánh đổi đã chấp nhận: Markdown không có hình quẻ render bằng component (`HinhQue`) hay tooltip
  thuật ngữ (`ThuatNgu`) như bản React.
- Nội dung vẫn là BẢN NHÁP chưa qua domain review (G2) — cần duyệt trước khi lên production.

## 10. Lộ trình

| Phase | Nội dung |
|---|---|
| **1 — MVP** | Toàn bộ mục 2.1, chỉ UAT. Viết 2–3 bài thật trên UAT để kiểm. |
| **1.1 — Lên production** | Checklist mục 10 file 15, khai sitemap trong Search Console, thêm mục "Bài viết" vào menu site chính. |
| **2 — Polish** | Shortcode nội bộ (`[[que:1]]` → link + hình quẻ), live preview phía client, rollback từ backup trên UI, purge cache sau publish, gợi ý ảnh, vai trò EDITOR. |
