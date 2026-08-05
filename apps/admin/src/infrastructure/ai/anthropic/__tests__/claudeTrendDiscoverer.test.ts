import { describe, expect, it } from "vitest";
import type { TrendDiscoveryRequest } from "../../../../application/ports/trendDiscoverer.ts";
import type {
  WebResearcher,
  WebResearchRequest,
  WebResearchResult,
} from "../../research/webResearcher.ts";
import { ClaudeTrendDiscoverer } from "../claudeTrendDiscoverer.ts";

const REQUEST: TrendDiscoveryRequest = {
  model: "claude-opus-5",
  effort: null,
  count: 3,
  focus: "Economy",
  asOfIso: "2026-07-29T00:00:00Z",
  withinDays: 7,
  categories: ["Economy"],
  region: null,
};

/** 渡された依頼を記録し、決まった結果を返す {@link WebResearcher} fake。 */
class FakeResearcher implements WebResearcher {
  readonly requests: WebResearchRequest[] = [];
  constructor(private readonly result: WebResearchResult) {}
  async research(request: WebResearchRequest): Promise<WebResearchResult> {
    this.requests.push(request);
    return this.result;
  }
}

describe("ClaudeTrendDiscoverer", () => {
  it("異常系: 検索が出典を 1 件も拾えなかった回は構造化へ進まず落とす", async () => {
    // 空のブリーフを渡すと、モデルは指示どおり「実在の話題が無い」と判断して候補 0 件を返す。
    // エラーも出ないので運用からは「AI が候補を返さない」としか見えなくなる（実際に起きた見落とし）。
    const researcher = new FakeResearcher({ brief: "何も見つかりませんでした。", sources: [] });
    const discoverer = new ClaudeTrendDiscoverer("sk-ant-api-test", researcher);

    await expect(discoverer.discover(REQUEST)).rejects.toThrow(/web 検索/);
  });

  it("正常系: 検索は researcher へ委譲する（サーバツールを直に叩かない）", async () => {
    // 経路の差し替え（サブスク OAuth = Agent SDK / 従量キー = Messages API）は researcher の責務。
    // ここで直に web_search を叩くと、サブスクでは検索が空になり静かに 0 件で終わる。
    const researcher = new FakeResearcher({ brief: "調査文。", sources: [] });
    const discoverer = new ClaudeTrendDiscoverer("sk-ant-oat-test", researcher);

    await expect(discoverer.discover(REQUEST)).rejects.toThrow();

    expect(researcher.requests).toHaveLength(1);
    expect(researcher.requests[0]?.model).toBe("claude-opus-5");
    expect(researcher.requests[0]?.userPrompt).toContain("Economy");
  });
});
