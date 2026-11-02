# 06 – Runbook deployment bản web

## 1. Phạm vi và kiến trúc runtime

QIChing Web là static SPA React/TypeScript. `npm run build` tạo thư mục `dist/`; Cloudflare
Pages chỉ phân phối HTML, CSS, JavaScript và dữ liệu tĩnh trong thư mục này. Ứng dụng không có
backend, API nghiệp vụ, database server hay biến môi trường runtime.

Dữ liệu người dùng được lưu bằng `localStorage` trong trình duyệt. Vì `localStorage` bị giới hạn
theo origin, mỗi domain là một kho dữ liệu độc lập. Ứng dụng hiện có export/import JSON cho quẻ
theo thời gian; dữ liệu Coin Casting chưa tham gia cơ chế sao lưu này.

Ngoại lệ đối với mô hình "tự chứa hoàn toàn": stylesheet hiện tải Google Fonts từ
`fonts.googleapis.com`/`fonts.gstatic.com`. Logic nghiệp vụ vẫn chạy hoàn toàn phía client, nhưng
font cần mạng nếu chưa có trong cache.

## 2. Hạ tầng Cloudflare Pages hiện hành

Hai môi trường là hai Pages project độc lập:

| Môi trường | Pages project | Domain sử dụng | Domain kỹ thuật | Lệnh tiện ích hiện có |
|---|---|---|---|---|
| UAT | `qiching-uat` | `https://uat.qiching.org` | `https://qiching-uat.pages.dev` | `npm run deploy:uat` |
| Production | `qiching` | `https://qiching.org` | `https://qiching.pages.dev` | `npm run deploy:prod` |

`www.qiching.org` cũng đang trỏ vào production. Domain chuẩn phải là
`https://qiching.org`; xem chính sách redirect ở mục 8.

Hai project đều có `Git Provider: No`. Cơ chế hiện tại là **Direct Upload bằng Wrangler từ máy
chạy lệnh**, không phải Cloudflare tự build khi `git push`. Hai script trong `package.json` build
lại `dist/`, rồi chạy tương đương:

```bash
wrangler pages deploy dist --project-name=PROJECT_NAME --branch=main
```

`--branch=main` chọn production environment bên trong từng Pages project. Nó không chứng minh
working tree thực sự đang checkout nhánh `main`, cũng không chứng minh artifact được tạo từ commit
mà Cloudflare hiển thị.

Có thể kiểm tra trạng thái ngoài Cloudflare bằng CLI cục bộ của dự án:

```bash
npx wrangler pages project list
npx wrangler pages deployment list --project-name=qiching-uat
npx wrangler pages deployment list --project-name=qiching
```

## 3. Ảnh chụp trạng thái đã xác minh

### 3.1. Phát hành 2026-09-03 (`e46cb41`) — đi đúng quy trình mục 6

| Hạng mục | Giá trị |
|---|---|
| Git SHA | `e46cb41005973ddd4be972e74db78c5d2e9f42dd`, nhánh `main`, đã push, working tree sạch |
| Deployment ID (production) | `b3252509-ed6c-477c-b9b5-97d5f3974573`, Source hiển thị `e46cb41` — **khớp** |
| Artifact | `index-DPFxBg86.js`, `index-BKmrAyUy.css` — cùng một `dist/` đã upload lên UAT trước, **không build lại** giữa hai bước |
| Gate | `npm ci` → lint sạch → 83/83 test → build → ghi checksum `dist/` |

Khác với lần trước, lần này UAT cũng được upload bằng `wrangler ... --commit-hash=e46cb41` thay vì
script tiện ích, nên Source SHA trên cả hai môi trường đều phản ánh đúng nội dung đang phục vụ.

Smoke test production sau phát hành: trang chủ, `favicon.svg`, SPA fallback đều 200; `robots.txt` trả
`text/plain` (trước đó là app shell HTML); `og-image.png` 200. Hai kiểm tra quan trọng về scoping của
`_headers`: `qiching.org` **không** dính `X-Robots-Tag`, còn `qiching.pages.dev` **có**
`noindex, nofollow` — đúng thiết kế.

### 3.2. Audit 2026-09-02 (bối cảnh của blocker ở mục 4)

Trạng thái sau chỉ là bằng chứng audit tại ngày **2026-09-02**, không phải cấu hình cố định:

