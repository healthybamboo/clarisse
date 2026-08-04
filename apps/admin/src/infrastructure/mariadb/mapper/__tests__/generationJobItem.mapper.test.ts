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
    reviewChecks: null,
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
      reviewChecks: null,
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

  it("正常系: 保存した機械チェックの内訳を配列へ戻す", () => {
    const item = new GenerationJobItemMapper().map(
      row({
        reviewChecks: JSON.stringify([
          { key: "sources", label: "出典がある", passed: true, fatal: true, detail: null },
          {
            key: "stances",
            label: "意見マップに立場がそろっている",
            passed: false,
            fatal: true,
            detail: "立場が 1 件しかありません",
          },
        ]),
      }),
    );

    expect(item.reviewChecks).toEqual([
      { key: "sources", label: "出典がある", passed: true, fatal: true, detail: null },
      {
        key: "stances",
        label: "意見マップに立場がそろっている",
        passed: false,
        fatal: true,
        detail: "立場が 1 件しかありません",
      },
    ]);
  });

  it("正常系: 審査していない行の内訳は null になる", () => {
    expect(new GenerationJobItemMapper().map(row({ reviewChecks: null })).reviewChecks).toBeNull();
  });

  it("異常系: 内訳が壊れていても記録そのものは読める", () => {
    // 内訳は運用の参考情報。これが読めないことは、ジョブの記録を失う理由にならない。
    const broken = new GenerationJobItemMapper().map(row({ reviewChecks: "{壊れた JSON" }));
    const wrongShape = new GenerationJobItemMapper().map(
      row({ reviewChecks: JSON.stringify([{ key: "sources" }]) }),
    );

    expect(broken.reviewChecks).toBeNull();
    expect(broken.topic).toBe("円が160円を突破");
    expect(wrongShape.reviewChecks).toBeNull();
  });
});

describe("GenerationJobItemRowMapper", () => {
  it("正常系: 記録を挿入行へ写す", () => {
    const item = new GenerationJobItemMapper().map(row());

    expect(new GenerationJobItemRowMapper().map(item)).toEqual(row());
  });

  it("正常系: 内訳を JSON 文字列にして挿入行へ写す", () => {
    const item = new GenerationJobItemMapper().map(row());
    item.reviewChecks = [
      { key: "sources", label: "出典がある", passed: true, fatal: true, detail: null },
    ];

    const inserted = new GenerationJobItemRowMapper().map(item);

    expect(JSON.parse(inserted.reviewChecks ?? "null")).toEqual([
      { key: "sources", label: "出典がある", passed: true, fatal: true, detail: null },
    ]);
  });

  it("正常系: 行 → 記録 → 行 の往復で値が変わらない", () => {
    const original = row({
      position: 3,
      issueId: null,
      error: "429 Too Many Requests",
      opinionGenerated: false,
      opinionStanceCount: 0,
      opinionError: "上限で作れませんでした",
      reviewScore: 82,
      reviewNotes: "立場が 1 件しかありません",
      reviewChecks: JSON.stringify([
        { key: "sources", label: "出典がある", passed: true, fatal: true, detail: null },
      ]),
    });

    const round = new GenerationJobItemRowMapper().map(new GenerationJobItemMapper().map(original));

    expect(round).toEqual(original);
  });
});
