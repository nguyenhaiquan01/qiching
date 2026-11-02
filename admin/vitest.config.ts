import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      // Logic thuần dùng chung Worker + SPA — chạy trên Node, nhanh.
      { test: { name: "shared", include: ["test/shared/**/*.test.ts"] } },
      // Handler thật chạy trong workerd (Miniflare) với R2 giả lập, cấu hình env `test` của wrangler.jsonc.
      {
        plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc", environment: "test" } })],
        test: { name: "worker", include: ["test/worker/**/*.test.ts"] },
      },
    ],
  },
});