| Môi trường | Source SHA Cloudflare hiển thị | Deployment ID | Trạng thái cần lưu ý |
|---|---|---|---|
| UAT | `60311e2` | `2f439666-eacd-456c-81b1-bdfda2476f0d` | Artifact đang phục vụ **không khớp** build sạch của SHA này — vẫn tái lập đúng blocker ở mục 4: deploy bằng `npm run deploy:uat` trong lúc working tree có thay đổi chưa commit, commit đó (`b2e314a`) chỉ được tạo *sau* khi đã deploy |
| Production | `b2e314a` | `2df24f42-a718-4cdb-9ab9-55ff638e7074` | Artifact **khớp** build sạch của SHA này (kiểm chứng lại được bằng cách build lại `b2e314a` rồi so tên file asset — xem bảng mục 4) |

Theo ghi chép của người phát hành, lần upload production này đi đúng quy trình mục 6: build một lần
từ `main` (đã khớp `origin/main`, working tree sạch), ghi checksum `dist/`, đối chiếu với artifact đã
kiểm thử trên UAT rồi upload bằng `wrangler ... --commit-hash=b2e314a`. Lưu ý repo **không** lưu
manifest/checksum của lần phát hành (xem mục 9), nên phần "đã đối chiếu checksum" không tự kiểm chứng
lại được từ repo — thứ kiểm chứng được là tên file asset đang phục vụ so với build lại từ SHA.

Các endpoint chính, asset tĩnh và SPA fallback đều trả HTTP 200 tại thời điểm audit. Build hiện
tại cũng vượt ngưỡng cảnh báo chunk 500 kB của Vite; đây là việc tối ưu hiệu năng, không phải lỗi
deploy.

Rút ra từ lần phát hành này: đi đúng quy trình thủ công ở mục 6 (build một lần, ghi checksum, upload
bằng `wrangler ... --commit-hash=FULL_SHA` thay vì script tiện ích) cho ra provenance đúng như kỳ
vọng. Bản thân `deploy:uat`/`deploy:prod` trong `package.json` thì chưa đổi gì — vẫn là lệnh tiện ích
nhanh cho mục đích xem trước, không phải release gate; xem mục 4.

## 4. Blocker: provenance của artifact

Quy trình hiện tại cho phép deploy working tree có thay đổi chưa commit nhưng vẫn gắn deployment
với SHA của `HEAD` và nhãn branch `main`. Audit ngày 2026-09-02 lại tái lập được sai lệch này trên
UAT (xem mục 3): `npm run deploy:uat` chạy lúc working tree có thay đổi chưa commit, commit tương
ứng (`b2e314a`) chỉ xuất hiện sau đó. Đối chiếu bằng build lại thật (`git worktree` tại từng SHA →
`npm ci` → `npm run build`):

| Môi trường | Source SHA Cloudflare hiển thị | Asset đang phục vụ | Asset từ build sạch của SHA được ghi | Asset từ build sạch của SHA khác |
|---|---|---|---|---|
| UAT | `60311e2` | `index-DvF2yFCD.js`, `index-BKmrAyUy.css` | `index-bd924_4L.js`, `index-B_XYWNC8.css` (**không khớp**) | `b2e314a` → `index-DvF2yFCD.js`, `index-BKmrAyUy.css` (**khớp**) |

Nói cách khác: Cloudflare ghi UAT là `60311e2`, nhưng nội dung đang phục vụ thật sự là bản build của
`b2e314a`. Do đó không được dùng Source SHA trên Cloudflare làm bằng chứng duy nhất để audit hoặc
rollback những deployment hiện có — luôn đối chiếu bằng checksum/tên file asset thật sự đang phục vụ.

Trước lần phát hành production tiếp theo, quy trình bắt buộc phải bảo đảm:

1. Working tree sạch; source và tài liệu cần phát hành đều đã commit.
2. Commit đã được push. Production chỉ phát hành commit đã duyệt trên `main` và khớp
   `origin/main`.
3. Chạy lint, test và build thành công trước khi upload.
4. Ghi lại full Git SHA, deployment ID và checksum của `dist/`.
5. Artifact đã kiểm thử trên UAT phải là chính artifact đưa lên production; không sửa source hoặc
   build lại bằng dependency/runtime khác ở giữa hai bước.

