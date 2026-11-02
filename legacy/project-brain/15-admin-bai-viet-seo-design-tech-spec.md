# 15 — Admin QIChing: Bài viết SEO (Design & Tech Spec)

> Trạng thái: **ĐÃ CODE + ĐÃ DEPLOY UAT** (2026-11-02) · **UAT ĐÃ NGHIỆM THU** (2026-11-03): Access bật, E2E 16/16 PASS. Production chưa deploy. Xem mục 15 cho các điểm triển khai khác bản nháp. Đọc chức năng ở
> [`14-admin-bai-viet-seo-functional-spec.md`](14-admin-bai-viet-seo-functional-spec.md) trước.
> Code tham chiếu: `phapthoaithiensuthichnhathanh/web-admin/` (Thở Đi Con, viết tắt **TDC**).

---

## 1. Tech stack

| Tầng | Chọn | Phiên bản | Lý do |
|---|---|---|---|
| Runtime backend | **Cloudflare Workers** (TypeScript) | wrangler `^4.127` (cùng bản site chính) | Giống TDC; cùng tài khoản Cloudflare + zone `qiching.org`; Free tier đủ |
| Storage | **Cloudflare R2** | — | Giống TDC; lưu cả nguồn (JSON) lẫn HTML đã render. Không cần SQL ở quy mô vài trăm bài |
| Lịch | **Workers Cron Triggers** `*/5 * * * *` | — | Hẹn giờ publish, giống TDC |
| Admin UI | **Vite + React 19 + react-router 8** (SPA) | cùng bản `package.json` site chính | **Khác TDC** (Next.js 15 + next-on-pages). Lý do ở 1.1 |
| Hosting Admin UI | **Workers Static Assets** (cùng Worker với API) | — | Một đơn vị deploy; API và UI cùng origin → không CORS, không proxy |
| Auth | **Cloudflare Access** (Google IdP, allowlist email) + Worker **verify JWT** bằng `jose` | `jose` v5+ | **Khác TDC** (NextAuth + `X-Admin-Key` + decode JWT không verify). Lý do ở 1.1 |
| Markdown | **`marked`** + renderer tự viết (chặn raw HTML, allowlist URL) | pin exact khi cài | Thay parser tự viết của TDC (thiếu `ol`, H4, bảng, link nội bộ) |
| Styling Admin | CSS thuần + token của site chính | — | Không thêm Tailwind; admin là tool nội bộ, ít màn hình |
| Test | **Vitest 4** + `@cloudflare/vitest-pool-workers` | — | Cùng test runner site chính; pool-workers chạy handler thật với R2 giả lập (Miniflare) |
| Lint | `oxlint` | cùng bản site chính | |
| CI/CD | GitHub Actions + `cloudflare/wrangler-action@v3` | — | Cùng secrets `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` đang dùng |

Không thêm: database (D1/Postgres), ORM, Next.js, NextAuth, Tailwind, sanitizer DOM (DOMPurify).

### 1.1 Chỗ cố ý làm khác TDC

| TDC | QIChing | Vì sao |
|---|---|---|
| Next.js 15 trên `@cloudflare/next-on-pages` + Pages Function proxy sang Worker | Vite SPA phục vụ từ chính Worker | `next-on-pages` đã ngừng phát triển (Cloudflare chuyển sang OpenNext). Site chính đã là Vite + React 19 → một stack, một kiểu build. Bỏ được tầng proxy |
| NextAuth Google + whitelist trong env + `X-Admin-Key` dùng chung | Cloudflare Access + verify chữ ký JWT ở Worker | TDC: ai có `ADMIN_API_SECRET` là gọi được API; `getActorEmail` đọc `X-Actor-Email` do client tự khai. QIChing: danh tính lấy từ JWT đã verify, không có shared secret nào để lộ |
| Parser Markdown tự viết | `marked` với renderer kiểm soát | Thiếu `ol`/H4/bảng; mọi link bị ép `target=_blank` và chỉ nhận `https://` → không link nội bộ được |
| Bắt buộc đủ field cả khi lưu nháp | Nháp được phép thiếu | Mục 29–30 file 12 |
| Không có optimistic locking | `If-Match` theo `revision` | Tránh mất bài khi mở 2 tab |
| `oldSlugs` có trong spec nhưng chưa code | Có từ V1 | Ổn định URL |
| `listArticles` = list + GET từng file | list với `customMetadata`, chỉ GET khi cần nội dung | Danh sách không tốn N request R2 |
| Public URL có `/` cuối (`/bai-viet/x/`) | Không có `/` cuối | Theo quy ước URL site chính (`src/ui/duongDan.ts`) |

Giữ nguyên ý tưởng TDC: render HTML **lúc publish** (không render mỗi request), backup trước khi
ghi đè/xoá, sitemap sinh lại sau mỗi thay đổi, log theo tháng, cron cho hẹn giờ.

