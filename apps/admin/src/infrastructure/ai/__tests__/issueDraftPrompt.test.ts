import { describe, expect, it } from "vitest";
import type { IssueDraftRequest } from "../../../application/ports/issueDraftGenerator.ts";
import { AiEffort } from "../../../application/usecases/aiSettings/aiEffort.ts";
import {
  buildSourcedStructurePrompt,
  SOURCED_DRAFT_JSON_INSTRUCTION,
} from "../issueDraftPrompt.ts";

const request: IssueDraftRequest = {
  model: "claude-opus-4-8",
  effort: AiEffort.High,
  topic: "円安が加速",
  context: null,
  causeCount: 3,
  futureCount: 3,
};

describe("buildSourcedStructurePrompt", () => {
  it("正常系: 取得済み出典があるとき、事実系ノードへの出典を必須化し許可リストを渡す", () => {
    const prompt = buildSourcedStructurePrompt(request, "調査文", [
      { url: "https://reuters.com/a", title: "Yen slides" },
    ]);
    expect(prompt).toContain("FACT or DISPUTED MUST carry at least one source");
    expect(prompt).toContain("https://reuters.com/a");
    // 「知識だけで書く」より実記事の根拠づけを優先させる。
    expect(prompt).toContain("separates Clarisse from an AI writing from memory");
  });

  it("異常系: 取得ゼロのときだけ空を許し、捏造を明確に禁じる（必須化はしない）", () => {
    const prompt = buildSourcedStructurePrompt(request, "調査文", []);
    expect(prompt).toContain('use [] for every "sources" array');
    expect(prompt).toContain("Do NOT invent URLs");
    expect(prompt).not.toContain("MUST carry at least one source");
  });
});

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
