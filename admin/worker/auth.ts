import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { Env } from "./env";
import { LoiApi } from "./http";

/**
 * Xác thực request API admin bằng JWT mà Cloudflare Access gắn vào `Cf-Access-Jwt-Assertion`
 * (mục 5.2 file 15). Verify CHỮ KÝ + `aud` + `iss` độc lập với Access — phòng trường hợp route
 * hay policy Access bị cấu hình sai thì Worker vẫn không mở cửa.
 *
 * Khác TDC: không có shared secret (`X-Admin-Key`) và không tin header danh tính do client tự
 * khai (`X-Actor-Email`) — email chỉ lấy từ JWT đã verify.
 */

// JWKS cache theo isolate; `createRemoteJWKSet` tự cache khoá và tự tải lại khi Access xoay khoá.
const boNhoJwks = new Map<string, JWTVerifyGetKey>();

function jwksCua(teamDomain: string): JWTVerifyGetKey {
  let jwks = boNhoJwks.get(teamDomain);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`https://${teamDomain}/cdn-cgi/access/certs`));
    boNhoJwks.set(teamDomain, jwks);
  }
  return jwks;
}

/** Trả email người dùng đã đăng nhập; ném `LoiApi` 401/500 nếu không xác thực được. */
export async function xacThucAccess(req: Request, env: Env): Promise<string> {
  // Chỉ cho `wrangler dev` (ENVIRONMENT=local qua `.dev.vars.dev`) — wrangler.jsonc của
  // production/uat không bao giờ khai ENVIRONMENT=local, có test khẳng định điều đó.
  if (env.ENVIRONMENT === "local" && env.DEV_AUTH_EMAIL) return env.DEV_AUTH_EMAIL;

  // Fail closed: thiếu cấu hình thì từ chối tất cả, không bao giờ "tạm cho qua".
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    throw new LoiApi(500, "Chưa cấu hình Cloudflare Access (ACCESS_TEAM_DOMAIN / ACCESS_AUD)");
  }
  const token = req.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) throw new LoiApi(401, "Chưa đăng nhập");

  try {
    const { payload } = await jwtVerify(token, jwksCua(env.ACCESS_TEAM_DOMAIN), {
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
      audience: env.ACCESS_AUD,
    });
    if (typeof payload.email !== "string" || !payload.email) throw new Error("JWT không có email");
    return payload.email;
  } catch {
    throw new LoiApi(401, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
  }
}
