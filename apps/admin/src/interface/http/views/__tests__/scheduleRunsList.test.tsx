import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GenerationSchedule } from "../../../../application/schedule/generationSchedule.ts";
import { ScheduleFrequency } from "../../../../application/schedule/scheduleFrequency.ts";
import type { ScheduleRun } from "../../../../application/schedule/scheduleRun.ts";
import type { ScheduleRunPage } from "../../../../application/usecases/schedule/getScheduleRuns.ts";
import { ScheduleTickOutcome } from "../../../../application/usecases/schedule/tickGenerationSchedule.ts";
import { ScheduleSettingsPage } from "../ScheduleSettingsPage.tsx";

const schedule: GenerationSchedule = {
  enabled: true,
  frequency: ScheduleFrequency.Daily,
  runHour: 3,
  runMinute: 0,
  intervalHours: 6,
  timeZone: "Asia/Tokyo",
  articlesPerRun: 25,
  lastRunAt: "2026-07-29T00:00:00Z",
  nextRunAt: "2026-07-30T00:00:00Z",
  updatedAt: "2026-07-28T00:00:00Z",
};

function run(overrides: Partial<ScheduleRun> = {}): ScheduleRun {
  return {
    id: "run-1",
    ranAt: "2026-07-29T00:00:00Z",
    outcome: ScheduleTickOutcome.Queued,
    queuedCount: 25,
    jobId: "job-1",
    error: null,
    ...overrides,
  };
}

function page(runs: ScheduleRun[], overrides: Partial<ScheduleRunPage> = {}): ScheduleRunPage {
  return { runs, total: runs.length, page: 1, hasNext: false, hasPrev: false, ...overrides };
}

function render(runs: ScheduleRunPage): string {
  return renderToStaticMarkup(<ScheduleSettingsPage schedule={schedule} runs={runs} tickerReady />);
}

describe("ScheduleSettingsPage の実行の記録", () => {
  it("正常系: 積めた回はジョブへの導線を出す", () => {
    const html = render(page([run()]));

    expect(html).toContain("積んだ");
    expect(html).toContain('href="/jobs/job-1"');
    expect(html).toContain("2026-07-29 09:00"); // JST
  });

  it("正常系: 1 本も積めなかった回は理由が分かる形で残る", () => {
    // 「起動したのに生成ジョブが無い」状態を説明できることが、この表の存在理由。
    const html = render(
      page([run({ outcome: ScheduleTickOutcome.NothingToQueue, queuedCount: 0, jobId: null })]),
    );

    expect(html).toContain("対象なし");
    expect(html).not.toContain('href="/jobs/job-1"');
  });

  it("正常系: 失敗した回は理由を出す", () => {
    const html = render(
      page([
        run({
          outcome: ScheduleTickOutcome.Failed,
          queuedCount: 0,
          jobId: null,
          error: "鍵が未設定です",
        }),
      ]),
    );

    expect(html).toContain("失敗");
    expect(html).toContain("鍵が未設定です");
  });

  it("正常系: 記録が無いときは待ちであることを伝える", () => {
    expect(render(page([]))).toContain("まだ実行されていません");
  });

  it("正常系: 件数が多いときはページ送りを出す", () => {
    const html = render(page([run()], { total: 500, page: 2, hasNext: true, hasPrev: true }));

    expect(html).toContain("全 500 件");
    expect(html).toContain('href="/settings/schedule?page=1"');
    expect(html).toContain('href="/settings/schedule?page=3"');
  });

  it("正常系: 1 ページに収まるときはページ送りを出さない", () => {
    expect(render(page([run()]))).not.toContain("/settings/schedule?page=");
  });
});
