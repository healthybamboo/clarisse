import { describe, expect, it } from "vitest";
import { SOURCED_DRAFT_JSON_INSTRUCTION } from "../issueDraftPrompt.ts";

describe("SOURCED_DRAFT_JSON_INSTRUCTION", () => {
  it("正常系: JSON のみを返すよう明示する（前置き・コードフェンス禁止）", () => {
    expect(SOURCED_DRAFT_JSON_INSTRUCTION).toContain("ONLY one JSON object");
    expect(SOURCED_DRAFT_JSON_INSTRUCTION).toContain("no markdown code fences");
  });

  it("正常系: 制約デコードの代わりに出力形状（プロパティ名）を prompt に埋め込む", () => {
    // output_config を外したので、フィールド名はこの指示だけがモデルへ伝える経路になる。
    for (const key of [
      "slug",
      "titleEn",
      "titleJa",
      "focalSources",
      "causes",
      "futures",
      "sources",
    ]) {
      expect(SOURCED_DRAFT_JSON_INSTRUCTION).toContain(key);
    }
  });
});
