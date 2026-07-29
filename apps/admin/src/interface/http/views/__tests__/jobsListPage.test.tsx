import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GenerationJob } from "../../../../application/jobs/generationJob.ts";
import { GenerationJobKind } from "../../../../application/jobs/generationJobKind.ts";
import { GenerationJobState } from "../../../../application/jobs/generationJobState.ts";
import { JobsListPage } from "../JobsListPage.tsx";

function job(overrides: Partial<GenerationJob> = {}): GenerationJob {
  return {
    id: "job-1",
    kind: GenerationJobKind.IssueDrafts,
    state: GenerationJobState.Running,
    label: "円安 ほか 2 件",
    params: "{}",
    total: 3,
    done: 1,
    summary: null,
    error: null,
    createdAt: "2026-07-29T09:00:00Z",
    startedAt: "2026-07-29T09:00:05Z",
    finishedAt: null,
    ...overrides,
  };
}

describe("JobsListPage", () => {
  it("正常系: 実行中のジョブの種別・対象・進捗を出す", () => {
    const html = renderToStaticMarkup(<JobsListPage jobs={[job()]} />);

    expect(html).toContain("イシューの下書き生成");
    expect(html).toContain("円安 ほか 2 件");
    expect(html).toContain("1 / 3");
    expect(html).toContain("実行中");
  });

  it("正常系: 実行中はブラウザを閉じてよいことが分かる説明を出す", () => {
    const html = renderToStaticMarkup(<JobsListPage jobs={[job()]} />);

    expect(html).toContain("このタブを閉じても処理は続きます");
  });

  it("正常系: 上限停止は結果要約をそのまま出す", () => {
    const html = renderToStaticMarkup(
      <JobsListPage
        jobs={[
          job({
            state: GenerationJobState.RateLimited,
            done: 12,
            total: 15,
            summary: "12 本生成してレート上限で停止しました（未処理 3 件）",
            finishedAt: "2026-07-29T09:30:00Z",
          }),
        ]}
      />,
    );

    expect(html).toContain("上限で停止");
    expect(html).toContain("12 本生成してレート上限で停止しました（未処理 3 件）");
  });

  it("正常系: 失敗したジョブは理由も出す", () => {
    const html = renderToStaticMarkup(
      <JobsListPage
        jobs={[
          job({
            state: GenerationJobState.Failed,
            summary: "生成に失敗しました",
            error: "トピックが見つかりません",
          }),
        ]}
      />,
    );

    expect(html).toContain("失敗");
    expect(html).toContain("トピックが見つかりません");
  });

  it("正常系: 1 件も無ければ空状態の案内を出す", () => {
    const html = renderToStaticMarkup(<JobsListPage jobs={[]} />);

    expect(html).toContain("まだジョブがありません");
  });

  it("正常系: フラッシュメッセージを出す", () => {
    const html = renderToStaticMarkup(<JobsListPage jobs={[]} flash="開始しました" />);

    expect(html).toContain("開始しました");
  });
});
