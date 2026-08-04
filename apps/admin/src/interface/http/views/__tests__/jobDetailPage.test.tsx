import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GenerationJob } from "../../../../application/jobs/generationJob.ts";
import { GenerationJobKind } from "../../../../application/jobs/generationJobKind.ts";
import { GenerationJobState } from "../../../../application/jobs/generationJobState.ts";
import { ReviewVerdict } from "../../../../application/review/articleReview.ts";
import type { GenerationJobDetail } from "../../../../application/usecases/generationJob/getGenerationJobDetail.ts";
import { JobDetailPage } from "../JobDetailPage.tsx";

const job: GenerationJob = {
  id: "job-1",
  kind: GenerationJobKind.IssueDrafts,
  state: GenerationJobState.Succeeded,
  label: "トレンドから 3 件",
  params: "{}",
  total: 3,
  done: 3,
  summary: "3 件の下書きを生成しました・意見マップ 1 件",
  error: null,
  createdAt: "2026-07-29T00:00:00Z",
  startedAt: "2026-07-29T00:00:01Z",
  finishedAt: "2026-07-29T00:05:00Z",
};

function detail(items: GenerationJobDetail["items"]): GenerationJobDetail {
  return { job, items };
}

function entry(
  overrides: Partial<GenerationJobDetail["items"][number]["item"]> = {},
  title: string | null = "円、1ドル160円突破",
): GenerationJobDetail["items"][number] {
  return {
    item: {
      id: `item-${overrides.position ?? 0}`,
      jobId: "job-1",
      position: 0,
      topic: "円が160円を突破",
      issueId: "issue-1",
      error: null,
      opinionGenerated: true,
      opinionStanceCount: 3,
      opinionError: null,
      reviewScore: null,
      reviewVerdict: null,
      reviewNotes: null,
      reviewChecks: null,
      published: false,
      ...overrides,
    },
    title,
    slug: title === null ? null : "yen-160",
  };
}