Các script `deploy:uat`/`deploy:prod` hiện chỉ là lệnh tiện ích và **chưa phải release gate đầy
đủ**: chúng build lại, không chạy lint/test, không chặn dirty tree và không kiểm tra nhánh. Cần sửa
script hoặc bổ sung release script/CI riêng; chỉ đặt metadata `--commit-dirty=false` không thay thế
được việc kiểm tra Git thật.

## 5. Yêu cầu môi trường build

- **Node.js >= 22.12.0**. Đây là giao của yêu cầu Vite 8 và Wrangler 4; nên pin một bản Node LTS
  cụ thể trong `package.json#engines` và `.nvmrc`/`.node-version`.
- Cài dependency từ lockfile bằng `npm ci` cho build/release tái lập.
- Xác thực Cloudflare cho Wrangler (`npx wrangler whoami`). Credential chỉ phục vụ deploy, không
  được nhúng vào bundle hoặc commit vào Git.
- Trình duyệt đích phải hỗ trợ JavaScript hiện đại, Web Worker và `localStorage`.

Ứng dụng hiện không cần `.env` để chạy. Nếu sau này thêm biến `VITE_*`, phải nhớ rằng giá trị đó
được nhúng công khai vào JavaScript khi build và không được dùng để chứa secret.

## 6. Quy trình phát hành

Luồng chuẩn:

```text
Commit sạch đã push
        ↓
npm ci → lint → test → build một lần
        ↓
ghi SHA + checksum dist/
        ↓
upload UAT → smoke test/nghiệm thu
        ↓ giữ nguyên artifact
upload production → smoke test
```

### 6.1. Chuẩn bị và kiểm tra

```bash
git status --short
git branch --show-current
git rev-parse HEAD
npm ci
npm run lint
npm test
npm run build
shasum -a 256 dist/index.html dist/assets/*
```

`git status --short` phải không có output. Với production, branch phải là `main` và SHA phải khớp
commit đã duyệt trên remote. Lưu output checksum cùng thông tin release.

Tại lần audit gần nhất, các gate trên working tree khi đó đều đạt: build thành công, lint sạch và
63/63 test trong 8 test file đạt. Kết quả này không thay thế việc chạy lại gate cho release mới.

### 6.2. Upload UAT

Để giữ đúng một artifact, sau bước build nên upload trực tiếp `dist/` thay vì gọi script tiện ích
đang build lại. Thay `FULL_GIT_SHA` bằng SHA đầy đủ đã ghi ở bước chuẩn bị:

```bash
npx wrangler pages deploy dist \
  --project-name=qiching-uat \
  --branch=main \
  --commit-hash=FULL_GIT_SHA
```

Không sửa source hoặc `dist/` sau khi upload. Thực hiện checklist mục 7 và chỉ tiếp tục khi UAT
được nghiệm thu.

### 6.3. Upload production

Upload nguyên `dist/` đã kiểm thử trên UAT:

```bash
npx wrangler pages deploy dist \
  --project-name=qiching \
  --branch=main \
  --commit-hash=FULL_GIT_SHA
```

Ghi deployment ID, Git SHA và checksum artifact vào biên bản/release note, rồi chạy lại toàn bộ
smoke test trên domain production.

## 7. Checklist smoke test

### Tự động/từ terminal

- Domain chính trả HTTP 200.
- `favicon.svg`, JavaScript, CSS và Web Worker được tham chiếu từ `index.html` đều tải được.
- Một đường dẫn không tồn tại trên server trả về SPA shell thay vì lỗi 404.
- Deployment mới nhất trong `wrangler pages deployment list` có đúng project và SHA dự kiến.

Ví dụ kiểm tra tối thiểu:

```bash
curl -fsS https://uat.qiching.org/ > /dev/null
curl -fsS https://uat.qiching.org/favicon.svg > /dev/null
curl -fsS https://qiching.org/ > /dev/null
curl -fsS https://qiching.org/favicon.svg > /dev/null
```

### Trên trình duyệt

- Mở các màn hình chính và xác nhận không có lỗi console.
- An quẻ và xem kết quả end-to-end.
- Chạy “Tìm ngày tốt” để kiểm tra Web Worker.
- Lưu một quẻ, reload trang và xác nhận dữ liệu còn trong `localStorage`.
- Kiểm tra export/import JSON cho quẻ theo thời gian; không kỳ vọng dữ liệu Coin Casting được chuyển.
- Kiểm tra viewport desktop và mobile quan trọng.
- Production phải hiển thị đúng bản vừa nghiệm thu trên UAT.

