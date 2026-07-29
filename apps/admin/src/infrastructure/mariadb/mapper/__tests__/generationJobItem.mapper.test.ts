import { describe, expect, it } from "vitest";
import type { GenerationJobItem } from "../../../../application/jobs/generationJobItem.ts";
import { GenerationJobItemMapper, type GenerationJobItemRow } from "../generationJobItem.mapper.ts";
import { GenerationJobItemRowMapper } from "../generationJobItemRow.mapper.ts";

function row(overrides: Partial<GenerationJobItemRow> = {}): GenerationJobItemRow {
  return {
    id: "item-1",
    jobId: "job-1",
    position: 0,
    topic: "円が160円を突破",
    issueId: "issue-1",
    error: null,
    opinionGenerated: true,
    opinionStanceCount: 4,
    opinionError: null,
    reviewScore: null,
    reviewVerdict: null,
    reviewNotes: null,
    published: false,
    ...overrides,
  };
}

describe("GenerationJobItemMapper", () => {
  it("正常系: 行を成果物の記録へ写す", () => {
    const item = new GenerationJobItemMapper().map(row());

    expect(item).toEqual({
      id: "item-1",
      jobId: "job-1",
      position: 0,
      topic: "円が160円を突破",
      issueId: "issue-1",
      error: null,
      opinionGenerated: true,
      opinionStanceCount: 4,
      opinionError: null,
      reviewScore: null,
      reviewVerdict: null,
      reviewNotes: null,
      published: false,
    } satisfies GenerationJobItem);
  });

  it("正常系: 生成に失敗した件（issue_id が NULL）も写せる", () => {
    const item = new GenerationJobItemMapper().map(
      row({
        issueId: null,
        error: "生成に失敗しました",
        opinionGenerated: false,
        opinionStanceCount: 0,
      }),
    );

    expect(item.issueId).toBeNull();
    expect(item.error).toBe("生成に失敗しました");
    expect(item.opinionGenerated).toBe(false);
  });

  it("正常系: 意見マップだけ作れなかった件を写せる", () => {
    const item = new GenerationJobItemMapper().map(
      row({
        opinionGenerated: false,
        opinionStanceCount: 0,
        opinionError: "媒体に一致しませんでした",
      }),
    );

    expect(item.issueId).toBe("issue-1"); // 記事自体は残っている
    expect(item.opinionError).toBe("媒体に一致しませんでした");
  });
});

describe("GenerationJobItemRowMapper", () => {
  it("正常系: 記録を挿入行へ写す", () => {
    const item = new GenerationJobItemMapper().map(row());

    expect(new GenerationJobItemRowMapper().map(item)).toEqual(row());
  });

  it("正常系: 行 → 記録 → 行 の往復で値が変わらない", () => {
    const original = row({
      position: 3,
      issueId: null,
      error: "429 Too Many Requests",
      opinionGenerated: false,
      opinionStanceCount: 0,
      opinionError: "上限で作れませんでした",
    });

    const round = new GenerationJobItemRowMapper().map(new GenerationJobItemMapper().map(original));

    expect(round).toEqual(original);
  });
});