## 2. Kiến trúc

```text
                         Cloudflare zone qiching.org
 ┌──────────────────────────────────────────────────────────────────────────┐
 │                                                                          │
 │  admin.qiching.org/*  ──▶ [Cloudflare Access: Google, allowlist email]   │
 │                                   │ (Cf-Access-Jwt-Assertion)            │
 │                                   ▼                                      │
 │  qiching.org/bai-viet  ─┐   ┌──────────────────────────────┐             │
 │  qiching.org/bai-viet/* ┼──▶│ Worker  qiching-content      │──▶ R2       │
 │                         │   │  • host admin.* :            │   qiching-  │
 │                         │   │     /api/*  → admin API      │   content   │
 │                         │   │     còn lại → ASSETS (SPA)   │             │
 │                         │   │  • host qiching.org:         │             │
 │                         │   │     /bai-viet* → public      │             │
 │                         │   │  • cron */5 → hẹn giờ        │             │
 │                         │   └──────────────────────────────┘             │
 │                         │                                                │
 │  qiching.org/* (khác) ──┴──▶ Cloudflare Pages `qiching` (không đổi)      │
 └──────────────────────────────────────────────────────────────────────────┘
```

- Worker route `qiching.org/bai-viet*` được Cloudflare xử lý **trước** Pages custom domain trong
  cùng zone — đúng cơ chế TDC đang dựa vào cho `www.thodicon.app/bai-viet/*`.
- `www.qiching.org` đã được Redirect Rule ở tầng zone gộp về apex (file 10, Giai đoạn E) nên không
  cần route cho `www`.
- `qiching.pages.dev` không nằm trong zone → không có `/bai-viet`; chấp nhận được vì mirror đó đã
  `noindex`.

### 2.1 Môi trường

| | UAT | Production |
|---|---|---|
| Worker | `qiching-content-uat` | `qiching-content` |
| R2 bucket | `qiching-content-uat` | `qiching-content` |
| Admin | `admin-uat.qiching.org` | `admin.qiching.org` |
| Public | `uat.qiching.org/bai-viet*` | `qiching.org/bai-viet*` |
| `PUBLIC_ORIGIN` | `https://uat.qiching.org` | `https://qiching.org` |
| `NOINDEX` | `"true"` | `"false"` |
| Access app | riêng (AUD riêng) | riêng (AUD riêng) |

Hai bucket tách hẳn → không có đường nào bài nháp UAT lọt ra production. Muốn đưa bài từ UAT lên
prod: Phase 2 (nút "Export JSON"/"Import JSON"); V1 soạn lại hoặc copy Markdown.

## 3. Cấu trúc repo

Đặt trong repo `nhq-iching-web`, thư mục mới `admin/` là **một package npm độc lập** (package.json
riêng) để không đụng vào build/lint/test của site chính:

```text
nhq-iching-web/
├── src/ …                         # site chính — KHÔNG đổi (trừ mục 9)
└── admin/
    ├── package.json
    ├── wrangler.jsonc             # 1 Worker, env uat/production, assets, cron, routes
    ├── tsconfig.json
    ├── vite.config.ts             # build SPA → admin/dist/web
    ├── vitest.config.ts
    ├── index.html                 # entry SPA
    ├── shared/                    # dùng chung Worker + SPA, KHÔNG phụ thuộc runtime
    │   ├── types.ts               # Article, ArticleStatus, ArticleType, DTO API
    │   ├── slug.ts                # slugify — cùng quy tắc boDau() của site chính
    │   ├── validate.ts            # validateDraft / validatePublish → string[] lỗi
    │   └── markdown.ts            # renderMarkdown(md) → HTML an toàn (marked)
    ├── worker/
    │   ├── index.ts               # fetch(): dispatch theo host; scheduled(): cron
    │   ├── auth.ts                # verify Cf-Access JWT (jose, JWKS cache)
    │   ├── http.ts                # json(), error(), html() helpers
    │   ├── store.ts               # R2: get/put/list/delete Article, slug index, backup
    │   ├── publisher.ts           # publish / unpublish / republish / delete / regenerate
    │   ├── public.ts              # /bai-viet, /bai-viet/:slug, sitemap, media, 404
    │   ├── api.ts                 # /api/* router
    │   ├── media.ts               # upload ảnh
    │   ├── log.ts                 # mỗi log một object (khác TDC — xem mục 15)
    │   └── templates/
    │       ├── layout.ts          # khung HTML: head, header nav, footer, CSS inline
    │       ├── baiViet.ts         # trang bài
    │       ├── mucLuc.ts          # trang mục lục /bai-viet + sitemap
    │       ├── khongThay.ts       # 404
    │       └── theme.ts           # token màu + CSS (copy từ src/index.css, có test chống lệch)
    ├── web/                       # SPA admin
    │   ├── main.tsx, App.tsx
    │   ├── api.ts                 # fetch wrapper, same-origin
    │   ├── pages/DanhSachBaiViet.tsx
    │   ├── pages/SoanBaiViet.tsx
    │   └── components/ (MarkdownToolbar, SeoSnippet, PreviewFrame, NutHanhDong, XacNhan…)
    └── test/                      # vitest (pure) + pool-workers (handler + R2)
```