## 8. Canonical origin và dữ liệu người dùng

Domain chuẩn của production là `https://qiching.org`.

**Đã cấu hình xong 2026-09-03** — redirect vĩnh viễn `https://www.qiching.org/*` →
`https://qiching.org/*` bằng **Cloudflare Redirect Rule ở tầng zone** (dynamic redirect,
`concat("https://qiching.org", http.request.uri.path)`, 301, bật *Preserve query string*).
Kiểm chứng bằng HTTP thật:

| Request | Kết quả |
|---|---|
| `https://www.qiching.org/` | 301 → `https://qiching.org/` |
| `https://www.qiching.org/64-que` | 301 → `https://qiching.org/64-que` (giữ path) |
| `https://www.qiching.org/64-que?x=1` | 301 → `https://qiching.org/64-que?x=1` (giữ query), 1 hop, kết thúc ở 200 |

**Không** làm được việc này bằng `public/_redirects`: Pages `_redirects` không match theo hostname ở
vế nguồn (bằng chứng ở mục 4 của `10-ke-hoach-seo.md`), rule sẽ im lặng không chạy.

`qiching.pages.dev` chỉ là endpoint kỹ thuật, không phát cho người dùng như URL chính; hiện được gắn
`X-Robots-Tag: noindex, nofollow` qua `public/_headers`. Các hostname preview dạng
`<hash>.qiching.pages.dev` đã được chính Cloudflare gắn `x-robots-tag: noindex` sẵn.

Nếu không redirect, dữ liệu đã lưu ở `qiching.org`, `www.qiching.org` và `qiching.pages.dev` không
nhìn thấy nhau vì đây là ba origin khác nhau. Lưu ý: redirect `www` gộp origin cho lần truy cập
**sau**, nhưng **không** di chuyển dữ liệu `localStorage` mà người dùng đã lưu ở origin `www` trước
đó — dữ liệu đó vẫn nằm lại ở origin cũ và không còn đường truy cập qua trình duyệt. UAT là origin
tách biệt theo chủ đích; không dùng dữ liệu UAT làm bằng chứng rằng production đã lưu đúng.

## 9. Rollback và khôi phục

1. Dừng các deployment tiếp theo và ghi nhận lỗi, deployment ID, SHA và thời điểm phát hiện.
2. Xem lịch sử bằng `wrangler pages deployment list --project-name=PROJECT_NAME`.
3. Chọn deployment production gần nhất đã biết là tốt và dùng chức năng rollback trong Cloudflare
   Pages dashboard. Nếu có artifact đã lưu và kiểm chứng, có thể upload lại artifact đó.
4. Chạy lại smoke test trên domain chính sau rollback.
5. Không suy ra nội dung artifact chỉ từ SHA đối với các deployment cũ đã nêu ở mục 4.

Hiện repo chưa lưu artifact release hay manifest checksum. Đây là khoảng trống cần khắc phục để
rollback độc lập với dashboard và có thể đối chiếu chính xác nội dung đã phát hành.

## 10. Security, cache và khả năng offline

Repo hiện chưa có `public/_headers` hay cấu hình hosting tương đương. Live response có một số
header mặc định của Cloudflare như `X-Content-Type-Options` và `Referrer-Policy`, nhưng chưa có
policy được version hóa trong repo.

Các việc cần thực hiện và kiểm thử riêng trước khi áp dụng production:

- khai báo security headers phù hợp, gồm CSP, HSTS, chống nhúng frame và Permissions Policy;
- đặt cache dài hạn/`immutable` cho asset có content hash trong `assets/`, nhưng để `index.html`
  revalidate nhằm tránh giữ HTML trỏ tới asset cũ;
- ghi lại redirect/domain rule đang nằm trên Cloudflare dashboard;
- nếu giữ Google Fonts, CSP phải cho phép đúng hai origin font; ưu tiên self-host font nếu cần giảm
  phụ thuộc mạng và tăng riêng tư;
- nếu thêm PWA/service worker, kiểm thử chiến lược update và cache để không giữ phiên bản cũ sau
  release.

## 11. Ghi chú khi thay đổi nền tảng

`vite.config.ts` hiện dùng `base="/"` mặc định, đúng với các custom domain và `pages.dev` ở root.
Cloudflare Pages cũng đang cung cấp SPA fallback khi không có file `404.html` riêng.

