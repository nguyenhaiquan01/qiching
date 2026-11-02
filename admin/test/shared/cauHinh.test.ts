/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MENU } from "../../worker/templates/layout";
import { TOKEN_SANG, TOKEN_STITCH, TOKEN_TOI } from "../../worker/templates/theme";

const doc = (duongDan: string) => readFileSync(new URL(duongDan, import.meta.url), "utf-8");

// Comment trong wrangler.jsonc đều nằm riêng một dòng — bỏ dòng `//` là ra JSON (không đụng
// tới `https://` nằm trong chuỗi).
const wrangler = JSON.parse(
  doc("../../wrangler.jsonc")
    .split("\n")
    .filter((d) => !/^\s*\/\//.test(d))
    .join("\n"),
);

describe("wrangler.jsonc", () => {
  const moiEnv: [string, { vars?: Record<string, string>; routes?: unknown[] }][] = [
    ["production", wrangler],
    ...Object.entries(wrangler.env as Record<string, { vars?: Record<string, string> }>),
  ];

  it.each(moiEnv)("%s không bao giờ bật được đường tắt đăng nhập local", (_ten, cfg) => {
    expect(cfg.vars?.ENVIRONMENT).not.toBe("local");
    expect(cfg.vars).not.toHaveProperty("DEV_AUTH_EMAIL");
  });

  it("mọi request đi qua code dispatch trước static assets", () => {
    expect(wrangler.assets.run_worker_first).toBe(true);
  });

  it("env test không có route — lỡ deploy cũng không giành domain production", () => {
    expect(wrangler.env.test.routes).toEqual([]);
  });

  it("route public chỉ phủ /bai-viet, không lan sang site chính", () => {
    const route = [...wrangler.routes, ...wrangler.env.uat.routes]
      .filter((r: { custom_domain?: boolean }) => !r.custom_domain)
      .map((r: { pattern: string }) => r.pattern);
    for (const r of route) expect(r).toMatch(/^(uat\.)?qiching\.org\/bai-viet\*$/);
  });
});

describe("theme trang bài viết", () => {
  // Lấy khối `:root {...}` đầu tiên và khối dark mode của site chính.
  const css = doc("../../../src/index.css");
  const token = (khoi: string) =>
    Object.fromEntries([...khoi.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const sang = token(css.slice(css.indexOf(":root {"), css.indexOf("@media (prefers-color-scheme: dark)")));
  const toi = token(css.slice(css.indexOf("@media (prefers-color-scheme: dark)")));

  it("token màu sáng khớp src/index.css", () => {
    for (const [k, v] of Object.entries(TOKEN_SANG)) expect(sang[k], k).toBe(v);
  });

  it("token màu tối khớp src/index.css", () => {
    for (const [k, v] of Object.entries(TOKEN_TOI)) expect(toi[k], k).toBe(v);
  });
});

describe("iframe xem trước", () => {
  it("không bao giờ được chạy script (allow-same-origin + allow-scripts = tự gỡ sandbox)", () => {
    const sandbox = [...doc("../../web/components/KhungXemTruoc.tsx").matchAll(/<iframe[^>]*\ssandbox="([^"]*)"/g)].map((m) => m[1]);
    expect(sandbox).toEqual(["allow-same-origin"]);
  });
});

describe("trang bài viết khớp giao diện site", () => {
  it("token theme-stitch khớp src/ui/stitch-theme.css", () => {
    const stitch = doc("../../../src/ui/stitch-theme.css");
    const khoi = stitch.slice(stitch.indexOf(".theme-stitch {"), stitch.indexOf("}", stitch.indexOf(".theme-stitch {")));
    for (const [k, v] of Object.entries(TOKEN_STITCH)) expect(khoi, k).toContain(`${k}: ${v};`);
  });

  it("menu giống hệt TRANG ở src/App.tsx", () => {
    const app = doc("../../../src/App.tsx");
    const trang = app.slice(app.indexOf("const TRANG = ["), app.indexOf("] as const;"));
    const menuSite = [...trang.matchAll(/nhan: "([^"]+)", duongDan: "([^"]+)"/g)].map((m) => ({ nhan: m[1], duongDan: m[2] }));
    expect(MENU).toEqual(menuSite);
  });
});
