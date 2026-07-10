import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../loadConfig.ts";

/** publish 系の env をまとめて消す。 */
function clearPublishEnv(): void {
  delete process.env.CLARISSE_PUBLISH_ENV;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;
}

describe("loadConfig", () => {
  const original = { ...process.env };

  beforeEach(() => {
    clearPublishEnv();
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("正常系: publish 系 env が未設定なら cloudflare は null になる", () => {
    expect(loadConfig().cloudflare).toBeNull();
  });

  it("正常系: publish 系 3 つが揃えば cloudflare を解決する", () => {
    process.env.CLARISSE_PUBLISH_ENV = "staging";
    process.env.CLOUDFLARE_ACCOUNT_ID = "acc-123";
    process.env.CLOUDFLARE_API_TOKEN = "tok-456";

    expect(loadConfig().cloudflare).toEqual({
      env: "staging",
      accountId: "acc-123",
      apiToken: "tok-456",
    });
  });

  it("異常系: publish 設定が一部だけなら例外を投げる", () => {
    process.env.CLARISSE_PUBLISH_ENV = "production";
    // account id / api token を欠いた誤設定。
    expect(() => loadConfig()).toThrow();
  });
});
