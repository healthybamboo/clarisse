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
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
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

  it("正常系: AI の鍵が 1 つも無ければ全て null になる（AI 無しでも起動できる）", () => {
    expect(loadConfig().ai).toEqual({
      anthropicApiKey: null,
      openAiApiKey: null,
      geminiApiKey: null,
    });
  });

  it("正常系: 設定済みのプロバイダの鍵だけを解決する", () => {
    process.env.OPENAI_API_KEY = "sk-openai-test";
    process.env.GEMINI_API_KEY = "gemini-test";

    expect(loadConfig().ai).toEqual({
      anthropicApiKey: null,
      openAiApiKey: "sk-openai-test",
      geminiApiKey: "gemini-test",
    });
  });

  it("異常系: publish 設定が一部だけなら例外を投げる", () => {
    process.env.CLARISSE_PUBLISH_ENV = "production";
    // account id / api token を欠いた誤設定。
    expect(() => loadConfig()).toThrow();
  });
});
