import { env as envTest } from "cloudflare:test";
import { SignJWT, exportJWK, generateKeyPair, type CryptoKey } from "jose";
import { vi } from "vitest";
import type { Env } from "../../worker/env";
import worker from "../../worker/index";

export const env = envTest as unknown as Env;
export const ADMIN = `https://${env.ADMIN_HOST}`;
export const PUBLIC = env.PUBLIC_ORIGIN;
export const EMAIL = "admin@qiching.test";

/** Xoá sạch bucket — gọi ở `beforeEach` để mỗi test bắt đầu từ R2 trống. */
export async function donR2(): Promise<void> {
  let cursor: string | undefined;
  do {
    const trang = await env.R2.list({ cursor });
    if (trang.objects.length) await env.R2.delete(trang.objects.map((o) => o.key));
    cursor = trang.truncated ? trang.cursor : undefined;
  } while (cursor);
}

let khoaKy: CryptoKey | null = null;

/** Giả lập Access: tự sinh cặp khoá, trả JWKS cho đúng URL certs của team domain test. */
export async function caiDatAccess(): Promise<void> {
  if (khoaKy) return;
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  khoaKy = privateKey;
  const jwk = { ...(await exportJWK(publicKey)), kid: "khoa-test", alg: "RS256", use: "sig" };
  const fetchGoc = globalThis.fetch;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`) return Response.json({ keys: [jwk] });
    return fetchGoc(input, init);
  });
}

export async function taoToken(
  tuy: { email?: string | null; aud?: string; iss?: string; hetHan?: string; khoa?: CryptoKey } = {},
): Promise<string> {
  const jwt = new SignJWT(tuy.email === null ? {} : { email: tuy.email ?? EMAIL })
    .setProtectedHeader({ alg: "RS256", kid: "khoa-test" })
    .setIssuedAt()
    .setIssuer(tuy.iss ?? `https://${env.ACCESS_TEAM_DOMAIN}`)
    .setAudience(tuy.aud ?? env.ACCESS_AUD)
    .setExpirationTime(tuy.hetHan ?? "1h");
  return jwt.sign(tuy.khoa ?? khoaKy!);
}

export function goiWorker(req: Request, envDung: Env = env): Promise<Response> {
  return worker.fetch(req as Parameters<typeof worker.fetch>[0], envDung);
}

/** Gọi API admin như trình duyệt đã đăng nhập qua Access. */
export async function api(
  duongDan: string,
  init: RequestInit & { token?: string | null; json?: unknown } = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = init.token === undefined ? await taoToken() : init.token;
  if (token) headers.set("Cf-Access-Jwt-Assertion", token);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.json);
  }
  return goiWorker(new Request(`${ADMIN}${duongDan}`, { ...init, headers, body }));
}

export function trangPublic(duongDan: string, init: RequestInit = {}): Promise<Response> {
  return goiWorker(new Request(`${PUBLIC}${duongDan}`, { redirect: "manual", ...init }));
}

export const BAI_DU = {
  type: "seo",
  title: "Quẻ Càn là gì? Ý nghĩa quẻ Thuần Càn trong Kinh Dịch",
  slug: "que-can-la-gi",
  description:
    "Tìm hiểu quẻ Thuần Càn: hình quẻ, Thoán từ, Hào từ và cách luận quẻ Càn khi gieo được trong thực tế hằng ngày của bạn đọc.",
  markdown: "# Mở đầu\n\nQuẻ Càn gồm sáu hào dương. Xem [quẻ Càn](/64-que/1-thuan-can).\n\n## Thoán từ\n\nNguyên, hanh, lợi, trinh.",
  authorName: "QIChing",
};

export type BaiJson = { article: import("../../shared/types").Article };

export async function taoVaPublish(ghiDe: Partial<typeof BAI_DU> = {}): Promise<BaiJson["article"]> {
  const tao = await api("/api/articles", { method: "POST", json: { ...BAI_DU, ...ghiDe } });
  const { article } = (await tao.json()) as BaiJson;
  const pub = await api(`/api/articles/${article.id}/publish`, { method: "POST" });
  if (pub.status !== 200) throw new Error(`publish lỗi ${pub.status}: ${await pub.text()}`);
  return ((await pub.json()) as BaiJson).article;
}