Đặt tên: code mới theo quy ước site chính — hàm/biến nghiệp vụ, component tiếng Việt không dấu
(`SoanBaiViet`, `danhSachBai`), thuật ngữ kỹ thuật giữ tiếng Anh (`publish`, `slug`, `revision`).

## 4. Dữ liệu trên R2

### 4.1 Key

```text
articles/{id}.json                    # nguồn bài (Article)
rendered/{slug}.html                  # HTML public của bài published
rendered/_index.html                  # trang /bai-viet
rendered/_sitemap.xml                 # /bai-viet/sitemap.xml
slugs/{slug}.json                     # { id, kind: "current" | "redirect" }
media/{id}/{sha256-8}-{ten}.{ext}     # ảnh upload (tên có hash → cache immutable)
backups/{yyyy-mm-ddThh-mm-ss}-{id}.json
logs/{yyyy-mm}/{thời điểm}-{ngẫu nhiên}.json
```

`slugs/` là chỉ mục duy nhất cho cả ba việc: kiểm tra slug trùng, tra redirect 301, và để public
route trả 404 nhanh mà không phải list.

### 4.2 Kiểu dữ liệu (`shared/types.ts`)

```ts
export type ArticleStatus = "draft" | "scheduled" | "published";
export type ArticleType = "research" | "seo" | "guide" | "other";

export interface Article {
  id: string;               // ulid, "art_01J…"
  revision: number;         // tăng 1 mỗi lần ghi — optimistic locking
  status: ArticleStatus;
  type: ArticleType;
  title: string;
  slug: string;
  publicSlug: string | null; // slug đang public thật — khác `slug` khi đã đổi slug mà chưa publish lại
  oldSlugs: string[];       // các slug từng public, đang 301 về publicSlug
  description: string;
  markdown: string;
  coverImage: string | null;
  coverImageAlt: string | null;
  authorName: string;       // mặc định "QIChing"
  scheduledAt: string | null;
  lastError: string | null; // lỗi auto-publish gần nhất
  createdAt: string;        // UTC ISO
  updatedAt: string;
  publishedAt: string | null;   // lần publish ĐẦU TIÊN — giữ nguyên khi publish lại
  lastRenderedAt: string | null;
  createdBy: string;        // email từ JWT Access
  updatedBy: string;
}
```

`customMetadata` khi `put` `articles/{id}.json`: `title`, `slug`, `status`, `type`, `updatedAt`,
`publishedAt`, `scheduledAt`, `dirty` (`updatedAt > lastRenderedAt`). Trang danh sách dùng
`R2.list({ prefix: "articles/", include: ["customMetadata"] })` — một request cho tới 1000 bài.
Giới hạn customMetadata 2 KB: cắt `title` ở 300 ký tự.

### 4.3 Optimistic locking

- `GET /api/articles/:id` trả `revision`.
- `PUT` gửi `If-Match: <revision>`. Worker đọc bản hiện tại; lệch → `409 { error: "conflict", current }`.
- SPA nhận 409: giữ nguyên nội dung editor, hiện "Bài đã bị sửa ở nơi khác lúc HH:mm bởi X" với
  hai lựa chọn: "Tải bản mới (mất thay đổi của bạn)" / "Ghi đè".
- Đủ cho một vài admin; không cần khoá phân tán (R2 không có transaction — chấp nhận race cực hẹp
  giữa read và put).

### 4.4 Giữ nội dung chưa lưu (client)

SPA ghi bản đang soạn vào `localStorage["qiching-admin:draft:{id|new}"]` (debounce 1 s), xoá khi
lưu thành công. Mở lại bài mà thấy bản local mới hơn `updatedAt` → hỏi "Khôi phục bản chưa lưu?".
Không autosave lên server ở V1 (tránh tăng `revision` liên tục và xung đột với 4.3).

## 5. Worker

### 5.1 Dispatch (`worker/index.ts`)

```ts
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.hostname === env.ADMIN_HOST) {
      if (url.pathname.startsWith("/api/")) {
        const user = await xacThucAccess(req, env);         // throw → 401
        return apiRouter(req, env, ctx, user);
      }
      return env.ASSETS.fetch(req);                          // SPA admin
    }
    if (laDuongDanBaiViet(url.pathname)) return publicRouter(req, env);
    return new Response("Not found", { status: 404 });       // không bao giờ xảy ra nếu routes đúng
  },
  async scheduled(_c, env, ctx) { ctx.waitUntil(publishBaiDenHan(env)); },
} satisfies ExportedHandler<Env>;
```

