import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { BasicAuthGuard } from "../../../infrastructure/crypto/basicAuthGuard.ts";
import { basicAuth, isOpenPath } from "../basicAuth.ts";

/** 認証を課したミニアプリ（本物と同じくミドルウェアを先に置く）。 */
function app(credentials: string | null): Hono {
  const hono = new Hono();
  hono.use("*", basicAuth(new BasicAuthGuard(credentials)));
  hono.get("/health", (c) => c.text("ok"));
  hono.post("/internal/ranking/refresh", (c) => c.text("ok"));
  hono.get("/issues", (c) => c.text("secret"));
  return hono;
}

/** `"user:pass"` を Basic ヘッダの形にする。 */
function header(credentials: string): string {
  return `Basic ${Buffer.from(credentials, "utf8").toString("base64")}`;
}

describe("isOpenPath", () => {
  it("正常系: 機械が叩く口は認証を免除する", () => {
    // /health を 401 にすると k8s の readiness が通らず、デプロイそのものが失敗する。
    expect(isOpenPath("/health")).toBe(true);
    // /internal/* は共有シークレットで別に守られている（そちらは未設定なら誰も通さない）。
    expect(isOpenPath("/internal/schedule/tick")).toBe(true);
    expect(isOpenPath("/internal/ranking/refresh")).toBe(true);
  });

  it("異常系: 画面は免除しない", () => {
    expect(isOpenPath("/")).toBe(false);
    expect(isOpenPath("/issues")).toBe(false);
    expect(isOpenPath("/settings/ai")).toBe(false);
  });
});

describe("basicAuth ミドルウェア", () => {
  it("異常系: 資格情報が無ければ画面を 401 で拒む", async () => {
    const response = await app("admin:s3cret").request("/issues");

    expect(response.status).toBe(401);
    // ブラウザに入力ダイアログを出させる。
    expect(response.headers.get("WWW-Authenticate")).toContain("Basic");
  });

  it("正常系: 正しい資格情報なら画面を通す", async () => {
    const response = await app("admin:s3cret").request("/issues", {
      headers: { authorization: header("admin:s3cret") },
    });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("secret");
  });

  it("正常系: 認証を掛けていても /health と /internal は素通しする", async () => {
    const guarded = app("admin:s3cret");

    expect((await guarded.request("/health")).status).toBe(200);
    expect((await guarded.request("/internal/ranking/refresh", { method: "POST" })).status).toBe(
      200,
    );
  });

  it("正常系: 未設定なら全部素通しする（これまでどおり動く）", async () => {
    expect((await app(null).request("/issues")).status).toBe(200);
  });
});
