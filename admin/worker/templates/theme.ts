/**
 * Giao diện trang bài viết public — dựng lại đúng khung của SPA (mục 7 file 15): `.app-shell`
 * + `.app-header` + `.app-nav` (App.css), khung giấy cổ `.theme-stitch` + thẻ `.the` 4 góc
 * (stitch-theme.css). Token màu CHÉP từ `src/index.css` và khối `.theme-stitch` của
 * `src/ui/stitch-theme.css`; test `cauHinh.test.ts` đối chiếu để hai nơi không lệch nhau.
 */

export const TOKEN_SANG = {
  "--bg": "#f7f5f0",
  "--bg-elevated": "#ffffff",
  "--text": "#1c1a17",
  "--text-dim": "#6b6459",
  "--border": "#ddd6c9",
  "--accent": "#8a5a2b",
  "--accent-text": "#ffffff",
} as const;

export const TOKEN_TOI = {
  "--bg": "#1b1815",
  "--bg-elevated": "#262220",
  "--text": "#ede8e0",
  "--text-dim": "#a89f90",
  "--border": "#423c34",
  "--accent": "#d19a5c",
  "--accent-text": "#1b1815",
} as const;

/** Bảng màu "Địa Thiên Thái" — luôn sáng, kể cả khi trình duyệt ở dark mode (giống site). */
export const TOKEN_STITCH = {
  "--bg": "#fff9ed",
  "--bg-elevated": "#f4ebd0",
  "--text": "#1a1a1a",
  "--text-dim": "#4a4a4a",
  "--border": "rgba(74, 74, 74, 0.28)",
  "--accent": "#a12d2e",
  "--accent-text": "#ffffff",
} as const;

const khaiBao = (token: Record<string, string>) =>
  Object.entries(token)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");

// Font self-host của site (EB Garamond, SIL OFL) — cùng file, cùng unicode-range với
// `src/ui/stitch-theme.css`. Đường dẫn tương đối: trang bài viết nằm cùng origin qiching.org.
const UNICODE = {
  latin:
    "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
  "latin-ext":
    "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF",
  vietnamese:
    "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB",
};

const FONT_FACE = (["normal", "italic"] as const)
  .flatMap((kieu) =>
    Object.entries(UNICODE).map(
      ([subset, range]) =>
        `@font-face{font-family:'EB Garamond';font-style:${kieu};font-weight:400 800;font-display:swap;src:url('/fonts/eb-garamond-${subset}-${kieu}-400_800.woff2') format('woff2');unicode-range:${range}}`,
    ),
  )
  .join("\n");

/** Hai subset cần ngay khi vẽ trang đầu — giống `index.html` của site. */
export const PRELOAD_FONT = ["latin", "vietnamese"]
  .map(
    (s) =>
      `<link rel="preload" as="font" type="font/woff2" crossorigin href="/fonts/eb-garamond-${s}-normal-400_800.woff2">`,
  )
  .join("\n");

