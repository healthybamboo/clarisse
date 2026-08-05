import { describe, expect, it } from "vitest";
import { describeBatchShortfall } from "../batchShortfall.ts";
import type { ScheduledBatchResult } from "../runScheduledBatchGeneration.ts";

/** 「1 本も積めなかった」既定の結果。個々のテストで原因になる値だけ差し替える。 */
function result(overrides: Partial<ScheduledBatchResult> = {}): ScheduledBatchResult {
  return {
    jobId: null,
    queued: 0,
    categories: 0,
    attempted: 3,
    returned: 0,
    sources: 0,
    regions: 0,
    duplicates: 0,
    rateLimited: false,
    discarded: { total: 0, undated: 0, stale: 0, samples: [] },
    failures: [],
    ...overrides,
  };
}

describe("describeBatchShortfall", () => {
  it("正常系: 検索が 0 件なら AI ではなく検索経路を疑わせる", () => {
    // 実際に起きた見落とし: 検索が空だと AI は指示どおり候補 0 件を返し、エラーも出ない。
    // 「AI が候補を返さない」とだけ書くと、原因が検索経路にあることに永遠に辿り着けない。
    const reason = describeBatchShortfall(result({ sources: 0, returned: 0 }));

    expect(reason).toContain("web 検索が実在の記事を 1 件も返していません");
    expect(reason).toContain("検索経路");
  });

  it("正常系: 検索は効いているのに候補が 0 件なら出典数を添えて AI の判断だと述べる", () => {
    const reason = describeBatchShortfall(result({ sources: 7, returned: 0 }));

    expect(reason).toContain("web 検索は 7 件の出典を拾いました");
    expect(reason).toContain("AI は主題の候補を 1 件も返しませんでした");
  });

  it("正常系: 出典数が不明な経路では 0 件だと言い切らない", () => {
    // 「不明」を 0 と混同すると、検索経路が正常でも誤った原因に誘導してしまう。
    const reason = describeBatchShortfall(result({ sources: null, returned: 0 }));

    expect(reason).toContain("検索の出典数は不明な経路です");
    expect(reason).not.toContain("web 検索が実在の記事を 1 件も返していません");
    expect(reason).toContain("検索の出典 不明");
  });

  it("正常系: 公開カテゴリが無い回は AI の話をせず直す先だけ述べる", () => {
    const reason = describeBatchShortfall(result({ attempted: 0 }));

    expect(reason).toContain("公開中のカテゴリがない");
    expect(reason).toContain("/categories");
    expect(reason).not.toContain("AI");
  });

  it("正常系: カテゴリごとの取得失敗と鮮度の除外を両方載せる", () => {
    const reason = describeBatchShortfall(
      result({
        failures: ["経済: web 検索が拒否されました"],
        sources: 5,
        returned: 4,
        discarded: { total: 4, undated: 1, stale: 3, samples: ["2020-01-01"] },
      }),
    );

    expect(reason).toContain("トレンド取得に失敗: 経済: web 検索が拒否されました");
    expect(reason).toContain("4 件を除外");
  });

  it("正常系: 試したカテゴリが全部失敗した回は段の数え方を語らない", () => {
    // どの段にも到達していないので「AI が候補を返さなかった」は誤り。失敗の行に理由を任せる。
    const reason = describeBatchShortfall(
      result({ attempted: 2, failures: ["経済: 接続に失敗", "技術: 接続に失敗"], sources: null }),
    );

    expect(reason).toContain("トレンド取得に失敗:");
    expect(reason).not.toContain("AI が主題の候補を 1 件も返しませんでした");
  });

  it("正常系: レート上限で打ち切った回はその旨を述べる", () => {
    const reason = describeBatchShortfall(result({ rateLimited: true, sources: 2 }));

    expect(reason).toContain("レート上限");
  });

  it("正常系: どの回でも段ごとの件数の内訳を必ず付ける", () => {
    // 後から記録を読み返すとき、どの段まで数が流れていたのかが分かるようにする。
    const reason = describeBatchShortfall(
      result({
        attempted: 3,
        failures: ["経済: 失敗"],
        sources: 6,
        returned: 5,
        discarded: { total: 5, undated: 0, stale: 5, samples: [] },
      }),
    );

    expect(reason).toContain(
      "内訳: 試したカテゴリ 3 / 取得に失敗 1 / 検索の出典 6 件 / AI の候補 5 件 / 鮮度で除外 5 件 / 採用 0 件",
    );
  });

  it("異常系: 採用も除外もされていない候補が残る矛盾を黙って飲み込まない", () => {
    const reason = describeBatchShortfall(
      result({
        returned: 3,
        sources: 4,
        queued: 0,
        discarded: { total: 0, undated: 0, stale: 0, samples: [] },
      }),
    );

    expect(reason).toContain("採用にも除外にも計上されていません");
  });
});
