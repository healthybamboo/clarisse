import { describe, expect, it } from "vitest";
import {
  AiEffort,
  DEFAULT_AI_EFFORT,
  resolveEffort,
  supportsEffort,
  toAiEffort,
} from "../aiEffort.ts";
import { AiProvider } from "../aiProvider.ts";

describe("supportsEffort", () => {
  it("正常系: Claude Opus 5 は思考の深さに対応している", () => {
    expect(supportsEffort(AiProvider.Anthropic, "claude-opus-5")).toBe(true);
  });

  it("正常系: Claude Sonnet 5 / Opus 4.8 も対応している", () => {
    expect(supportsEffort(AiProvider.Anthropic, "claude-sonnet-5")).toBe(true);
    expect(supportsEffort(AiProvider.Anthropic, "claude-opus-4-8")).toBe(true);
  });

  it("異常系: Claude Haiku 4.5 は非対応（渡すと API がエラーになる）", () => {
    expect(supportsEffort(AiProvider.Anthropic, "claude-haiku-4-5")).toBe(false);
  });

  it("異常系: Anthropic 以外のモデルには渡さない", () => {
    expect(supportsEffort(AiProvider.OpenAI, "gpt-5.6")).toBe(false);
    expect(supportsEffort(AiProvider.Gemini, "gemini-3.6-flash")).toBe(false);
  });

  it("異常系: カタログに無いモデルは非対応として扱う", () => {
    expect(supportsEffort(AiProvider.Anthropic, "claude-made-up")).toBe(false);
  });
});

describe("resolveEffort", () => {
  it("正常系: 対応モデルなら設定された深さをそのまま返す", () => {
    expect(resolveEffort(AiProvider.Anthropic, "claude-opus-5", AiEffort.XHigh)).toBe(
      AiEffort.XHigh,
    );
  });

  it("異常系: 非対応モデルには渡さない（null）", () => {
    expect(resolveEffort(AiProvider.Anthropic, "claude-haiku-4-5", AiEffort.Max)).toBeNull();
    expect(resolveEffort(AiProvider.OpenAI, "gpt-5.6", AiEffort.High)).toBeNull();
  });
});

describe("toAiEffort", () => {
  it("正常系: 既知の値を列挙へ写す", () => {
    expect(toAiEffort("max")).toBe(AiEffort.Max);
    expect(toAiEffort("low")).toBe(AiEffort.Low);
  });

  it("異常系: 未知の値は null", () => {
    expect(toAiEffort("turbo")).toBeNull();
    expect(toAiEffort(undefined)).toBeNull();
  });
});

describe("DEFAULT_AI_EFFORT", () => {
  it("正常系: 既定は high（API 側の既定と揃える）", () => {
    expect(DEFAULT_AI_EFFORT).toBe(AiEffort.High);
  });
});
