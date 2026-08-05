import "reflect-metadata";
import { describe, expect, it } from "vitest";
import type { RankedTopic } from "../../../application/usecases/ranking/rankedTopic.ts";
import { RankingProjector } from "../rankingProjector.ts";

/** 順位 1 件を組み立てる。 */
function entry(rank: number, topicId: string): RankedTopic {
  return {
    topicId,
    rank,
    title: { en: "Yen at 160", ja: "円安" },
    sourceName: { en: "Economy", ja: "経済" },
    visits: 100 - rank,
  };
}

describe("RankingProjector", () => {
  const projector = new RankingProjector();

  it("正常系: 全消ししてから順位を入れ直す（前回の順位を残さない）", () => {
    const statements = projector.replaceStatements([entry(1, "t-1"), entry(2, "t-2")]);

    expect(statements[0]?.sql).toContain("DELETE FROM v_ranking_entry");
    expect(statements).toHaveLength(3);
    expect(statements[1]?.sql).toContain("v_ranking_entry");
  });

  it("正常系: 行 ID を順位から作る（実行のたびに行が増えない）", () => {
    const first = projector.replaceStatements([entry(1, "t-1")]);
    const second = projector.replaceStatements([entry(1, "t-9")]);

    expect(first[1]?.params).toContain("rank-1");
    expect(second[1]?.params).toContain("rank-1");
  });

  it("正常系: i18n を JSON 文字列へ pack して渡す", () => {
    const [, insert] = projector.replaceStatements([entry(1, "t-1")]);

    expect(insert?.params).toContain('{"en":"Yen at 160","ja":"円安"}');
    expect(insert?.params).toContain('{"en":"Economy","ja":"経済"}');
  });

  it("異常系: 出典ラベルが無ければ null を入れる", () => {
    const [, insert] = projector.replaceStatements([{ ...entry(1, "t-1"), sourceName: null }]);

    expect(insert?.params).toContain(null);
  });

  it("異常系: 空なら全消しだけを返す（順位を全部取り下げる操作）", () => {
    const statements = projector.replaceStatements([]);

    expect(statements).toHaveLength(1);
    expect(statements[0]?.sql).toContain("DELETE");
  });
});