Nếu chuyển sang GitHub Pages ở subpath, phải thay `base`, bổ sung workflow publish và kiểm thử lại
deep-link/404 fallback. Đây không phải cấu hình của hệ thống đang chạy hiện nay.

## 12. Worker bài viết + Admin (`admin/`)

Hệ thống riêng, deploy độc lập với site tĩnh ở trên — thiết kế ở
[`15-admin-bai-viet-seo-design-tech-spec.md`](15-admin-bai-viet-seo-design-tech-spec.md). Bài viết
publish thẳng từ admin, **không** đi qua quy trình build/deploy Pages ở mục 6.

| | UAT | Production |
|---|---|---|
| Worker | `qiching-content-uat` | `qiching-content` |
| R2 bucket | `qiching-content-uat` (tạo 2026-11-02) | `qiching-content` (tạo 2026-11-03) |
| Admin | `admin-uat.qiching.org` (custom domain của Worker) | `admin.qiching.org` |
| Route public | `uat.qiching.org/bai-viet*` | `qiching.org/bai-viet*` |
| Cloudflare Access | app "QIChing Admin UAT" (tạo 2026-11-03), team `soft-wood-3d41.cloudflareaccess.com`, đăng nhập One-time PIN, Allow 1 email | app "QIChing Admin" (tạo 2026-11-03), cùng team, One-time PIN, Allow 1 email |

Deploy: push `admin/**` lên `main` → workflow `deploy-admin.yml` tự deploy UAT. Production: chạy tay
workflow đó với `env=production`, hoặc `cd admin && npm run deploy:prod`.

Lưu ý vận hành:

- Worker route trên zone chạy **trước** Pages: route `/bai-viet*` do Worker trả, mọi đường dẫn khác
  vẫn do Pages trả (đã kiểm chứng trên UAT 2026-11-02). Vì vậy site chính không được có route nào
  dưới `/bai-viet` — có test chặn ở `src/ui/__tests__/duongDan.test.ts`.
- Response của Worker **không** đi qua `public/_headers`: `noindex` của UAT do Worker tự gắn
  (`NOINDEX=true`).
- Chưa có `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD` thì API admin trả 500 cho mọi request (fail closed).
- Access phủ **toàn bộ** host admin, kể cả `/fonts/*` — không tạo rule Bypass. Iframe xem trước dùng
  `sandbox="allow-same-origin"` để request font mang cookie Access (xem mục 15 file 15).
- Đổi team name trong Zero Trust thì issuer JWT đổi theo: phải cập nhật `ACCESS_TEAM_DOMAIN` rồi deploy
  lại, nếu không mọi request admin bị 401.
- Trước khi lên production: tạo bucket + Access app production, điền AUD, deploy, thêm
  `Sitemap: https://qiching.org/bai-viet/sitemap.xml` vào `public/robots.txt` (cần build/deploy site),
  khai sitemap đó trên Search Console.
- Sửa template/CSS trang public → đổi `PHIEN_BAN_GIAO_DIEN` (`admin/worker/templates/layout.ts`):
  sau deploy, cron (≤ 5 phút) tự render lại các bài published; muốn ngay thì `POST /api/render-lai`.
  Bài đang có thay đổi chưa publish giữ HTML cũ tới khi bấm Publish lại.
- **Phát hành production đầu tiên (2026-11-03)**, commit `0d1507f4c63b5e4945109f7bde68d665e7652652`
  (= `origin/main`):
  - Worker `qiching-content` version `6f2be32e-a53c-413d-b39a-1dc6c0282637`; 6 bài hướng dẫn nhập
    bằng API với ngày đăng 03/10/2026.
  - Site: build một lần, upload UAT (`817844e3`) → smoke test → upload nguyên `dist/` lên production
    (`b035d777`); `shasum -c` khớp 5 file `dist/index.html` + `dist/assets/*` trước khi upload.
  - Smoke test production: các trang chính 200, menu có "Bài viết", `/huong-dan/*` 301 sang bài
    tương ứng, `robots.txt` có sitemap bài viết, trang bài không `noindex`, canonical đúng.
- Rollback: `wrangler rollback --env uat` (code). Dữ liệu bài có bản backup ở `backups/` trong bucket
  trước mỗi lần publish/gỡ/xoá.
