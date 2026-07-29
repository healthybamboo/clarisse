import { describe, expect, it } from "vitest";
import { canTransition, GenerationJobState, isTerminalState } from "../generationJobState.ts";

describe("canTransition", () => {
  it("正常系: 待機 → 実行中 へ進める", () => {
    expect(canTransition(GenerationJobState.Queued, GenerationJobState.Running)).toBe(true);
  });

  it("正常系: 実行中 → 完了 / 失敗 / 上限停止 へ決着できる", () => {
    expect(canTransition(GenerationJobState.Running, GenerationJobState.Succeeded)).toBe(true);
    expect(canTransition(GenerationJobState.Running, GenerationJobState.Failed)).toBe(true);
    expect(canTransition(GenerationJobState.Running, GenerationJobState.RateLimited)).toBe(true);
  });

  it("正常系: 待機 → 失敗（走る前の中断）は許す", () => {
    expect(canTransition(GenerationJobState.Queued, GenerationJobState.Failed)).toBe(true);
  });

  it("異常系: 待機を飛ばして完了にはできない", () => {
    expect(canTransition(GenerationJobState.Queued, GenerationJobState.Succeeded)).toBe(false);
  });

  it("異常系: 決着済みの状態からは動かせない（再実行で状態を巻き戻さない）", () => {
    for (const from of [
      GenerationJobState.Succeeded,
      GenerationJobState.Failed,
      GenerationJobState.RateLimited,
    ]) {
      expect(canTransition(from, GenerationJobState.Running)).toBe(false);
      expect(canTransition(from, GenerationJobState.Queued)).toBe(false);
    }
  });

  it("異常系: 同じ状態への遷移は許さない（進捗更新は状態を変えない）", () => {
    expect(canTransition(GenerationJobState.Running, GenerationJobState.Running)).toBe(false);
  });
});

describe("isTerminalState", () => {
  it("正常系: 完了・失敗・上限停止は終了状態", () => {
    expect(isTerminalState(GenerationJobState.Succeeded)).toBe(true);
    expect(isTerminalState(GenerationJobState.Failed)).toBe(true);
    expect(isTerminalState(GenerationJobState.RateLimited)).toBe(true);
  });

  it("正常系: 待機中・実行中は終了状態ではない", () => {
    expect(isTerminalState(GenerationJobState.Queued)).toBe(false);
    expect(isTerminalState(GenerationJobState.Running)).toBe(false);
  });
});
