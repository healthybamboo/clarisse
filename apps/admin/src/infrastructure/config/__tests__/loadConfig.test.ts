import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../loadConfig.ts";

/** publish 系の env をまとめて消す。 */
function clearPublishEnv(): void {
  delete process.env.CLARISSE_PUBLISH_ENV;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;
}

/** AI 系の env をまとめて消す。 */
function clearAiEnv(): void {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.CLARISSE_AI_MODEL;
}

describe("loadConfig", () => {
  const original = { ...process.env };

  beforeEach(() => {
    clearPublishEnv();
    clearAiEnv();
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

  it("正常系: ANTHROPIC_API_KEY が無ければ anthropic は null になる（AI 無しでも起動できる）", () => {
    expect(loadConfig().anthropic).toBeNull();
  });

  it("正常系: ANTHROPIC_API_KEY があれば既定モデルとともに解決する", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test";

    expect(loadConfig().anthropic).toEqual({
      apiKey: "sk-ant-test",
      model: "claude-opus-4-8",
    });
  });

  it("正常系: CLARISSE_AI_MODEL で使用モデルを差し替えられる", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test";
    process.env.CLARISSE_AI_MODEL = "claude-sonnet-5";

    expect(loadConfig().anthropic?.model).toBe("claude-sonnet-5");
  });

  it("異常系: publish 設定が一部だけなら例外を投げる", () => {
    process.env.CLARISSE_PUBLISH_ENV = "production";
    // account id / api token を欠いた誤設定。
    expect(() => loadConfig()).toThrow();
  });
});
