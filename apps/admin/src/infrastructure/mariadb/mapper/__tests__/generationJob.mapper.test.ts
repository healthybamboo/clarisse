import { describe, expect, it } from "vitest";
import type { GenerationJob } from "../../../../application/jobs/generationJob.ts";
import { GenerationJobKind } from "../../../../application/jobs/generationJobKind.ts";
import { GenerationJobState } from "../../../../application/jobs/generationJobState.ts";
import { GenerationJobMapper, type GenerationJobRow } from "../generationJob.mapper.ts";
import { GenerationJobRowMapper } from "../generationJobRow.mapper.ts";

const toJob = new GenerationJobMapper();
const toRow = new GenerationJobRowMapper();

function finishedRow(): GenerationJobRow {
  return {
    id: "job-1",
    kind: GenerationJobKind.IssueDrafts,
    state: GenerationJobState.Succeeded,
    label: "円安 ほか 2 件",
    params: '{"kind":"ISSUE_DRAFTS","commands":[]}',
    totalCount: 3,
    doneCount: 3,
    summary: "3 件の下書きを生成しました",
    error: null,
    createdAt: "2026-07-29 09:00:00",
    startedAt: "2026-07-29 09:00:05",
    finishedAt: "2026-07-29 09:02:10",
  };
}

function queuedRow(): GenerationJobRow {
  return {
    ...finishedRow(),
    state: GenerationJobState.Queued,
    doneCount: 0,
    summary: null,
    startedAt: null,
    finishedAt: null,
  };
}

describe("GenerationJobMapper", () => {
  it("正常系: 行を DTO へ写し、時刻を ISO 8601 UTC へ揃える", () => {
    const job = toJob.map(finishedRow());

    expect(job.createdAt).toBe("2026-07-29T09:00:00Z");
    expect(job.startedAt).toBe("2026-07-29T09:00:05Z");
    expect(job.finishedAt).toBe("2026-07-29T09:02:10Z");
    expect(job.total).toBe(3);
    expect(job.done).toBe(3);
    expect(job.label).toBe("円安 ほか 2 件");
  });

  it("正常系: 小数秒が付いた DATETIME でも秒精度へ丸める", () => {
    const job = toJob.map({ ...finishedRow(), createdAt: "2026-07-29 09:00:00.123456" });

    expect(job.createdAt).toBe("2026-07-29T09:00:00Z");
  });

  it("正常系: まだ起きていない時刻・要約は null のまま渡す", () => {
    const job = toJob.map(queuedRow());

    expect(job.startedAt).toBeNull();
    expect(job.finishedAt).toBeNull();
    expect(job.summary).toBeNull();
    expect(job.error).toBeNull();
  });

  it("正常系: params は JSON 文字列のまま渡す（形の確定は実行側が行う）", () => {
    expect(toJob.map(finishedRow()).params).toBe('{"kind":"ISSUE_DRAFTS","commands":[]}');
  });
});

describe("GenerationJobRowMapper", () => {
  it("正常系: DTO を挿入行へ写し、時刻を MariaDB の DATETIME へ戻す", () => {
    const row = toRow.map(toJob.map(finishedRow()));

    expect(row.createdAt).toBe("2026-07-29 09:00:00");
    expect(row.startedAt).toBe("2026-07-29 09:00:05");
    expect(row.finishedAt).toBe("2026-07-29 09:02:10");
    expect(row.totalCount).toBe(3);
    expect(row.doneCount).toBe(3);
  });

  it("正常系: 行 → DTO → 行 の往復で同じ行に戻る", () => {
    const row = finishedRow();
    expect(toRow.map(toJob.map(row))).toEqual(row);
  });

  it("正常系: null 許容の列（開始/終了/要約/エラー）も往復できる", () => {
    const row = queuedRow();
    expect(toRow.map(toJob.map(row))).toEqual(row);
  });

  it("正常系: 失敗したジョブのエラー文言を落とさない", () => {
    const job: GenerationJob = {
      ...toJob.map(finishedRow()),
      state: GenerationJobState.Failed,
      error: "生成に失敗しました: 401 Unauthorized",
    };

    const row = toRow.map(job);
    expect(row.state).toBe(GenerationJobState.Failed);
    expect(row.error).toBe("生成に失敗しました: 401 Unauthorized");
  });
});
