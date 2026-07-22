import { describe, expect, it } from "vitest";
import { AiProvider } from "../../../../application/usecases/aiSettings/aiProvider.ts";
import { AiCredentialMapper, type AiCredentialRow } from "../aiCredential.mapper.ts";

/**
 * テスト用の行を作る。
 * @param overrides - 差し替えたい列。
 * @returns `ai_credentials` の 1 行。
 */
function row(overrides: Partial<AiCredentialRow> = {}): AiCredentialRow {
  return {
    provider: AiProvider.OpenAI,
    secret: "v1.aaa.bbb.ccc",
    hint: "wxyz",
    updatedAt: "2026-07-22 18:30:00",
    ...overrides,
  };
}

describe("AiCredentialMapper", () => {
  const mapper = new AiCredentialMapper();

  it("正常系: 行を要約へ写す（時刻は DB の文字列のまま）", () => {
    const summary = mapper.map(row());
    expect(summary).toEqual({
      provider: AiProvider.OpenAI,
      hint: "wxyz",
      updatedAt: "2026-07-22 18:30:00",
      usable: false,
    });
  });

  it("正常系: 暗号文（secret）を要約に含めない", () => {
    const summary = mapper.map(row());
    expect(JSON.stringify(summary)).not.toContain("v1.aaa.bbb.ccc");
  });

  it("正常系: 開封できた行は usable=true で写す", () => {
    expect(mapper.mapWith(row(), true)?.usable).toBe(true);
  });

  it("異常系: 未知のプロバイダの行は null にして無視させる", () => {
    expect(mapper.map(row({ provider: "PALM" }))).toBeNull();
  });
});