describe("JobDetailPage", () => {
  it("正常系: そのジョブが作った記事を編集画面へのリンクで並べる", () => {
    const html = renderToStaticMarkup(<JobDetailPage detail={detail([entry()])} />);

    expect(html).toContain("円、1ドル160円突破");
    expect(html).toContain('href="/issues/issue-1/edit"');
  });

  it("正常系: 意見マップの立場数を出す", () => {
    const html = renderToStaticMarkup(
      <JobDetailPage detail={detail([entry({ opinionStanceCount: 5 })])} />,
    );

    expect(html).toContain("立場 5 件");
  });

  it("正常系: 意見マップが無い記事はそれと分かる状態を出す", () => {
    // 裏付けを欠く記事はそのまま公開してよいものではないので、一覧で見分けられる必要がある。
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({ opinionGenerated: false, opinionStanceCount: 0, opinionError: "媒体に一致せず" }),
        ])}
      />,
    );

    expect(html).toContain("意見マップなし");
    expect(html).toContain("媒体に一致せず");
  });

  it("正常系: 複数行の失敗理由を改行のまま読める形で出す", () => {
    // 抽出が 0 件だった回の理由は段ごとの内訳を複数行で持つ。改行を潰すと 1 行の塊になって読めない。
    const reason =
      "web 検索が実在の記事を 1 件も返していません。\n内訳: 試したカテゴリ 3 / 採用 0 件";
    const html = renderToStaticMarkup(
      <JobDetailPage detail={{ job: { ...job, error: reason }, items: [] }} />,
    );

    expect(html).toContain("内訳: 試したカテゴリ 3");
    expect(html).toContain("reasonText");
  });

  it("正常系: 生成に失敗した件は主題と理由を残す", () => {
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({ issueId: null, error: "生成に失敗しました", opinionGenerated: false }, null),
        ])}
      />,
    );

    expect(html).toContain("生成失敗");
    expect(html).toContain("生成に失敗しました");
    expect(html).not.toContain('href="/issues/');
  });

  it("正常系: 記事が削除されていればその旨を出す", () => {
    const html = renderToStaticMarkup(<JobDetailPage detail={detail([entry({}, null)])} />);

    expect(html).toContain("記事は削除されています");
  });

  it("正常系: 記録が無いジョブでも空表示で成り立つ", () => {
    const html = renderToStaticMarkup(<JobDetailPage detail={detail([])} />);

    expect(html).toContain("成果物は記録されていません");
  });

  it("正常系: 実行の結果を日本時間で出す", () => {
    const html = renderToStaticMarkup(<JobDetailPage detail={detail([entry()])} />);

    expect(html).toContain("2026-07-29 09:00"); // UTC 00:00 → JST 09:00
  });

  it("正常系: 実行中は更新導線と進捗を出す", () => {
    const running = { ...job, state: GenerationJobState.Running, done: 1 };
    const html = renderToStaticMarkup(
      <JobDetailPage detail={{ job: running, items: [entry()] }} />,
    );

    expect(html).toContain("⟳ 更新");
    expect(html).toContain("実行中 1 / 3");
  });

  it("正常系: 実行中でまだ 1 件も無いときは待ちであることを伝える", () => {
    // 「記録されていません」だと、壊れているのか待ちなのか分からない。
    const running = { ...job, state: GenerationJobState.Running, done: 0 };
    const html = renderToStaticMarkup(<JobDetailPage detail={{ job: running, items: [] }} />);

    expect(html).toContain("まだ 1 件も出来上がっていません");
  });

  it("正常系: 決着したジョブには更新導線を出さない", () => {
    const html = renderToStaticMarkup(<JobDetailPage detail={detail([entry()])} />);

    expect(html).not.toContain("⟳ 更新");
  });

  it("正常系: 審査の判定と点数を出す", () => {
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({ reviewScore: 88, reviewVerdict: ReviewVerdict.Passed, reviewNotes: "指摘なし" }),
        ])}
      />,
    );

    expect(html).toContain("合格 88");
  });

  it("正常系: 保留の記事は指摘を読める形で出す", () => {
    // 何を直せば通るのかが分からないと、保留された記事を人が扱えない。
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({ reviewScore: 55, reviewVerdict: ReviewVerdict.Held, reviewNotes: "因果が弱い" }),
        ])}
      />,
    );

    expect(html).toContain("保留 55");
    expect(html).toContain("因果が弱い");
  });

  it("正常系: 自動公開した記事はそれと分かる", () => {
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({ reviewScore: 95, reviewVerdict: ReviewVerdict.Passed, published: true }),
        ])}
      />,
    );

    expect(html).toContain("公開済み");
  });

  it("正常系: 審査の機械チェックは通った項目も含めて内訳を出す", () => {
    // 判定と点数、落ちた項目の指摘だけでは「何が確かめられたうえでの合格か」が追えない。
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({
            reviewScore: 88,
            reviewVerdict: ReviewVerdict.Passed,
            reviewChecks: [
              { key: "sources", label: "出典がある", passed: true, fatal: true, detail: null },
              {
                key: "causes",
                label: "原因が複数ある",
                passed: false,
                fatal: false,
                detail: "原因が 1 件です",
              },
            ],
          }),
        ])}
      />,
    );

    expect(html).toContain("出典がある");
    expect(html).toContain("原因が複数ある");
    expect(html).toContain("原因が 1 件です");
  });

  it("正常系: 落ちた必須項目はそれと分かるように出す", () => {
    // 必須項目は点数に関わらず不合格にする。点数だけ見て「惜しかった」と誤読させない。
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({
            reviewScore: 40,
            reviewVerdict: ReviewVerdict.Held,
            reviewChecks: [
              {
                key: "stances",
                label: "意見マップに立場がそろっている",
                passed: false,
                fatal: true,
                detail: "立場が 1 件しかありません",
              },
            ],
          }),
        ])}
      />,
    );

    expect(html).toContain("意見マップに立場がそろっている（必須）");
  });

  it("正常系: 内訳が無い（古い）記録でも審査欄が壊れない", () => {
    const html = renderToStaticMarkup(
      <JobDetailPage
        detail={detail([
          entry({ reviewScore: 88, reviewVerdict: ReviewVerdict.Passed, reviewChecks: null }),
        ])}
      />,
    );

    expect(html).toContain("合格 88");
  });

  it("正常系: 審査していない記事は審査欄を空にする", () => {
    const html = renderToStaticMarkup(<JobDetailPage detail={detail([entry()])} />);

    expect(html).not.toContain("合格");
    expect(html).not.toContain("保留");
  });
});