**Bẫy cần tránh:** Worker có `assets` + SPA fallback (`not_found_handling: "single-page-application"`)
sẽ trả `index.html` của admin cho **mọi** đường dẫn không khớp file — kể cả
`qiching.org/bai-viet/xyz`. Bắt buộc `assets.run_worker_first: true` để mọi request vào code
dispatch theo host trước; chỉ host admin mới gọi `env.ASSETS.fetch`. Có test cho trường hợp này.

### 5.2 Xác thực (`worker/auth.ts`)

- Đọc `Cf-Access-Jwt-Assertion`; verify bằng `jose.jwtVerify` với JWKS
  `https://{ACCESS_TEAM}.cloudflareaccess.com/cdn-cgi/access/certs` (`createRemoteJWKSet` — tự cache),
  kiểm tra `aud === env.ACCESS_AUD`, `iss`, `exp`.
- Thiếu/sai → `401`. **Fail closed**: thiếu biến môi trường `ACCESS_AUD`/`ACCESS_TEAM` → 500, không
  bao giờ "cho qua".
- Danh tính (`email`) chỉ lấy từ JWT đã verify — không có header kiểu `X-Actor-Email`.
- Dev local (`wrangler dev`): biến `DEV_AUTH_EMAIL` chỉ được đọc khi `env.ENVIRONMENT === "local"`;
  `wrangler.jsonc` của uat/production không khai biến này, và có test khẳng định điều đó.
- Allowlist email cấu hình ở **Access policy** (dashboard), không ở code.

### 5.3 Admin API

Mọi response `Cache-Control: no-store`. Body JSON. Lỗi: `{ error: string, details?: string[] }`.

| Method | Path | Mô tả | Lỗi chính |
|---|---|---|---|
| GET | `/api/articles` | Danh sách (từ customMetadata) | |
| POST | `/api/articles` | Tạo nháp | 400 validateDraft |
| GET | `/api/articles/:id` | Chi tiết | 404 |
| PUT | `/api/articles/:id` | Lưu (header `If-Match`) | 409 conflict, 400 |
| DELETE | `/api/articles/:id` | Backup → gỡ public nếu có → xoá | |
| POST | `/api/preview` | Body `{ id?, article }` — nội dung chưa lưu → HTML đầy đủ (render như publish, có `noindex`). Không gắn id vào path để xem trước được cả bài chưa tạo | |
| POST | `/api/articles/:id/publish` | Publish / publish lại | 400 `details[]`, 409 slug trùng |
| POST | `/api/articles/:id/unpublish` | Về draft, xoá HTML và mọi `slugs/` của bài (không để lại redirect) → URL trả 404 | |
| POST | `/api/articles/:id/schedule` | `{ scheduledAt }` | 400 |
| POST | `/api/articles/:id/unschedule` | Về draft | |
| POST | `/api/media` | multipart, ≤ 5 MB, `image/jpeg|png|webp|avif` → `{ url }` | 413, 415 |
| GET | `/api/me` | `{ email }` — SPA hiển thị người đang đăng nhập | |

Preview nhận bài **chưa lưu** trong body để admin xem trước mà không phải lưu (khác TDC: TDC
preview bản đã lưu).

### 5.4 Publish (`worker/publisher.ts`)

```text
publish(id, actor):
  a = store.get(id)
  loi = validatePublish(a)                         → 400 details[]
  chu = slugs.get(a.slug); chu && chu.id ≠ id      → 409 "Slug đang được bài … dùng"
  store.backup(a)
  slugCu = slug public trước đó (nếu a đã published và slug đổi)
  html = renderArticlePage(a, renderMarkdown(a.markdown), env)
  R2.put rendered/{a.slug}.html
  slugs.put a.slug → { id, kind: "current" }
  nếu slugCu: R2.delete rendered/{slugCu}.html
              slugs.put slugCu → { id, kind: "redirect" }; a.oldSlugs += slugCu
  a.status = published; a.publishedAt ??= now; a.lastRenderedAt = a.updatedAt = now; a.revision++
  store.put(a)
  regenerate(env)        # _index.html + _sitemap.xml từ list customMetadata
  log("article_publish")
```

Thứ tự "ghi HTML mới trước, xoá cái cũ sau" để không có khoảnh khắc URL trả 404. Lỗi giữa chừng
→ trạng thái lệch có thể tự lành bằng lần publish kế tiếp (thao tác idempotent).

`unpublish`: xoá `rendered/{slug}.html`, xoá `slugs/{slug}` và mọi `slugs/{oldSlug}` của bài, status
→ draft, regenerate. `delete` = backup + unpublish (nếu cần) + xoá `articles/{id}.json`.

Cron: list customMetadata `status=scheduled && scheduledAt<=now` → `publish(id, "scheduled-cron")`;
lỗi → ghi `lastError`, giữ `scheduled`.

