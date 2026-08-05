import "reflect-metadata";
import { container, type DependencyContainer } from "tsyringe";
import { describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { GenerationJob } from "../../../jobs/generationJob.ts";
import { GenerationJobKind } from "../../../jobs/generationJobKind.ts";
import {
  type GenerationJobParams,
  packGenerationJobParams,
} from "../../../jobs/generationJobParams.ts";
import { GenerationJobState } from "../../../jobs/generationJobState.ts";
import type { Clock } from "../../../ports/clock.ts";
import type { IdGenerator } from "../../../ports/idGenerator.ts";
import { type ArticleReview, ReviewVerdict } from "../../../review/articleReview.ts";
import { GenerateIssueDraft } from "../../issue/generateIssueDraft.ts";
import { GenerateIssueHeroImage } from "../../issue/generateIssueHeroImage.ts";
import type { IssueGenerationCommand } from "../../issue/issueGenerationCommand.ts";
import { PublishIssueNow } from "../../issue/publishIssueNow.ts";
import type { NotificationEvent } from "../../notification/notificationEvent.ts";
import type { NotifyEvent } from "../../notification/notifyEvent.ts";
import type { GenerateOpinionMapDraft } from "../../opinionMap/generateOpinionMapDraft.ts";
import { PublishIssueOpinionMap } from "../../opinionMap/publishIssueOpinionMap.ts";
import { GetPipelineSettings } from "../../pipeline/getPipelineSettings.ts";
import { ReviewGeneratedArticle } from "../../pipeline/reviewGeneratedArticle.ts";
import {
  RunScheduledBatchGeneration,
  type ScheduledBatchResult,
} from "../../schedule/runScheduledBatchGeneration.ts";
import { RunGenerationJob } from "../runGenerationJob.ts";
import { InMemoryGenerationJobRepository } from "./inMemoryGenerationJobRepository.ts";

const NOW = "2026-07-29T10:00:00.000Z";

/** 決定的な時刻を返す {@link Clock} fake。 */
class FixedClock implements Clock {
  nowIso(): string {
    return NOW;
  }
}

/** 送った通知本文を記録するだけの {@link NotifyEvent} fake。 */
class RecordingNotifyEvent {
  readonly sent: { event: NotificationEvent; text: string }[] = [];
  async execute(event: NotificationEvent, text: string): Promise<boolean> {
    this.sent.push({ event, text });
    return true;
  }
}

/** レート上限を表す SDK エラー（HTTP 429）。 */
function rateLimitError(): Error {
  const error = new Error("Rate limit reached");
  error.name = "RateLimitError";
  Object.assign(error, { status: 429 });
  return error;
}

function issueCommand(topic: string): IssueGenerationCommand {
  return {
    id: `i-${topic}`,
    categoryId: "c1",
    topic,
    context: null,
    causeCount: 3,
    futureCount: 3,
  };
}

function queuedJob(params: GenerationJobParams, total: number): GenerationJob {
  return {
    id: "job-1",
    kind: params.kind,
    state: GenerationJobState.Queued,
    label: "テスト対象",
    params: packGenerationJobParams(params),
    total,
    done: 0,
    summary: null,
    error: null,
    createdAt: "2026-07-29T09:00:00.000Z",
    startedAt: null,
    finishedAt: null,
  };
}

/**
 * ジョブ 1 件を実行できるだけの子コンテナを組む。
 * @param job - あらかじめ保存しておくジョブ。
 * @param handlers - 生成の振る舞い（下書き 1 件ぶん / 意見マップ）。
 * @returns ユースケースと、検証に使う fake 群。
 */
function build(
  job: GenerationJob,
  handlers: {
    draft?: (command: IssueGenerationCommand) => { id: string };
    opinion?: () => { diagnostics: { proposed: number; matched: number } };
    /** 審査の結果（省略時は合格 90 点）。 */
    review?: (issueId: string) => ArticleReview;
    /** 自動公開の設定（省略時はオフ）。 */
    autoPublish?: boolean;
    /** トピック抽出の結果（省略時は 3 件抽出できた体）。 */
    discovery?: (targetCount: number, dueAt: string) => ScheduledBatchResult;
    /** 画像生成が使えるか（省略時は使えない＝段を飛ばす）。 */
    canGenerateImage?: boolean;
    /** 画像生成の振る舞い（省略時は成功した体）。 */
    generateImage?: (issueId: string) => void;
    /** 意見マップの配信（省略時は 1 件 publish できた体）。 */
    publishOpinionMap?: (issueId: string) => number;
  },
): {
  usecase: RunGenerationJob;
  repo: InMemoryGenerationJobRepository;
  notifier: RecordingNotifyEvent;
  /** 自動公開された issue の ID（呼ばれた順）。 */
  published: string[];
  /** 画像生成を試みた issue の ID（呼ばれた順）。 */
  imaged: string[];
  /** 意見マップの配信を試みた issue の ID（呼ばれた順）。 */
  opinionPublished: string[];
} {
  const repo = new InMemoryGenerationJobRepository();
  const published: string[] = [];
  const imaged: string[] = [];
  const opinionPublished: string[] = [];
  repo.store.set(job.id, job);
  const notifier = new RecordingNotifyEvent();
  const c: DependencyContainer = container.createChildContainer();
  c.register(TOKENS.GENERATION_JOB_REPOSITORY, { useValue: repo });
  c.register(TOKENS.CLOCK, { useValue: new FixedClock() });
  c.register(TOKENS.NOTIFY_EVENT, { useValue: notifier as unknown as NotifyEvent });
  c.register(GenerateIssueDraft, {
    useValue: {
      execute: async (command: IssueGenerationCommand) => ({
        issue: handlers.draft?.(command) ?? { id: command.id },
        opinion: { generated: true, stanceCount: 3, rateLimited: false, error: null },
      }),
    } as unknown as GenerateIssueDraft,
  });
  c.register(TOKENS.ID_GENERATOR, { useValue: new SequentialIdGenerator() });
  c.register(RunScheduledBatchGeneration, {
    useValue: {
      execute: async (targetCount: number, dueAt: string) =>
        handlers.discovery?.(targetCount, dueAt) ?? {
          jobId: "next-1",
          queued: 3,
          categories: 2,
          attempted: 2,
          returned: 3,
          sources: 6,
          regions: 0,
          duplicates: 0,
          rateLimited: false,
          discarded: { total: 0, undated: 0, stale: 0, samples: [] },
          failures: [],
        },
    } as unknown as RunScheduledBatchGeneration,
  });
  c.register(TOKENS.GENERATE_OPINION_MAP_DRAFT, {
    useValue: {
      execute: async () => handlers.opinion?.() ?? { diagnostics: { proposed: 0, matched: 0 } },
    } as unknown as GenerateOpinionMapDraft,
  });
  c.register(ReviewGeneratedArticle, {
    useValue: {
      execute: async (issueId: string) =>
        handlers.review?.(issueId) ?? {
          score: 90,
          verdict: ReviewVerdict.Passed,
          checks: [],
          notes: "指摘なし",
        },
    } as unknown as ReviewGeneratedArticle,
  });
  c.register(GetPipelineSettings, {
    useValue: {
      execute: async () => ({
        autoPublish: handlers.autoPublish ?? false,
        passingScore: 80,
        updatedAt: null,
      }),
    } as unknown as GetPipelineSettings,
  });
  c.register(PublishIssueNow, {
    useValue: {
      execute: async (issueId: string) => {
        published.push(issueId);
      },
    } as unknown as PublishIssueNow,
  });
  c.register(GenerateIssueHeroImage, {
    useValue: {
      // 本物は鍵を毎回引き直すので async。同期の fake にすると await 漏れを見逃す。
      canGenerate: async () => handlers.canGenerateImage ?? false,
      execute: async (issueId: string) => {
        imaged.push(issueId);
        handlers.generateImage?.(issueId);
      },
    } as unknown as GenerateIssueHeroImage,
  });
  c.register(PublishIssueOpinionMap, {
    useValue: {
      execute: async (issueId: string) => {
        opinionPublished.push(issueId);
        return handlers.publishOpinionMap?.(issueId) ?? 1;
      },
    } as unknown as PublishIssueOpinionMap,
  });
  return {
    usecase: c.resolve(RunGenerationJob),
    repo,
    notifier,
    published,
    imaged,
    opinionPublished,
  };
}

const twoTopics: GenerationJobParams = {
  kind: GenerationJobKind.IssueDrafts,
  commands: [issueCommand("a"), issueCommand("b")],
};

/** テスト用の決定的な {@link IdGenerator}（`item-1`, `item-2`, … を順に返す）。 */
class SequentialIdGenerator implements IdGenerator {
  private count = 0;
  next(): string {
    this.count += 1;
    return `item-${this.count}`;
  }
}

describe("RunGenerationJob", () => {
  it("正常系: 待機 → 実行中 → 完了 と遷移し、進捗を 1 件ごとに永続化する", async () => {
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {});

    await usecase.execute("job-1");

    expect(repo.history.map((job) => job.state)).toEqual([
      GenerationJobState.Running,
      GenerationJobState.Running,
      GenerationJobState.Running,
      GenerationJobState.Succeeded,
    ]);
    expect(repo.history.map((job) => job.done)).toEqual([0, 1, 2, 2]);
    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.Succeeded);
    expect(finished?.startedAt).toBe(NOW);
    expect(finished?.finishedAt).toBe(NOW);
    expect(finished?.summary).toContain("2 件の下書きを生成しました");
    expect(finished?.error).toBeNull();
  });

  it("正常系: 完了したら通知を 1 通だけ飛ばす", async () => {
    const { usecase, notifier } = build(queuedJob(twoTopics, 2), {});

    await usecase.execute("job-1");

    expect(notifier.sent).toHaveLength(1);
    expect(notifier.sent[0]?.text).toContain("バックグラウンド生成が完了しました");
    expect(notifier.sent[0]?.text).toContain("2 件の下書きを生成しました");
  });

  it("正常系: 完了通知に、この回で作られた記事の一覧が載る", async () => {
    const { usecase, notifier } = build(queuedJob(twoTopics, 2), {});

    await usecase.execute("job-1");

    expect(notifier.sent[0]?.text).toContain("・a");
    expect(notifier.sent[0]?.text).toContain("・b");
  });

  it("正常系: レート上限に当たったら上限停止で決着し、何本作れたかを残す", async () => {
    const params: GenerationJobParams = {
      kind: GenerationJobKind.IssueDrafts,
      commands: [issueCommand("a"), issueCommand("b"), issueCommand("c")],
    };
    const { usecase, repo, notifier } = build(queuedJob(params, 3), {
      draft: (command) => {
        if (command.topic !== "a") throw rateLimitError();
        return { id: command.id };
      },
    });

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.RateLimited);
    expect(finished?.summary).toContain("1 本生成してレート上限で停止しました（未処理 2 件）");
    expect(finished?.done).toBe(1);
    expect(notifier.sent[0]?.text).toContain("レート上限で停止しました");
  });

  it("正常系: 上限以外の失敗は止めずに最後まで走り、完了として決着する", async () => {
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      draft: (command) => {
        if (command.topic === "a") throw new Error("生成失敗");
        return { id: command.id };
      },
    });

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.Succeeded);
    expect(finished?.summary).toContain("1 件の下書きを生成しました（1 件失敗）");
  });

  it("正常系: 意見マップは 1 件として完了し、採否内訳を要約に残す", async () => {
    const params: GenerationJobParams = {
      kind: GenerationJobKind.OpinionMap,
      command: { id: "om1", topicId: "issue-1", context: null },
    };
    const { usecase, repo } = build(queuedJob(params, 1), {
      opinion: () => ({ diagnostics: { proposed: 8, matched: 5 } }),
    });

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.Succeeded);
    expect(finished?.done).toBe(1);
    expect(finished?.summary).toBe("意見マップを生成しました（AI 提案 8 件 → 採用 5 件）");
  });

  it("異常系: 意見マップがレート上限で失敗したら上限停止として記録する", async () => {
    const params: GenerationJobParams = {
      kind: GenerationJobKind.OpinionMap,
      command: { id: "om1", topicId: "issue-1", context: null },
    };
    const { usecase, repo, notifier } = build(queuedJob(params, 1), {
      opinion: () => {
        throw rateLimitError();
      },
    });

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.RateLimited);
    expect(finished?.summary).toBe("0 本生成してレート上限で停止しました");
    expect(notifier.sent[0]?.text).toContain("レート上限で停止しました");
  });

  it("異常系: 上限以外の例外は失敗として記録し、例外を外へ投げない", async () => {
    const params: GenerationJobParams = {
      kind: GenerationJobKind.OpinionMap,
      command: { id: "om1", topicId: "issue-1", context: null },
    };
    const { usecase, repo, notifier } = build(queuedJob(params, 1), {
      opinion: () => {
        throw new Error("トピックが見つかりません");
      },
    });

    await expect(usecase.execute("job-1")).resolves.toBeUndefined();

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.Failed);
    expect(finished?.error).toBe("トピックが見つかりません");
    expect(notifier.sent[0]?.text).toContain("バックグラウンド生成が失敗しました");
  });

  it("異常系: 壊れたパラメータは失敗として記録する（実行しない）", async () => {
    const broken = { ...queuedJob(twoTopics, 2), params: "{" };
    const { usecase, repo } = build(broken, {});

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.Failed);
    expect(finished?.error).not.toBeNull();
  });

  it("異常系: 決着済みのジョブは二重実行しない", async () => {
    const done = { ...queuedJob(twoTopics, 2), state: GenerationJobState.Succeeded };
    const { usecase, repo, notifier } = build(done, {});

    await usecase.execute("job-1");

    expect(repo.history).toHaveLength(0);
    expect(notifier.sent).toHaveLength(0);
  });

  it("異常系: 存在しないジョブ ID では何もしない", async () => {
    const { usecase, repo, notifier } = build(queuedJob(twoTopics, 2), {});

    await usecase.execute("missing");

    expect(repo.history).toHaveLength(0);
    expect(notifier.sent).toHaveLength(0);
  });

  it("正常系: 実行中に中止されたら次の項目へ進まず中止として決着する", async () => {
    // 1 件目を作り終えた直後に人が中止した状況。作り終えた分は成果として残す。
    let repoRef: InMemoryGenerationJobRepository | null = null;
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      draft: (command) => {
        if (command.topic === "a" && repoRef) {
          const current = repoRef.store.get("job-1");
          if (current) {
            repoRef.store.set("job-1", { ...current, state: GenerationJobState.Cancelled });
          }
        }
        return { id: command.id };
      },
    });
    repoRef = repo;

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.Cancelled);
    expect(finished?.done).toBe(1); // 2 件目には着手しない
    expect(finished?.summary).toContain("1 本生成して中止しました");
    expect((await repo.findItems("job-1")).map((item) => item.topic)).toEqual(["a"]);
  });

  it("正常系: 中止済みのジョブを実行しようとしても走らせない", async () => {
    const cancelled = { ...queuedJob(twoTopics, 2), state: GenerationJobState.Cancelled };
    const { usecase, repo } = build(cancelled, {});

    await usecase.execute("job-1");

    expect((await repo.findById("job-1"))?.state).toBe(GenerationJobState.Cancelled);
    expect(repo.history).toEqual([]); // 一度も書き込まない
  });

  it("正常系: 1 件できるたびに成果物を記録する（走っている間も見える）", async () => {
    // 決着まで書かないと、実行中はずっと詳細が空で「何も作られていない」ように見えてしまう。
    const seen: string[][] = [];
    let repoRef: InMemoryGenerationJobRepository | null = null;
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      draft: (command) => {
        if (repoRef) seen.push([...(repoRef.items.get("job-1") ?? [])].map((item) => item.topic));
        return { id: command.id };
      },
    });
    repoRef = repo;

    await usecase.execute("job-1");

    // 1 件目の生成前は空、2 件目の生成前には 1 件目が記録されている。
    expect(seen).toEqual([[], ["a"]]);
  });

  it("正常系: 途中経過を書き直しても同じ項目の ID は変わらない", async () => {
    // 毎回採番すると、画面を更新するたび行の ID が変わってしまう。
    const ids: string[][] = [];
    let repoRef: InMemoryGenerationJobRepository | null = null;
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      draft: (command) => {
        if (repoRef) ids.push([...(repoRef.items.get("job-1") ?? [])].map((item) => item.id));
        return { id: command.id };
      },
    });
    repoRef = repo;

    await usecase.execute("job-1");
    const finalIds = (await repo.findItems("job-1")).map((item) => item.id);

    expect(ids[1]).toHaveLength(1);
    expect(finalIds[0]).toBe(ids[1][0]); // 1 件目の ID は最後まで同じ
  });

  it("正常系: 審査の点数と判定を成果物に記録する", async () => {
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      review: () => ({ score: 88, verdict: ReviewVerdict.Passed, checks: [], notes: "指摘なし" }),
    });

    await usecase.execute("job-1");

    const items = await repo.findItems("job-1");
    expect(items.map((item) => item.reviewScore)).toEqual([88, 88]);
    expect(items.every((item) => item.reviewVerdict === ReviewVerdict.Passed)).toBe(true);
  });

  it("正常系: 自動公開がオフなら合格しても公開しない", async () => {
    // 既定はオフ。設定を保存する前に記事が勝手に出ることがあってはいけない。
    const { usecase, repo, published } = build(queuedJob(twoTopics, 2), {});

    await usecase.execute("job-1");

    expect(published).toEqual([]);
    expect((await repo.findItems("job-1")).every((item) => !item.published)).toBe(true);
  });

  it("正常系: 自動公開がオンなら合格した記事だけを公開する", async () => {
    const { usecase, repo, published } = build(queuedJob(twoTopics, 2), {
      autoPublish: true,
      review: (issueId) =>
        issueId === "i-a"
          ? { score: 95, verdict: ReviewVerdict.Passed, checks: [], notes: "指摘なし" }
          : { score: 40, verdict: ReviewVerdict.Held, checks: [], notes: "因果が弱い" },
    });

    await usecase.execute("job-1");

    expect(published).toEqual(["i-a"]);
    const items = await repo.findItems("job-1");
    expect(items.map((item) => item.published)).toEqual([true, false]);
    expect(items[1].reviewNotes).toBe("因果が弱い");
  });

  it("正常系: 定期実行でも作った記事ぶんヘッダー画像を生成する", async () => {
    const { usecase, imaged } = build(queuedJob(twoTopics, 2), { canGenerateImage: true });

    await usecase.execute("job-1");

    expect(imaged).toEqual(["i-a", "i-b"]);
  });

  it("正常系: 画像生成が使えない設定なら段ごと飛ばす", async () => {
    // 画像は記事生成と別プロバイダの鍵を使う。鍵が無いだけで毎回失敗を記録しても運用の役に立たない。
    const { usecase, imaged, repo } = build(queuedJob(twoTopics, 2), { canGenerateImage: false });

    await usecase.execute("job-1");

    expect(imaged).toEqual([]);
    expect((await repo.findItems("job-1")).every((item) => item.error === null)).toBe(true);
  });

  it("異常系: 画像を作れなくても記事は残し、理由を記録する", async () => {
    // 画像の出来映えは審査の対象外。画像が無いことで記事を捨てない。
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      canGenerateImage: true,
      generateImage: () => {
        throw new Error("OpenAI が 429 を返しました");
      },
    });

    await usecase.execute("job-1");

    const items = await repo.findItems("job-1");
    expect(items[0].issueId).toBe("i-a"); // 記事そのものは残る
    expect(items[0].error).toContain("画像を生成できませんでした");
    expect(items[0].error).toContain("OpenAI が 429 を返しました");
  });

  it("正常系: 自動公開した記事は意見マップも配信する", async () => {
    // 記事だけ publish すると、reader に「各媒体がどう報じたか」が欠けた記事が出る。
    // 意見マップは別集約なので記事の publish には含まれず、自動公開はこの 1 手を欠いていた。
    const { usecase, published, opinionPublished } = build(queuedJob(twoTopics, 2), {
      autoPublish: true,
      review: (issueId) =>
        issueId === "i-a"
          ? { score: 95, verdict: ReviewVerdict.Passed, checks: [], notes: "指摘なし" }
          : { score: 40, verdict: ReviewVerdict.Held, checks: [], notes: "因果が弱い" },
    });

    await usecase.execute("job-1");

    expect(published).toEqual(["i-a"]);
    // 公開しなかった記事の意見マップは配信しない（下書きの記事に紐づく意見マップを出さない）。
    expect(opinionPublished).toEqual(["i-a"]);
  });

  it("正常系: 自動公開がオフなら意見マップも配信しない", async () => {
    const { usecase, opinionPublished } = build(queuedJob(twoTopics, 2), {});

    await usecase.execute("job-1");

    expect(opinionPublished).toEqual([]);
  });

  it("異常系: 意見マップの配信に失敗しても記事の公開は取り消さず、理由を記録する", async () => {
    // 読める記事を消す方が損失が大きい。ただし黙って欠けたままにすると
    // 「なぜか意見マップだけ出ない」状態が続くので、記録に残して気づけるようにする。
    const { usecase, repo, published } = build(queuedJob(twoTopics, 2), {
      autoPublish: true,
      publishOpinionMap: () => {
        throw new Error("D1 への反映に失敗しました");
      },
    });

    await usecase.execute("job-1");

    expect(published).toEqual(["i-a", "i-b"]);
    const items = await repo.findItems("job-1");
    expect(items.map((item) => item.published)).toEqual([true, true]);
    expect(items[0].opinionError).toContain("意見マップの配信に失敗しました");
    expect(items[0].opinionError).toContain("D1 への反映に失敗しました");
  });

  it("正常系: 機械チェックの内訳を記録に残す（通った項目も含めて）", async () => {
    // 指摘（notes）は落ちた項目しか書かない。内訳が無いと
    // 「何が確かめられたうえでの合格か」が後から辿れない。
    const checks = [
      { key: "sources", label: "出典がある", passed: true, fatal: true, detail: null },
      {
        key: "causes",
        label: "原因が複数ある",
        passed: false,
        fatal: false,
        detail: "原因が 1 件です",
      },
    ];
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      review: () => ({ score: 88, verdict: ReviewVerdict.Passed, checks, notes: "指摘なし" }),
    });

    await usecase.execute("job-1");

    expect((await repo.findItems("job-1"))[0].reviewChecks).toEqual(checks);
  });

  it("正常系: 審査に失敗しても記事は残し、理由を記録して次へ進む", async () => {
    // 審査は品質の目安であって、記事を捨てる仕組みではない。
    const { usecase, repo } = build(queuedJob(twoTopics, 2), {
      review: (issueId) => {
        if (issueId === "i-a") throw new Error("採点器が落ちました");
        return { score: 90, verdict: ReviewVerdict.Passed, checks: [], notes: "指摘なし" };
      },
    });

    await usecase.execute("job-1");

    const items = await repo.findItems("job-1");
    expect(items[0].issueId).toBe("i-a"); // 記事は残る
    expect(items[0].reviewNotes).toContain("審査できませんでした");
    expect(items[1].reviewScore).toBe(90); // 次の記事は普通に審査される
  });

  it("正常系: 要約に合格数と公開数を出す", async () => {
    const { usecase, repo } = build(queuedJob(twoTopics, 2), { autoPublish: true });

    await usecase.execute("job-1");

    expect((await repo.findById("job-1"))?.summary).toContain("合格 2/2 件 / 公開 2 件");
  });
});

