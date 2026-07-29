import { describe, expect, it } from "vitest";
import type { IssueDraftBatchResult } from "../generateIssueDrafts.ts";
import { summarizeIssueDraftBatch } from "../issueDraftBatchSummary.ts";

function result(created: number, failed: number, rateLimited = false, skipped = 0) {
  const batch: IssueDraftBatchResult = {
    created: Array.from({ length: created }, (_, i) => ({
      topic: `ok-${i}`,
      issueId: `id-${i}`,
      error: null,
    })),
    failed: Array.from({ length: failed }, (_, i) => ({
      topic: `ng-${i}`,
      issueId: null,
      error: "失敗",
    })),
    rateLimited,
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
});