### 5.5 Public router (`worker/public.ts`)

| Request | Xử lý |
|---|---|
| `/bai-viet` | `rendered/_index.html` |
| `/bai-viet/` hoặc `/bai-viet/{slug}/` | 301 bỏ `/` cuối (giữ query) |
| `/bai-viet/sitemap.xml` | `rendered/_sitemap.xml`, `application/xml` |
| `/bai-viet/media/...` | R2 `media/...`, `Cache-Control: public, max-age=31536000, immutable` |
| `/bai-viet/{slug}` (khớp regex slug) | `slugs/{slug}`: `current` → `rendered/{slug}.html`; `redirect` → 301 sang slug hiện tại của bài; không có → 404 |
| slug viết HOA / có dấu | 404 (không tự chuẩn hoá — cùng triết lý `phanGiaiSlugQue` ở `src/ui/duongDan.ts`: không cho URL bịa "sống" bằng 301) |
| khác | 404 HTML cùng giao diện |

Header mọi response public: `Content-Type` đúng loại, HTML `Cache-Control: public, max-age=300`,
`X-Content-Type-Options: nosniff`, và nếu `env.NOINDEX === "true"` thêm
`X-Robots-Tag: noindex, nofollow` (Worker response không đi qua `public/_headers` của Pages).
`HEAD` được hỗ trợ (crawler hay dùng).

## 6. Render Markdown (`shared/markdown.ts`)

Một hàm dùng chung cho preview và publish → preview giống bản thật 100%.

