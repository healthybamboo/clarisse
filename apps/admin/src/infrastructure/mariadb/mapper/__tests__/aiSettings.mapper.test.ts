import { describe, expect, it } from "vitest";
import { AiEffort } from "../../../../application/usecases/aiSettings/aiEffort.ts";
import { AiProvider } from "../../../../application/usecases/aiSettings/aiProvider.ts";
import { AiSettingsMapper } from "../aiSettings.mapper.ts";
import { AI_SETTINGS_ROW_ID, AiSettingsRowMapper } from "../aiSettingsRow.mapper.ts";

describe("AiSettingsMapper", () => {
  const mapper = new AiSettingsMapper();

  it("正常系: 既知のプロバイダの行を設定へ写す", () => {
    expect(
      mapper.map({ id: "default", provider: "OPENAI", model: "gpt-x", effort: "medium" }),
    ).toEqual({
      provider: AiProvider.OpenAI,
      model: "gpt-x",
      effort: AiEffort.Medium,
    });
  });

  it("正常系: 未知の effort は既定（high）として扱う", () => {
    expect(
      mapper.map({ id: "default", provider: "ANTHROPIC", model: "claude-x", effort: "turbo" })
        ?.effort,
    ).toBe(AiEffort.High);
  });

  it("異常系: 未知のプロバイダは未設定（null）として扱う", () => {
    expect(
      mapper.map({ id: "default", provider: "LLAMA", model: "whatever", effort: "high" }),
    ).toBeNull();
  });
});

describe("AiSettingsRowMapper", () => {
  const mapper = new AiSettingsRowMapper();

  it("正常系: 固定の主キーを持つ挿入行を作る", () => {
    expect(
      mapper.map({ provider: AiProvider.Gemini, model: "gemini-x", effort: AiEffort.Low }),
    ).toEqual({
      id: AI_SETTINGS_ROW_ID,
      provider: "GEMINI",
      model: "gemini-x",
      effort: "low",
    });
  });
});

describe("AiSettings のマッパー往復", () => {
  const toRow = new AiSettingsRowMapper();
  const toDomain = new AiSettingsMapper();

  it("正常系: 設定 → 行 → 設定 で内容が保たれる", () => {
    const settings = {
      provider: AiProvider.Anthropic,
      model: "claude-x",
      effort: AiEffort.XHigh,
    };
    const row = toRow.map(settings);
    expect(toDomain.map({ ...row, effort: row.effort ?? AiEffort.High })).toEqual(settings);
  });
});
