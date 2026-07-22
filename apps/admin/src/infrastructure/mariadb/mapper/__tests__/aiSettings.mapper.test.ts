import { describe, expect, it } from "vitest";
import { AiProvider } from "../../../../application/usecases/aiSettings/aiProvider.ts";
import { AiSettingsMapper } from "../aiSettings.mapper.ts";
import { AI_SETTINGS_ROW_ID, AiSettingsRowMapper } from "../aiSettingsRow.mapper.ts";

describe("AiSettingsMapper", () => {
  const mapper = new AiSettingsMapper();

  it("正常系: 既知のプロバイダの行を設定へ写す", () => {
    expect(mapper.map({ id: "default", provider: "OPENAI", model: "gpt-x" })).toEqual({
      provider: AiProvider.OpenAI,
      model: "gpt-x",
    });
  });

  it("異常系: 未知のプロバイダは未設定（null）として扱う", () => {
    expect(mapper.map({ id: "default", provider: "LLAMA", model: "whatever" })).toBeNull();
  });
});

describe("AiSettingsRowMapper", () => {
  const mapper = new AiSettingsRowMapper();

  it("正常系: 固定の主キーを持つ挿入行を作る", () => {
    expect(mapper.map({ provider: AiProvider.Gemini, model: "gemini-x" })).toEqual({
      id: AI_SETTINGS_ROW_ID,
      provider: "GEMINI",
      model: "gemini-x",
    });
  });
});

describe("AiSettings のマッパー往復", () => {
  const toRow = new AiSettingsRowMapper();
  const toDomain = new AiSettingsMapper();

  it("正常系: 設定 → 行 → 設定 で内容が保たれる", () => {
    const settings = { provider: AiProvider.Anthropic, model: "claude-x" };
    expect(toDomain.map(toRow.map(settings))).toEqual(settings);
  });
});