- `marked` với `gfm: true`, renderer ghi đè:
  - `html` (raw HTML block/inline) → **escape thành text**. Không cho bất kỳ raw HTML nào đi qua,
    nên không cần thư viện sanitize.
  - `heading`: depth 1 → `<h2>` (H1 dành cho title); thêm `id` slug hoá để làm mục lục/anchor.
  - `link`: chỉ nhận `http(s):`, `mailto:`, đường dẫn tương đối bắt đầu bằng `/` hoặc `#` (trừ `//`
    và `/\` — trình duyệt hiểu là sang host khác); còn lại (`javascript:`, `data:`…) → render text
    thuần. (Link nhận cả `http:` vì GFM tự link `www.…` thành `http://…`; ảnh thì chỉ `https:`.) Link ngoài site (khác `PUBLIC_ORIGIN`) thêm
    `target="_blank" rel="noopener noreferrer"`; link nội bộ giữ cùng tab.
  - `image`: chỉ `https:` hoặc `/bai-viet/media/...`; thêm `loading="lazy" decoding="async"`. Ảnh đứng
    riêng một đoạn → `<figure>` (không bọc trong `<p>`), có `<figcaption>` khi Markdown có title.
  - `table`: bọc `<div class="bang-cuon">` để cuộn ngang trên mobile.
- Test bắt buộc: payload XSS kinh điển (`<script>`, `<img onerror>`, `[x](javascript:…)`,
  `![x](data:…)`), H1 bị hạ cấp, link nội bộ không có `target`.

## 7. Template HTML public (`worker/templates/`)

Mục tiêu: nhìn như qiching.org, nhẹ, không JS.

- `<html lang="vi">`, font **EB Garamond** lấy từ chính `/fonts/*.woff2` của site (cùng origin
  `qiching.org`, đã self-host) + `<link rel="preload">` 2 subset như `index.html`. Không dùng Google
  Fonts (file 10 mục 1.3 đã bỏ vì gây CLS).
- CSS inline (~4 KB): token màu sáng/tối copy từ `src/index.css` (`--bg`, `--text`, `--accent`…) +
  `@media (prefers-color-scheme: dark)`. Test đọc `src/index.css` và so token để chống lệch.
- Cột chữ tối đa ~720px (cùng brief UI/UX của site).
- Header: logo/tên QIChing + link `<a href>` thật tới `/`, `/64-que`, `/tim-ngay-tot`, `/huong-dan`,
  `/bai-viet`. Footer: CTA "Gieo quẻ ngay" → `/` và "Xem 64 quẻ" → `/64-que` (internal linking —
  file 10 Giai đoạn G).
- `<head>`: `title` = `{title} | QIChing`, description, canonical tuyệt đối `https://qiching.org/bai-viet/{slug}`
  (dùng `PUBLIC_ORIGIN_CANONICAL` = luôn production, kể cả ở UAT — UAT đã noindex), OG
  (`og:type=article`, `og:locale=vi_VN`, `og:site_name=QIChing`, image fallback `/og-image.png`),
  Twitter card, `article:published_time`/`modified_time`, `google-site-verification` không cần
  (đã xác minh bằng DNS).
- JSON-LD: `Article` (`headline`, `description`, `image`, `datePublished`, `dateModified`, `author`
  `{ @type: Organization | Person }` theo `authorName`, `publisher` QIChing, `mainEntityOfPage`) +
  `BreadcrumbList` (QIChing › Bài viết › title). Chuỗi JSON escape `<` thành `<`.
- Mọi giá trị chèn vào HTML đi qua `escapeHtml`/`escapeAttr`; template viết bằng tagged template
  nhỏ để không quên escape.
- Trang `/bai-viet`: danh sách thẻ bài (nhãn loại, title, description, ngày), mới nhất trước — chưa nhóm theo `type` vì số bài còn ít, JSON-LD
  `CollectionPage`.

## 8. Admin SPA (`admin/web/`)

- Router: `/` → redirect `/bai-viet`; `/bai-viet`; `/bai-viet/moi`; `/bai-viet/:id`.
- Data: `fetch` same-origin (cookie Access tự đi kèm), không thư viện state; hook nhỏ
  `useArticle(id)`.
- Editor: `<textarea>` + toolbar chèn cú pháp Markdown; đếm ký tự title/description dùng chung
  `shared/validate.ts`; slug tự sinh từ title cho tới khi admin sửa tay slug.
- Preview: `<iframe sandbox="allow-same-origin" srcdoc={html}>` (không script, không form; cùng origin để font mang cookie Access — xem mục 15) với
  HTML từ `POST /preview`, gọi debounce 800 ms khi đang ở tab Preview.
- Upload ảnh: chọn file → `POST /api/media` → chèn `![alt](url)` tại con trỏ / điền `coverImage`.
- `<meta name="robots" content="noindex">` trong `index.html` admin (phòng hờ, dù đã có Access).
- Dùng lại token màu + EB Garamond của site; component tối giản, ưu tiên rõ ràng (mục 53 file 12).

## 9. Thay đổi ở site chính (nhỏ, có kiểm soát)

| File | Thay đổi | Phase |
|---|---|---|
| `public/robots.txt` | thêm `Sitemap: https://qiching.org/bai-viet/sitemap.xml` | 1.1 |
| `src/ui/__tests__/duongDan.test.ts` | test: không route nào trong `DANH_SACH_DUONG_DAN` bắt đầu bằng `/bai-viet` | 1 |
| `src/App.tsx` (menu) | thêm mục "Bài viết" là `<a href="/bai-viet">` **thường** (hoặc `NavLink reloadDocument`) — không để router client bắt, vì route catch-all `*` sẽ render 404 phía client | 1.1 |
| `.github/workflows/deploy-uat.yml` | thêm `admin/**` vào `paths-ignore` | 1 |
| `.oxlintrc.json` | `ignorePatterns: ["admin/**"]` (admin có lint riêng) | 1 |
| `tsconfig.app.json` | không đổi (`include: ["src"]` đã loại `admin/`) | — |

Không đổi `scripts/prerender.mjs`, `dist/sitemap.xml`, `_headers`, `_redirects`.

## 10. Deploy

`admin/wrangler.jsonc` (rút gọn):

```jsonc
{
  "name": "qiching-content",
  "main": "worker/index.ts",
  "compatibility_date": "2026-10-01",
  "assets": { "directory": "dist/web", "binding": "ASSETS",
              "not_found_handling": "single-page-application", "run_worker_first": true },
  "r2_buckets": [{ "binding": "R2", "bucket_name": "qiching-content" }],
  "triggers": { "crons": ["*/5 * * * *"] },
  "routes": [
    { "pattern": "admin.qiching.org", "custom_domain": true },
    { "pattern": "qiching.org/bai-viet", "zone_name": "qiching.org" },
    { "pattern": "qiching.org/bai-viet*", "zone_name": "qiching.org" }
  ],
  "vars": { "ENVIRONMENT": "production", "ADMIN_HOST": "admin.qiching.org",
            "PUBLIC_ORIGIN": "https://qiching.org", "NOINDEX": "false",
            "ACCESS_TEAM": "<team>", "ACCESS_AUD": "<aud-prod>" },
  "env": { "uat": { "name": "qiching-content-uat", /* bucket, routes uat.qiching.org, NOINDEX "true", AUD uat */ } }
}
```

Không có secret nào trong V1 (Access AUD/team không phải bí mật).

Workflow mới `.github/workflows/deploy-admin.yml`: trigger `push` lên `main` với `paths: ["admin/**"]`
+ `workflow_dispatch`; các bước `npm ci` → lint → test → `vite build` → `wrangler deploy --env uat`.
Production deploy **chạy tay** (`workflow_dispatch` với input `env=production`), theo tinh thần
`06-deployment.md` (UAT trước, prod sau).

Setup một lần (dashboard, ghi lại vào `06-deployment.md` khi làm):
1. Tạo 2 bucket R2.
2. Tạo 2 Access application (self-hosted) cho `admin.qiching.org` và `admin-uat.qiching.org`,
   policy Allow theo email; lấy AUD tag.
3. Deploy Worker UAT → kiểm route `uat.qiching.org/bai-viet` đi vào Worker (không phải Pages).
4. Sau nghiệm thu UAT: deploy prod, thêm sitemap vào robots.txt, khai sitemap trên Search Console.

## 11. Test

| Lớp | Công cụ | Nội dung |
|---|---|---|
| Thuần | Vitest | `slugify` (khớp `boDau` site chính cho bộ mẫu), `validateDraft/Publish`, `renderMarkdown` (XSS, H1, link), template (escape, JSON-LD hợp lệ, canonical), token theme khớp `src/index.css` |
| Worker | `@cloudflare/vitest-pool-workers` (R2 Miniflare) | API CRUD; 401 khi thiếu/sai JWT (JWKS giả); 409 revision; publish → GET public 200; đổi slug → 301; unpublish → 404; delete có backup; cron publish bài đến hạn; host `qiching.org/bai-viet/x` **không** trả SPA admin; UAT có `X-Robots-Tag` |
| Thủ công UAT | trình duyệt + `curl -I` | AC ở file 14 mục 8; Rich Results Test |

## 12. Bảo mật — checklist

- [ ] Access bảo vệ toàn bộ host admin; Worker verify JWT độc lập (phòng route bị cấu hình sai).
- [ ] API chỉ trả lời trên `ADMIN_HOST`; host public không bao giờ chạm `/api`.
- [ ] Không raw HTML từ Markdown; allowlist URL scheme; escape mọi chỗ chèn template.
- [ ] Preview iframe `sandbox="allow-same-origin"`, KHÔNG BAO GIỜ kèm `allow-scripts`.
- [ ] Upload: kiểm MIME bằng magic bytes, giới hạn 5 MB, tên file do server sinh.
- [ ] Public không lộ `articles/`, `backups/`, `logs/`, Markdown nguồn.
- [ ] `DEV_AUTH_EMAIL` không thể bật ngoài `ENVIRONMENT=local`.
- [ ] Log có actor email cho mọi thao tác ghi.

## 13. Thứ tự triển khai đề xuất

1. `admin/` skeleton: package.json, wrangler.jsonc, tsconfig, vitest; sửa `paths-ignore` + oxlint.
2. `shared/`: types, slug, validate, markdown + test.
3. `worker/store.ts`, `publisher.ts`, `templates/*` + test pool-workers.
4. `worker/public.ts` + `auth.ts` + `api.ts` + `index.ts` (dispatch, bẫy assets) + test.
5. SPA: danh sách → soạn bài → preview → publish/gỡ/xoá → hẹn giờ → upload ảnh.
6. Cron + log.
7. Setup Cloudflare UAT (bucket, Access, routes), deploy UAT, chạy AC file 14.
8. Phase 1.1: production + robots.txt + menu site chính + Search Console.

Ước lượng: ~1 500–2 000 dòng TS (TDC `articles.ts` ~1 060 dòng + frontend ~900 dòng làm mốc).

## 14. Rủi ro & câu hỏi mở

| # | Nội dung | Đề xuất |
|---|---|---|
| R1 | Worker route trên zone có thực sự đi trước Pages custom domain `uat.qiching.org`? | ✅ **Đã kiểm chứng 2026-11-02** trên UAT: `/bai-viet*` do Worker trả, `/` và `/64-que` vẫn do Pages |
| R2 | Cache 300 s: sửa bài xong 5 phút mới thấy | Chấp nhận V1; Phase 2 purge theo URL (cần API token) |
| R3 | Prefix `/bai-viet` vs `/kien-thuc` | ✅ **ĐÃ CHỐT 2026-11-02: `/bai-viet`** (chủ sở hữu duyệt) — trung tính cho mọi `type`, cùng TDC. Không đổi nữa: đổi sau phải 301 hàng loạt |
| R4 | Nội dung trùng chủ đề với `/64-que/*` (ví dụ "Ý nghĩa quẻ Càn") → cannibalization | Quy tắc biên tập: bài viết đi sâu một góc (ứng dụng, so sánh, lịch sử) và link về trang quẻ; không viết lại nội dung quẻ |
| R5 | Bản quyền nội dung trích dẫn (file 10 có registry quyền) | Bài nào trích Nguyễn Hiến Lê… phải qua cùng quy trình duyệt quyền trước khi publish |
| R6 | Access free tier giới hạn 50 user | Thừa cho nhu cầu hiện tại |

## 15. Ghi chú triển khai (2026-11-02)

Những điểm code thật khác bản nháp ở trên, kèm lý do:

| Chỗ | Bản nháp | Đã làm | Lý do |
|---|---|---|---|
| Kiểu `Article` | không có `publicSlug` | thêm `publicSlug` | Đổi slug bài published rồi chỉ **Lưu** thì URL cũ phải sống tới lúc Publish lại — cần biết slug nào đang public |
| Preview API | `/api/articles/:id/preview` | `/api/preview` body `{ id?, article }` | Xem trước được bài chưa tạo |
| Log | file JSON theo tháng (như TDC) | mỗi log một object | R2 không có transaction; đọc-sửa-ghi chung một file thì 2 thao tác đồng thời mất log của nhau |
| Test Worker | `@cloudflare/vitest-pool-workers` | `@cloudflare/vitest-plugin` | Gói cũ đã đổi tên, ngừng cập nhật |
| Phiên bản | wrangler/vite như site chính | wrangler 4.156.1, vite 8.3.5, vitest 4.1.12 | Bản cũ có advisory (undici, sharp, vite dev server, vitest mocker); `npm audit` admin = 0. **Site chính vẫn dùng vitest 4.1.11/vite 8.2.x — nên nâng riêng** |
| `wrangler.jsonc` | env `uat` + production | thêm env `dev` (local) và `test` (vitest), cả hai `routes: []` | Env không khai `routes` sẽ **thừa hưởng** route production, kể cả custom domain `admin.qiching.org`. Và `wrangler dev` có route thì đổi host mọi request thành domain đó → dispatch theo host hết tác dụng; env `dev` không route nên local giữ được 2 host (admin `localhost`, public `127.0.0.1`) |
| Type Workers | `@cloudflare/workers-types` | `wrangler types --include-env=false` (sinh lúc typecheck, gitignore) + `worker/env.ts` tự khai | Env do wrangler sinh là union literal theo env, không biết `DEV_AUTH_EMAIL` |
| SPA admin | — | iframe preview `sandbox="allow-same-origin"` (không `allow-scripts`); Worker vẫn gắn `Access-Control-Allow-Origin: *` cho `/fonts/*` | Lần đầu dùng `sandbox=""`: origin `null` → request font không mang cookie → Access 302 sang trang login (lộ ra khi E2E trên UAT 2026-11-03). Không mở bypass Access cho `/fonts` — giữ toàn host sau Access |
| Route public | `qiching.org/bai-viet` + `qiching.org/bai-viet/*` | MỘT route `qiching.org/bai-viet*`; Worker `fetch(req)` về Pages cho path chỉ trùng tiền tố (`/bai-vietnam`) | Route không có `*` không khớp khi có query string: `/bai-viet?utm_source=fb` rơi vào 404 của SPA (phát hiện trên UAT 2026-11-03) |
| Giao diện trang public | cột chữ 720px, token `src/index.css` | dựng lại đúng khung SPA: `.app-shell.theme-stitch` + `.app-nav` + thẻ `.the` (mỗi mục `##` một thẻ, như trang hướng dẫn); menu giống `TRANG` ở `src/App.tsx` | Chủ site yêu cầu (2026-11-03) trang Bài viết trông như các mục khác. Test `cauHinh.test.ts` đối chiếu menu + token `.theme-stitch` với code site |
| Render lại khi đổi giao diện | — (chỉ render lúc Publish) | `PHIEN_BAN_GIAO_DIEN` trong `layout.ts`; cron thấy khác bản ghi ở `meta/giao-dien.txt` thì render lại mọi bài published; `POST /api/render-lai` để chạy ngay | HTML public render sẵn trong R2 — đổi template mà không render lại thì bài cũ giữ giao diện cũ. Bài có thay đổi chưa publish bị **bỏ qua** (store không giữ bản đã publish riêng, render lại sẽ lộ bản nháp) |
| Ngày đăng gốc | publish luôn lấy thời điểm bấm | `POST /api/articles/:id/publish` nhận body tuỳ chọn `{ publishedAt }` — chỉ lần publish đầu, không ở tương lai; `updatedAt` = ngày đó nên trang không hiện "cập nhật" | Đưa 6 bài hướng dẫn vào Bài viết với ngày đăng 03/10/2026 (2026-11-03). Chưa có ô nhập trong giao diện admin — chỉ qua API |
| Trang `/bai-viet` | danh sách theo ngày | cột đọc tối đa 1040px; link màu nâu/hover đỏ thay xanh mặc định; khối "Mới bắt đầu? Đọc từ đây" (`LO_TRINH_NHAP_MON` trong `mucLuc.ts`); chip lọc theo loại (chỉ loại đang có bài) + ô tìm kiếm bỏ dấu, chạy phía trình duyệt, ẩn khi không có JS; thêm loại bài `intro` "Nhập môn"; admin gợi ý khi mô tả lặp tiêu đề | Góp ý UX của chủ site (2026-11-03) |

Chạy local: `cd admin && cp .dev.vars.example .dev.vars.dev && npm run build && npm run dev:worker` → admin
http://localhost:8787, trang public http://127.0.0.1:8787/bai-viet (đăng nhập giả `dev@local`).
