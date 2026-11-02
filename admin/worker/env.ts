/** Binding + biến môi trường — khai trong `wrangler.jsonc`. Tự khai thay vì dùng Env do
 * `wrangler types` sinh, vì bản sinh tự động là union literal theo từng env (khó so sánh với
 * "local") và không biết `DEV_AUTH_EMAIL` (chỉ có trong `.dev.vars.dev` khi chạy local). */
export interface Env {
  R2: R2Bucket;
  ASSETS: Fetcher;
  /** `production` | `uat` | `test` | `local` (chỉ `wrangler dev` qua `.dev.vars.dev`). */
  ENVIRONMENT: string;
  ADMIN_HOST: string;
  PUBLIC_ORIGIN: string;
  CANONICAL_ORIGIN: string;
  NOINDEX: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  /** Chỉ được đọc khi `ENVIRONMENT === "local"` — xem `auth.ts`. */
  DEV_AUTH_EMAIL?: string;
}
