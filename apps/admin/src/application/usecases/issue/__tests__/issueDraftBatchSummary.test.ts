import { describe, expect, it } from "vitest";
import type { IssueDraftBatchResult } from "../generateIssueDrafts.ts";
import { listIssueDraftBatchItems, summarizeIssueDraftBatch } from "../issueDraftBatchSummary.ts";

function result(
  created: number,
  failed: number,
  rateLimited = false,
  skipped = 0,
  /** 意見マップまで作れた件数（既定は生成できた全件）。 */
  withOpinion = created,
) {
  const batch: IssueDraftBatchResult = {
    created: Array.from({ length: created }, (_, i) => ({
      index: i,
      topic: `ok-${i}`,
      issueId: `id-${i}`,
      error: null,
      opinion: {
        generated: i < withOpinion,
        stanceCount: i < withOpinion ? 3 : 0,
        rateLimited: false,
        error: i < withOpinion ? null : "媒体に一致しませんでした",
      },
    })),
    failed: Array.from({ length: failed }, (_, i) => ({
      index: created + i,
      topic: `ng-${i}`,
      issueId: null,
      error: "失敗",
      opinion: null,
    })),
    rateLimited,
    cancelled: false,
    skipped,
  };
  return batch;
}

describe("summarizeIssueDraftBatch", () => {
  it("正常系: 全件成功なら件数だけを述べる", () => {
    expect(summarizeIssueDraftBatch(result(3, 0))).toBe("3 件の下書きを生成しました");
  });

  it("正常系: 一部失敗なら成功件数と失敗件数を並べる", () => {
    expect(summarizeIssueDraftBatch(result(2, 1))).toBe("2 件の下書きを生成しました（1 件失敗）");
  });

  it("正常系: 全件失敗なら失敗として述べる", () => {
    expect(summarizeIssueDraftBatch(result(0, 2))).toBe("生成に失敗しました（2 件）");
  });

  it("正常系: レート上限で止めたら「何本生成して止まったか」を先頭に出す", () => {
    expect(summarizeIssueDraftBatch(result(12, 0, true, 3))).toBe(
      "12 本生成してレート上限で停止しました（未処理 3 件）",
    );
  });

  it("正常系: レート上限で残りが無ければ未処理件数を出さない", () => {
    expect(summarizeIssueDraftBatch(result(12, 0, true, 0))).toBe(
      "12 本生成してレート上限で停止しました",
    );
  });

  it("正常系: 意見マップが全件そろっていれば要約に注記を出さない", () => {
    expect(summarizeIssueDraftBatch(result(3, 0))).toBe("3 件の下書きを生成しました");
  });

  it("正常系: 意見マップが欠けている回は要約に本数を出す", () => {
    // 「3 件生成しました」だけだと、裏付けの無い記事が混ざっていても気づけない。
    expect(summarizeIssueDraftBatch(result(3, 0, false, 0, 1))).toBe(
      "3 件の下書きを生成しました・意見マップ 1 件",
    );
  });

  it("正常系: 明細に各記事の立場数を出す", () => {
    expect(listIssueDraftBatchItems(result(2, 0))).toBe("・ok-0（立場 3 件）\n・ok-1（立場 3 件）");
  });

  it("正常系: 意見マップを作れなかった記事は明細でそう分かる", () => {
    expect(listIssueDraftBatchItems(result(1, 0, false, 0, 0))).toBe("・ok-0（意見マップなし）");
  });
});
