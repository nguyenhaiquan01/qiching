import { generateKeyPair } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { ADMIN, EMAIL, api, caiDatAccess, env, goiWorker, taoToken } from "./troGiup";

beforeAll(caiDatAccess);

describe("xác thực Cloudflare Access", () => {
  it("JWT hợp lệ → biết người đang đăng nhập", async () => {
    const res = await api("/api/me");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ email: EMAIL });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("không có JWT → 401", async () => {
    expect((await api("/api/me", { token: null })).status).toBe(401);
  });

  it.each([
    ["sai audience (JWT của app Access khác)", () => taoToken({ aud: "app-khac" })],
    ["sai issuer (team khác)", () => taoToken({ iss: "https://ke-khac.cloudflareaccess.com" })],
    ["hết hạn", () => taoToken({ hetHan: "-1m" })],
    ["không có email", () => taoToken({ email: null })],
    ["ký bằng khoá lạ", async () => taoToken({ khoa: (await generateKeyPair("RS256")).privateKey })],
    ["chuỗi rác", async () => "abc.def.ghi"],
  ])("%s → 401", async (_ten, sinhToken) => {
    expect((await api("/api/me", { token: await sinhToken() })).status).toBe(401);
  });

  it("thiếu cấu hình Access → 500 cho mọi request (fail closed)", async () => {
    const req = new Request(`${ADMIN}/api/me`, { headers: { "Cf-Access-Jwt-Assertion": await taoToken() } });
    const res = await goiWorker(req, { ...env, ACCESS_AUD: "" });
    expect(res.status).toBe(500);
  });

  it("DEV_AUTH_EMAIL bị bỏ qua ngoài môi trường local", async () => {
    const req = new Request(`${ADMIN}/api/me`);
    expect((await goiWorker(req, { ...env, DEV_AUTH_EMAIL: "ai@cung.duoc" })).status).toBe(401);
    const local = await goiWorker(req, { ...env, ENVIRONMENT: "local", DEV_AUTH_EMAIL: "dev@local" });
    expect(await local.json()).toMatchObject({ email: "dev@local" });
  });

  it("request ghi từ origin lạ → 403", async () => {
    const res = await api("/api/articles", {
      method: "POST",
      json: { title: "x" },
      headers: { Origin: "https://evil.example" },
    });
    expect(res.status).toBe(403);
  });

  it("API không tồn tại trên host public", async () => {
    const res = await goiWorker(new Request(`${env.PUBLIC_ORIGIN}/api/me`));
    expect(res.status).toBe(404);
  });
});
