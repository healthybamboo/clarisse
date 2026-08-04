import "reflect-metadata";
import { CausalMap, Issue, PublishStatus, Slug } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { GenerationJob } from "../../../jobs/generationJob.ts";
import type { GenerationJobItem } from "../../../jobs/generationJobItem.ts";
import { GenerationJobKind } from "../../../jobs/generationJobKind.ts";
import { GenerationJobState } from "../../../jobs/generationJobState.ts";
import { InMemoryIssueRepository } from "../../issue/__tests__/inMemoryIssueRepository.ts";
import { GetGenerationJobDetail } from "../getGenerationJobDetail.ts";
import { InMemoryGenerationJobRepository } from "./inMemoryGenerationJobRepository.ts";

function job(): GenerationJob {
  return {
    id: "job-1",
    kind: GenerationJobKind.IssueDrafts,
    state: GenerationJobState.Succeeded,
    label: "トレンドから 2 件",
    params: "{}",
    total: 2,
    done: 2,
    summary: "2 件の下書きを生成しました",
    error: null,
    createdAt: "2026-07-29T00:00:00Z",
    startedAt: "2026-07-29T00:00:01Z",
    finishedAt: "2026-07-29T00:05:00Z",
  };
}

function item(overrides: Partial<GenerationJobItem> = {}): GenerationJobItem {
  return {
    id: "item-1",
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
  };
}

function issue(id: string, titleJa: string): Issue {
  return new Issue({
    id,
    slug: new Slug(`slug-${id}`),
    categoryId: "c1",
    title: { en: "t", ja: titleJa },
    lead: { en: "l", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl: null,
    // 画面が使うのは見出しと slug だけなので、因果マップは空でよい。
    causalMap: new CausalMap({ nodes: [], edges: [] }),
  });
}

describe("GetGenerationJobDetail", () => {
  let jobs: InMemoryGenerationJobRepository;
  let issues: InMemoryIssueRepository;

  function build(): GetGenerationJobDetail {
    const c = container.createChildContainer();
    c.register(TOKENS.GENERATION_JOB_REPOSITORY, { useValue: jobs });
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: issues });
    return c.resolve(GetGenerationJobDetail);
  }

  beforeEach(() => {
    jobs = new InMemoryGenerationJobRepository();
    issues = new InMemoryIssueRepository();
  });

  it("異常系: ジョブが無ければ null を返す", async () => {
    expect(await build().execute("missing")).toBeNull();
  });

  it("正常系: ジョブと成果物を処理順で返す", async () => {
    await jobs.save(job());
    await jobs.saveItems("job-1", [
      item({ id: "item-2", position: 1, topic: "二番目", issueId: "issue-2" }),
      item(),
    ]);
    await issues.save(issue("issue-1", "円、1ドル160円突破"));
    await issues.save(issue("issue-2", "二番目の記事"));

    const detail = await build().execute("job-1");

    expect(detail?.job.id).toBe("job-1");
    expect(detail?.items.map((entry) => entry.item.position)).toEqual([0, 1]);
    expect(detail?.items.map((entry) => entry.title)).toEqual([
      "円、1ドル160円突破",
      "二番目の記事",
    ]);
  });

  it("正常系: 記事タイトルは記録ではなく現在の値を引き直す", async () => {
    // 生成後に編集されていれば、いまの見出しを出したい（記録は主題しか持たない）。
    await jobs.save(job());
    await jobs.saveItems("job-1", [item()]);
    await issues.save(issue("issue-1", "編集後のタイトル"));

    const detail = await build().execute("job-1");

    expect(detail?.items[0].title).toBe("編集後のタイトル");
    expect(detail?.items[0].item.topic).toBe("円が160円を突破"); // 記録側は生成時の主題のまま
  });

  it("正常系: 記事が削除されていてもジョブの記録は残り、タイトルは null になる", async () => {
    await jobs.save(job());
    await jobs.saveItems("job-1", [item()]);

    const detail = await build().execute("job-1");

    expect(detail?.items).toHaveLength(1);
    expect(detail?.items[0].title).toBeNull();
    expect(detail?.items[0].item.issueId).toBe("issue-1");
  });

  it("正常系: 生成に失敗した件も一覧に残る", async () => {
    await jobs.save(job());
    await jobs.saveItems("job-1", [
      item({ issueId: null, error: "生成に失敗しました", opinionGenerated: false }),
    ]);

    const detail = await build().execute("job-1");

    expect(detail?.items[0].item.error).toBe("生成に失敗しました");
    expect(detail?.items[0].title).toBeNull();
  });
});