describe("RunGenerationJob（トピックの抽出）", () => {
  const discoveryParams: GenerationJobParams = {
    kind: GenerationJobKind.TrendDiscovery,
    targetCount: 25,
    triggeredAtIso: "2026-07-29T06:00:00Z",
  };

  it("正常系: 抽出できたら件数を要約に残す（次の段は抽出側が積む）", async () => {
    const { usecase, repo } = build(queuedJob(discoveryParams, 1), {});

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.state).toBe(GenerationJobState.Succeeded);
    expect(finished?.summary).toContain("3 件の主題を抽出");
    expect(finished?.error).toBeNull();
  });

  it("正常系: 目標本数と予定回をそのまま抽出へ渡す", async () => {
    const calls: { targetCount: number; dueAt: string }[] = [];
    const { usecase } = build(queuedJob(discoveryParams, 1), {
      discovery: (targetCount, dueAt) => {
        calls.push({ targetCount, dueAt });
        return {
          jobId: "next-1",
          queued: 1,
          categories: 1,
          attempted: 1,
          returned: 3,
          sources: 6,
          regions: 0,
          duplicates: 0,
          rateLimited: false,
          discarded: { total: 0, undated: 0, stale: 0, samples: [] },
          failures: [],
        };
      },
    });

    await usecase.execute("job-1");

    expect(calls).toEqual([{ targetCount: 25, dueAt: "2026-07-29T06:00:00Z" }]);
  });

  it("正常系: 0 件だった理由をこのジョブ自身に残す（起動口ではなくこの段の責任）", async () => {
    // 以前は起動口が抽出を抱えていたため、失敗が起動口に埋もれて一覧から追えなかった。
    const { usecase, repo } = build(queuedJob(discoveryParams, 1), {
      discovery: () => ({
        jobId: null,
        queued: 0,
        categories: 0,
        attempted: 1,
        returned: 0,
        sources: null,
        regions: 0,
        duplicates: 0,
        rateLimited: false,
        discarded: { total: 0, undated: 0, stale: 0, samples: [] },
        failures: ["経済: web 検索が拒否されました"],
      }),
    });

    await usecase.execute("job-1");

    const finished = await repo.findById("job-1");
    expect(finished?.summary).toContain("1 件も抽出できませんでした");
    expect(finished?.error).toContain("web 検索が拒否されました");
  });

  it("正常系: レート上限に当たったら上限停止で決着する", async () => {
    const { usecase, repo } = build(queuedJob(discoveryParams, 1), {
      discovery: () => ({
        jobId: "next-1",
        queued: 2,
        categories: 1,
        attempted: 1,
        returned: 3,
        sources: 6,
        regions: 0,
        duplicates: 0,
        rateLimited: true,
        discarded: { total: 0, undated: 0, stale: 0, samples: [] },
        failures: [],
      }),
    });

    await usecase.execute("job-1");

    expect((await repo.findById("job-1"))?.state).toBe(GenerationJobState.RateLimited);
  });
});
