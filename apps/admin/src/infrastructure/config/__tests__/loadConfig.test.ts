import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../loadConfig.ts";

/** publish 系の env をまとめて消す。 */
function clearPublishEnv(): void {
  delete process.env.CLARISSE_PUBLISH_ENV;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_D1_DATABASE_ID;
}

/** R2 系の env をまとめて消す。 */
function clearR2Env(): void {
  delete process.env.R2_ACCOUNT_ID;
  delete process.env.R2_BUCKET;
  delete process.env.R2_ACCESS_KEY_ID;
  delete process.env.R2_SECRET_ACCESS_KEY;
  delete process.env.R2_PUBLIC_BASE_URL;
}

/** reader（公開ページ）の env を消す。 */
function clearReaderEnv(): void {
  delete process.env.READER_BASE_URL;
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
    clearR2Env();
    clearReaderEnv();
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("正常系: publish 系 env が未設定なら cloudflare は null になる", () => {
    expect(loadConfig().cloudflare).toBeNull();
  });

  it("正常系: publish 系 4 つが揃えば cloudflare を解決する", () => {
    process.env.CLARISSE_PUBLISH_ENV = "staging";
    process.env.CLOUDFLARE_ACCOUNT_ID = "acc-123";
    process.env.CLOUDFLARE_API_TOKEN = "tok-456";
    process.env.CLOUDFLARE_D1_DATABASE_ID = "db-789";

    expect(loadConfig().cloudflare).toEqual({
      env: "staging",
      accountId: "acc-123",
      apiToken: "tok-456",
      databaseId: "db-789",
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
    // account id / api token / database id を欠いた誤設定。
    expect(() => loadConfig()).toThrow();
  });

  it("正常系: R2 系 env が未設定なら r2 は null になる", () => {
    expect(loadConfig().r2).toBeNull();
  });

  it("正常系: R2 系 5 つが揃えば r2 を解決し、公開 URL 末尾のスラッシュを落とす", () => {
    process.env.R2_ACCOUNT_ID = "acct1";
    process.env.R2_BUCKET = "clarisse-images";
    process.env.R2_ACCESS_KEY_ID = "AKIA";
    process.env.R2_SECRET_ACCESS_KEY = "secret";
    process.env.R2_PUBLIC_BASE_URL = "https://img.clarisse.example/";

    expect(loadConfig().r2).toEqual({
      accountId: "acct1",
      bucket: "clarisse-images",
      accessKeyId: "AKIA",
      secretAccessKey: "secret",
      publicBaseUrl: "https://img.clarisse.example",
    });
  });

  it("正常系: READER_BASE_URL が未設定なら reader は null になる（起動はできる）", () => {
    expect(loadConfig().reader).toBeNull();
  });

  it("正常系: READER_BASE_URL があれば reader の基底 URL を解決する", () => {
    process.env.READER_BASE_URL = "https://stg.clarisse.news";

    expect(loadConfig().reader).toEqual({ baseUrl: "https://stg.clarisse.news" });
  });

  it("異常系: READER_BASE_URL が URL でなければ例外を投げる", () => {
    process.env.READER_BASE_URL = "not-a-url";

    expect(() => loadConfig()).toThrow();
  });

  it("正常系: CLARISSE_SCHEDULE_TOKEN が未設定なら null になる（起動口は閉じる）", () => {
    expect(loadConfig().schedule.tickToken).toBeNull();
  });

  it("正常系: CLARISSE_SCHEDULE_TOKEN があればティッカーの共有シークレットとして解決する", () => {
    process.env.CLARISSE_SCHEDULE_TOKEN = "tick-token";

    expect(loadConfig().schedule.tickToken).toBe("tick-token");
  });

  it("異常系: R2 設定が一部だけなら例外を投げる", () => {
    process.env.R2_ACCOUNT_ID = "acct1";
    // 残り 4 つを欠いた誤設定。
    expect(() => loadConfig()).toThrow();
  });
});
