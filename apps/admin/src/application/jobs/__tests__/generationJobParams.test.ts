import { describe, expect, it } from "vitest";
import { GenerationJobKind } from "../generationJobKind.ts";
import {
  countGenerationJobItems,
  type GenerationJobParams,
  packGenerationJobParams,
  parseGenerationJobParams,
} from "../generationJobParams.ts";

function issueDraftParams(topics: readonly string[]): GenerationJobParams {
  return {
    kind: GenerationJobKind.IssueDrafts,
    commands: topics.map((topic, index) => ({
      id: `i${index}`,
      categoryId: "c1",
      topic,
      context: null,
      causeCount: 3,
      futureCount: 3,
    })),
  };
}

const opinionMapParams: GenerationJobParams = {
  kind: GenerationJobKind.OpinionMap,
  command: { id: "om1", topicId: "issue-1", context: "補足" },
};

describe("packGenerationJobParams / parseGenerationJobParams", () => {
  it("正常系: イシュー下書きの入力を往復できる", () => {
    const params = issueDraftParams(["円安", "利上げ"]);
    expect(parseGenerationJobParams(packGenerationJobParams(params))).toEqual(params);
  });

  it("正常系: 意見マップの入力を往復できる", () => {
    expect(parseGenerationJobParams(packGenerationJobParams(opinionMapParams))).toEqual(
      opinionMapParams,
    );
  });

  it("異常系: 未知の種別は弾く（古い/壊れた行を実行しない）", () => {
    expect(() => parseGenerationJobParams(JSON.stringify({ kind: "UNKNOWN" }))).toThrow();
  });

  it("異常系: 形が欠けた入力は弾く", () => {
    expect(() =>
      parseGenerationJobParams(
        JSON.stringify({ kind: GenerationJobKind.OpinionMap, command: { id: "om1" } }),
      ),
    ).toThrow();
  });

  it("異常系: JSON として読めない文字列は弾く", () => {
    expect(() => parseGenerationJobParams("{")).toThrow();
  });
});

describe("countGenerationJobItems", () => {
  it("正常系: イシュー下書きは主題の数を返す", () => {
    expect(countGenerationJobItems(issueDraftParams(["a", "b", "c"]))).toBe(3);
    expect(countGenerationJobItems(issueDraftParams([]))).toBe(0);
  });

  it("正常系: 意見マップは常に 1 を返す", () => {
    expect(countGenerationJobItems(opinionMapParams)).toBe(1);
  });
});