// Thứ tự rule giữ như site: App.css trước, stitch-theme.css sau — `.theme-stitch` đè padding của
// `.app-shell` (vì thế trên mobile thẻ `.the` sát mép màn hình, đúng như các trang khác).
export const CSS = `${FONT_FACE}
:root{color-scheme:light dark;${khaiBao(TOKEN_SANG)}}
@media (prefers-color-scheme:dark){:root{${khaiBao(TOKEN_TOI)}}}
*{box-sizing:border-box}
html{font-size:106.25%}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--text);min-height:100vh;display:flex;flex-direction:column}
h1,h2,h3{margin:0 0 .5em;font-weight:600}
.app-shell{flex:1;display:flex;flex-direction:column;max-width:1200px;width:100%;margin:0 auto;padding:0 16px 32px}
.app-header{display:flex;align-items:baseline;justify-content:flex-start;flex-wrap:wrap;gap:8px;padding:20px 0 12px}
.app-header .ten-site{font-size:1.4rem;font-weight:600;color:#5c3d2e;margin:0;text-decoration:none}
.app-slogan{display:none;font-size:15px;font-weight:400;color:#8a7a6a;margin-left:18px}
@media (min-width:768px){.app-slogan{display:inline}}
.app-nav{display:flex;gap:4px;border-bottom:1px solid var(--border);margin-bottom:20px;flex-wrap:wrap}
.app-nav a{border-bottom:2px solid transparent;padding:10px 14px;color:var(--text-dim);font-size:.95rem;text-decoration:none}
.app-nav a.active{color:var(--accent);border-bottom-color:var(--accent);font-weight:600}
.the{background:var(--bg-elevated);border:1px solid var(--border);border-radius:10px;padding:16px 18px;margin-bottom:16px}
.nut{display:inline-block;padding:7px 16px;border-radius:6px;border:1px solid var(--accent);background:var(--accent);color:var(--accent-text);font-weight:600;text-decoration:none;margin:0 8px 8px 0}
.nut.phu{background:transparent;color:var(--accent)}
.theme-stitch{${khaiBao(TOKEN_STITCH)};font-family:"EB Garamond","Times New Roman",serif;color:var(--text);background-color:var(--bg);background-image:radial-gradient(circle at 20% 20%,rgba(197,160,33,.07) 0,transparent 30%),radial-gradient(circle at 80% 5%,rgba(161,45,46,.06) 0,transparent 26%);padding:4px 0 8px}
.theme-stitch .the{border-radius:0;border-color:var(--border);box-shadow:inset 0 1px 8px rgba(26,26,26,.07);position:relative}
.theme-stitch .the::before,.theme-stitch .the::after{content:"";position:absolute;width:12px;height:12px;border:1px solid var(--text-dim);pointer-events:none}
.theme-stitch .the::before{top:4px;left:4px;border-right:none;border-bottom:none}
.theme-stitch .the::after{bottom:4px;right:4px;border-left:none;border-top:none}
.theme-stitch .the h1,.theme-stitch .the h2,.theme-stitch .tieu-de-the{font-size:.8rem;font-weight:600;text-transform:uppercase;letter-spacing:.13em;color:var(--text);border-bottom:1px solid rgba(74,74,74,.15);padding-bottom:8px;margin:0 0 18px}
.theme-stitch .nut{border-radius:0;border:0;text-transform:uppercase;letter-spacing:.06em;padding:12px 18px}
.theme-stitch .nut.phu{background:transparent;border:1px solid var(--accent);color:var(--accent)}
.ghi-chu{font-size:.85rem;color:var(--text-dim)}
.anh-bia{margin:0 0 16px}
.anh-bia img{width:100%;height:auto;display:block}
.noi-dung h3{font-size:1.05rem;margin:1.2em 0 .4em}
.noi-dung h4{font-size:1rem;margin:1em 0 .3em}
.noi-dung img{max-width:100%;height:auto}
.noi-dung figure{margin:16px 0;text-align:center}
.noi-dung figcaption{font-size:.85rem;color:var(--text-dim);font-style:italic;margin-top:6px}
.noi-dung blockquote{margin:16px 0;padding:4px 16px;border-left:2px solid var(--accent);font-style:italic}
.noi-dung pre{overflow-x:auto;padding:12px;background:var(--bg);border:1px solid var(--border);font-size:.85rem}
.noi-dung code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.88em}
.noi-dung hr{border:0;border-top:1px solid var(--border);margin:24px 0}
.bang-cuon{overflow-x:auto;margin:12px 0}
.bang-cuon table{width:100%;border-collapse:collapse;font-size:.88rem}
.bang-cuon th,.bang-cuon td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:left}
.bang-cuon th{color:var(--text-dim);font-weight:600;font-size:.78rem;text-transform:uppercase}
main{width:100%;max-width:1040px;margin:0 auto}
.theme-stitch main a:not(.nut){color:#5c3d2e;text-decoration-color:rgba(92,61,46,.35);text-underline-offset:3px}
.theme-stitch main a:not(.nut):visited{color:#6e4a3b}
.theme-stitch main a:not(.nut):hover{color:var(--accent);text-decoration-color:currentColor}
.ghi-chu{font-size:.8rem;color:#7a6f63}
.gioi-thieu{color:var(--text-dim);margin:0 0 16px}
.cong-cu{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin:0 0 4px}
.hang-chip{display:flex;flex-wrap:wrap;gap:8px}
.chip-loc{display:inline-flex;align-items:center;padding:5px 12px;border-radius:999px;border:1px solid var(--border);background:transparent;color:var(--text-dim);font:inherit;font-size:.78rem;font-weight:600;line-height:1.3;cursor:pointer}
.chip-loc[aria-pressed="true"]{border-color:var(--accent);color:var(--accent)}
.o-tim{flex:1 1 220px;max-width:320px;font:inherit;font-size:.9rem;padding:6px 0;border:0;border-bottom:1px solid rgba(74,74,74,.5);background:transparent;color:var(--text)}
.o-tim:focus{outline:none;border-bottom-color:var(--accent)}
.danh-sach-bai{list-style:none;padding:0;margin:0}
.danh-sach-bai li{padding:16px 0;border-top:1px solid rgba(74,74,74,.15)}
.danh-sach-bai .ghi-chu{margin:0 0 4px}
.theme-stitch .the .danh-sach-bai h2{font-size:1.1rem;text-transform:none;letter-spacing:0;border:0;padding:0;margin:0 0 4px;line-height:1.3}
.theme-stitch .the .danh-sach-bai h2 a{color:#3d2a20;text-decoration:none}
.theme-stitch .the .danh-sach-bai h2 a:visited{color:#5a4033}
.theme-stitch .the .danh-sach-bai h2 a:hover{color:var(--accent);text-decoration:underline}
.danh-sach-bai .mo-ta{margin:0;font-size:.95rem;color:var(--text-dim)}
.khong-thay{color:var(--text-dim);font-style:italic}`;
