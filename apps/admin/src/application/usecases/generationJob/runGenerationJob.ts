import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { GenerationJob } from "../../jobs/generationJob.ts";
import type { GenerationJobItem } from "../../jobs/generationJobItem.ts";
import { GenerationJobKind } from "../../jobs/generationJobKind.ts";
import {
  type GenerationJobParams,
  parseGenerationJobParams,
} from "../../jobs/generationJobParams.ts";
import { canTransition, GenerationJobState } from "../../jobs/generationJobState.ts";
import { isRateLimitError } from "../../jobs/rateLimit.ts";
import type { Clock } from "../../ports/clock.ts";
import type { GenerationJobRepository } from "../../ports/generationJobRepository.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import { ReviewVerdict } from "../../review/articleReview.ts";
import { GenerateIssueDrafts, type IssueDraftBatchResult } from "../issue/generateIssueDrafts.ts";
import { GenerateIssueHeroImage } from "../issue/generateIssueHeroImage.ts";
import {
  listIssueDraftBatchItems,
  summarizeIssueDraftBatch,
} from "../issue/issueDraftBatchSummary.ts";
import type { IssueGenerationCommand } from "../issue/issueGenerationCommand.ts";
import { PublishIssueNow } from "../issue/publishIssueNow.ts";
import { NotificationEvent } from "../notification/notificationEvent.ts";
import type { NotifyEvent } from "../notification/notifyEvent.ts";
import type { GenerateOpinionMapDraft } from "../opinionMap/generateOpinionMapDraft.ts";
import type { OpinionMapGenerationCommand } from "../opinionMap/opinionMapGenerationCommand.ts";
import { PublishIssueOpinionMap } from "../opinionMap/publishIssueOpinionMap.ts";
import { GetPipelineSettings } from "../pipeline/getPipelineSettings.ts";
import { ReviewGeneratedArticle } from "../pipeline/reviewGeneratedArticle.ts";
import { describeBatchShortfall } from "../schedule/batchShortfall.ts";
import { RunScheduledBatchGeneration } from "../schedule/runScheduledBatchGeneration.ts";

/**
 * ジョブ 1 件の決着（永続化する姿と、通知にだけ載せる明細）。
 *
 * 明細（作られた記事の一覧）は 1 行要約と違って**行に残さず通知にだけ出す**——一覧表のセルに
 * 数十行を詰め込まないため。
 * @property job - 保存する決着後のジョブ。
 * @property detail - 通知に添える複数行の明細。無ければ `null`。
 * @property items - 詳細画面に残す成果物の記録（{@link GenerationJobItem}）。
 */
interface JobOutcome {
  job: GenerationJob;
  detail: string | null;
  items: GenerationJobItem[];
}

/** 種別ごとの日本語名（通知本文に出す）。画面のラベル表と同じ語を使う。 */
const KIND_TEXT: Readonly<Record<GenerationJobKind, string>> = {
  [GenerationJobKind.TrendDiscovery]: "トピックの抽出",
  [GenerationJobKind.IssueDrafts]: "イシューの下書き",
  [GenerationJobKind.OpinionMap]: "意見マップ",
};

/**
 * 積まれた生成ジョブを 1 件実行するユースケース。
 *
 * 状態は「待機 → 実行中 → 完了 / 失敗 / 上限停止」の一方向に進み、**節目ごとに必ず DB へ書く**
 * （進捗も 1 件ごとに書くので、Pod が落ちてもどこまで進んだかが残る）。既に実行中/決着済みの
 * ジョブを渡されても二重実行しない（{@link canTransition} で弾く）。
 *
 * レート上限（{@link isRateLimitError}）に当たった回は**その回だけ安全に停止**し、何本作れたかを
 * 要約に残す。他の例外は通常の失敗として記録する。決着したら {@link NotifyEvent} で成功・失敗・
 * 上限停止をそれぞれ通知する（購読していなければ何も起きない）。
 */
@injectable()
export class RunGenerationJob {
  constructor(
    @inject(TOKENS.GENERATION_JOB_REPOSITORY)
    private readonly repository: GenerationJobRepository,
    @inject(GenerateIssueDrafts) private readonly issueDrafts: GenerateIssueDrafts,
    @inject(RunScheduledBatchGeneration) private readonly batch: RunScheduledBatchGeneration,
    @inject(TOKENS.GENERATE_OPINION_MAP_DRAFT)
    private readonly opinionMap: GenerateOpinionMapDraft,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
    @inject(TOKENS.NOTIFY_EVENT) private readonly notify: NotifyEvent,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
    @inject(ReviewGeneratedArticle) private readonly review: ReviewGeneratedArticle,
    @inject(GetPipelineSettings) private readonly pipeline: GetPipelineSettings,
    @inject(PublishIssueNow) private readonly publishNow: PublishIssueNow,
    @inject(GenerateIssueHeroImage) private readonly heroImage: GenerateIssueHeroImage,
    @inject(PublishIssueOpinionMap) private readonly opinionMapPublish: PublishIssueOpinionMap,
  ) {}

  /**
   * ジョブを 1 件実行し、結果を永続化して通知する。
   *
   * 例外は投げない（実行結果はすべてジョブ行に残る）。ジョブが見つからない・既に実行中/決着済みの
   * 場合は何もしない。
   * @param jobId - 実行するジョブの ID。
   */
  async execute(jobId: string): Promise<void> {
    const job = await this.repository.findById(jobId);
    if (!job) return;
    if (!canTransition(job.state, GenerationJobState.Running)) return;

    const running: GenerationJob = {
      ...job,
      state: GenerationJobState.Running,
      startedAt: this.clock.nowIso(),
    };
    await this.repository.save(running);

    let finished: JobOutcome;
    try {
      const params = parseGenerationJobParams(running.params);
      finished = await this.runByKind(running, params);
    } catch (error) {
      finished = { job: this.toFailed(running, error), detail: null, items: [] };
    }
    await this.repository.save(finished.job);
    // 決着時にもう一度、確定した内容で書き直す（途中経過の書き込みを最終結果で置き換える）。
    await this.repository.saveItems(finished.job.id, finished.items);
    await this.notify.execute(
      NotificationEvent.AiGenerationCompleted,
      this.messageOf(finished.job, finished.detail),
    );
  }

  /**
   * 種別ごとの実行へ振り分ける。
   * @param job - 実行中に遷移済みのジョブ。
   * @param params - 検証済みの入力。
   * @returns 決着後のジョブと通知の明細。
   */
  private async runByKind(job: GenerationJob, params: GenerationJobParams): Promise<JobOutcome> {
    if (params.kind === GenerationJobKind.TrendDiscovery) {
      return await this.runTrendDiscovery(job, params.targetCount, params.triggeredAtIso);
    }
    if (params.kind === GenerationJobKind.IssueDrafts) {
      return await this.runIssueDrafts(job, params.commands);
    }
    return await this.runOpinionMap(job, params.command);
  }

  /**
   * トピックの抽出を実行し、拾えたぶんで次の段（下書き生成）を積む。
   *
   * **抽出を独立した段にする**のがこのジョブの意味。以前は定期実行の起動口が抽出を同期で抱えていて、
   * 抽出の失敗が起動口の中に埋もれ、ジョブ一覧からは「何も作られなかった」ようにしか見えなかった。
   * 段を分けると、抽出・生成・審査のどこで止まったかが一覧の行として残る。
   * @param job - 実行中に遷移済みのジョブ。
   * @param targetCount - この回で作りたい記事の本数。
   * @param triggeredAtIso - どの予定回の抽出か（次の段のジョブ名に使う）。
   * @returns 決着後のジョブ（完了 or 上限停止）。
   */
  private async runTrendDiscovery(
    job: GenerationJob,
    targetCount: number,
    triggeredAtIso: string,
  ): Promise<JobOutcome> {
    const batch = await this.batch.execute(targetCount, triggeredAtIso);
    const reason = describeBatchShortfall(batch);
    return {
      job: {
        ...job,
        state: batch.rateLimited ? GenerationJobState.RateLimited : GenerationJobState.Succeeded,
        done: 1,
        summary:
          batch.queued > 0
            ? `${batch.queued} 件の主題を抽出し、生成ジョブを積みました（${batch.categories} カテゴリ）`
            : "主題を 1 件も抽出できませんでした",
        // 0 件だった回は**なぜ 0 件か**をジョブ自身に残す（起動口ではなくこの段の責任）。
        error: batch.queued > 0 ? null : reason,
        finishedAt: this.clock.nowIso(),
      },
      detail: null,
      items: [],
    };
  }

  /**
   * イシュー下書きのまとめ生成を実行する（1 件ごとに進捗を永続化する）。
   * @param job - 実行中に遷移済みのジョブ。
   * @param commands - 生成条件（{@link IssueGenerationCommand}）の配列。
   * @returns 決着後のジョブ（完了 or 上限停止）と、作られた記事の明細。
   */
  private async runIssueDrafts(
    job: GenerationJob,
    commands: readonly IssueGenerationCommand[],
  ): Promise<JobOutcome> {
    // 進捗は**いまの行を読み直して**書く。実行中に中止されると state が cancelled に変わっているので、
    // 手元の（実行中の）姿で上書きすると中止指示を踏み潰してしまう。
    let cancelled = false;
    // 途中経過は何度も書き直すので、**同じ項目には同じ ID を使い回す**（毎回採番すると、
    // 画面を更新するたび行の ID が変わってしまう）。位置（投入順）で引ける表を持つ。
    const itemIds = new Map<number, string>();
    const idFor = (position: number): string => {
      const existing = itemIds.get(position);
      if (existing !== undefined) return existing;
      const id = this.ids.next();
      itemIds.set(position, id);
      return id;
    };
    const result = await this.issueDrafts.execute(
      commands,
      async (done, _total, snapshot) => {
        const current = await this.repository.findById(job.id);
        if (current === null) return;
        if (current.state === GenerationJobState.Cancelled) cancelled = true;
        await this.repository.save({ ...current, done });
        // **できた分から見せる**。決着まで書かないと、走っている間ずっと詳細が空になり
        // 「何も作られていない」ように見えてしまう。
        await this.repository.saveItems(job.id, this.toItems(job.id, snapshot, idFor));
      },
      () => cancelled,
    );
    const done = result.created.length + result.failed.length;
    const items = this.toItems(job.id, result, idFor);
    // 生成し終えてから審査する。1 本ごとに挟むと、生成の途中で外部への往復（リンク確認・採点）が
    // 入って全体が長引くため。審査の結果は 1 件ごとに書くので、途中経過は画面で追える。
    const publishedCount = await this.reviewAndGate(job.id, items);
    const summary = `${summarizeIssueDraftBatch(result)}${this.describeGate(items, publishedCount)}`;
    return {
      job: {
        ...job,
        state: result.cancelled
          ? GenerationJobState.Cancelled
          : result.rateLimited
            ? GenerationJobState.RateLimited
            : GenerationJobState.Succeeded,
        done,
        summary,
        error: null,
        finishedAt: this.clock.nowIso(),
      },
      // 定期生成のように 1 ジョブで数十本作る回でも、「何が作られたか」が 1 通で分かるようにする。
      detail: listIssueDraftBatchItems(result),
      items,
    };
  }

  /**
   * 意見マップ生成を実行する（項目は 1 件）。
   * @param job - 実行中に遷移済みのジョブ。
   * @param command - 生成条件（{@link OpinionMapGenerationCommand}）。
   * @returns 決着後のジョブ（完了 or 上限停止）。明細は持たない（項目が 1 件なので要約で足りる）。
   * @throws {Error} レート上限以外の失敗（呼び出し元が失敗として記録する）。
   */
  private async runOpinionMap(
    job: GenerationJob,
    command: OpinionMapGenerationCommand,
  ): Promise<JobOutcome> {
    try {
      const { diagnostics } = await this.opinionMap.execute(command);
      return {
        job: {
          ...job,
          state: GenerationJobState.Succeeded,
          done: 1,
          summary: `意見マップを生成しました（AI 提案 ${diagnostics.proposed} 件 → 採用 ${diagnostics.matched} 件）`,
          error: null,
          finishedAt: this.clock.nowIso(),
        },
        detail: null,
        items: [
          {
            id: this.ids.next(),
            jobId: job.id,
            position: 0,
            topic: job.label,
            issueId: command.topicId,
            error: null,
            opinionGenerated: true,
            opinionStanceCount: diagnostics.matched,
            opinionError: null,
            reviewScore: null,
            reviewVerdict: null,
            reviewNotes: null,
            reviewChecks: null,
            published: false,
          },
        ],
      };
    } catch (error) {
      if (!isRateLimitError(error)) throw error;
      return {
        job: {
          ...job,
          state: GenerationJobState.RateLimited,
          done: 0,
          summary: "0 本生成してレート上限で停止しました",
          error: this.reasonOf(error),
          finishedAt: this.clock.nowIso(),
        },
        detail: null,
        items: [
          {
            id: this.ids.next(),
            jobId: job.id,
            position: 0,
            topic: job.label,
            issueId: command.topicId,
            error: null,
            opinionGenerated: false,
            opinionStanceCount: 0,
            opinionError: this.reasonOf(error),
            reviewScore: null,
            reviewVerdict: null,
            reviewNotes: null,
            reviewChecks: null,
            published: false,
          },
        ],
      };
    }
  }

  /**
   * 作られた記事を 1 本ずつ審査し、合格かつ自動公開が有効なら公開する。
   *
   * 審査に失敗しても**記事は残す**（審査は品質の目安であって、記事を捨てる仕組みではない）。
   * 自動公開が無効なら判定だけを記録し、公開は人の判断に委ねる。結果は 1 件ごとに書くので、
   * 走っている間も画面で追える。
   * @param jobId - 対象のジョブ ID。
   * @param items - 成果物の記録（審査結果をその場で書き込む）。
   * @returns 自動公開した本数。
   */
  private async reviewAndGate(jobId: string, items: GenerationJobItem[]): Promise<number> {
    const { autoPublish } = await this.pipeline.execute();
    let published = 0;
    for (const item of items) {
      if (item.issueId === null) continue;
      // 画像は審査の前に用意する（公開まで進んだ記事に画像が無い状態を作らないため）。
      // 出来映えは審査の対象外なので、ここでの失敗は記事の合否に影響させない。
      await this.generateHeroImage(item);
      try {
        const review = await this.review.execute(item.issueId);
        item.reviewScore = review.score;
        item.reviewVerdict = review.verdict;
        item.reviewNotes = review.notes;
        // 通った項目も残す。指摘（notes）は落ちた項目しか書かないので、これが無いと
        // 「何が確かめられたうえでの合格か」が後から辿れない。
        item.reviewChecks = review.checks;
        if (autoPublish && review.verdict === ReviewVerdict.Passed) {
          await this.publishNow.execute(item.issueId, this.clock.nowIso());
          item.published = true;
          published += 1;
          await this.publishOpinionMap(item);
        }
      } catch (error) {
        // 審査・公開でつまずいても次の記事へ進む（1 本の失敗で回全体を落とさない）。
        item.reviewNotes = `審査できませんでした: ${this.reasonOf(error)}`;
      }
      await this.repository.saveItems(jobId, items);
    }
    return published;
  }

  /**
   * 記事のヘッダー画像を AI に作らせる。
   *
   * **画像が作れなくても記事は残す。** 画像生成は記事生成と別プロバイダの鍵を使うので、鍵が無い環境
   * では丸ごと飛ばす（毎回失敗を記録しても運用の役に立たない）。鍵はあるのに失敗した場合だけ、
   * 理由を記録に残す。
   * @param item - 対象の成果物（失敗理由をその場で書き込む）。
   */
  private async generateHeroImage(item: GenerationJobItem): Promise<void> {
    if (item.issueId === null || !(await this.heroImage.canGenerate())) return;
    try {
      await this.heroImage.execute(item.issueId);
    } catch (error) {
      item.error = `画像を生成できませんでした: ${this.reasonOf(error)}`;
    }
  }

  /**
   * 自動公開した記事に紐づく意見マップも配信する。
   *
   * **記事だけを publish すると reader に「各媒体がどう報じたか」が欠けた記事が出る。** 意見マップは
   * 別集約なので記事の publish には含まれず、自動公開はこの 1 手を欠いていた。
   *
   * 記事は既に出ているので、ここで失敗しても記事の公開自体は取り消さない（読める記事を消す方が
   * 損失が大きい）。代わりに理由を成果物の記録に残し、運用が気づけるようにする——黙って欠けたまま
   * にすると、まさに今回のように「なぜか意見マップだけ出ない」状態が続く。
   * @param item - 公開した記事の記録（失敗理由をその場で書き込む）。
   */
  private async publishOpinionMap(item: GenerationJobItem): Promise<void> {
    if (item.issueId === null) return;
    try {
      await this.opinionMapPublish.execute(item.issueId);
    } catch (error) {
      item.opinionError = `意見マップの配信に失敗しました: ${this.reasonOf(error)}`;
    }
  }

  /**
   * 審査とゲートの結果を要約の末尾に足す 1 節にする。
   * @param items - 審査済みの成果物。
   * @param published - 自動公開した本数。
   * @returns 「・合格 3 件 / 公開 3 件」のような節。審査していなければ空文字。
   */
  private describeGate(items: readonly GenerationJobItem[], published: number): string {
    const reviewed = items.filter((item) => item.reviewVerdict !== null);
    if (reviewed.length === 0) return "";
    const passed = reviewed.filter((item) => item.reviewVerdict === ReviewVerdict.Passed).length;
    return `・合格 ${passed}/${reviewed.length} 件 / 公開 ${published} 件`;
  }

  /**
   * まとめ生成の結果を、詳細画面に残す成果物の記録へ写す。
   *
   * 成功と失敗は別配列に分かれているので、**投入順（`index`）で 1 本に戻してから**位置を振る
   * （どこまで進んで止まったかが並びから読めるようにする）。
   * @param jobId - 対象のジョブ ID。
   * @param result - まとめ生成の結果（途中経過でもよい）。
   * @param idFor - 投入順の位置に対して**安定した** ID を返す関数。
   * @returns 投入順に並んだ成果物の記録。
   */
  private toItems(
    jobId: string,
    result: IssueDraftBatchResult,
    idFor: (position: number) => string,
  ): GenerationJobItem[] {
    return [...result.created, ...result.failed]
      .sort((a, b) => a.index - b.index)
      .map((item) => ({
        id: idFor(item.index),
        jobId,
        position: item.index,
        topic: item.topic,
        issueId: item.issueId,
        error: item.error,
        opinionGenerated: item.opinion?.generated ?? false,
        opinionStanceCount: item.opinion?.stanceCount ?? 0,
        opinionError: item.opinion?.error ?? null,
        reviewScore: null,
        reviewVerdict: null,
        reviewNotes: null,
        reviewChecks: null,
        published: false,
      }));
  }

  /**
   * 例外で決着したジョブを失敗状態にする。
   * @param job - 実行中のジョブ。
   * @param error - 捕まえた例外。
   * @returns 失敗として記録するジョブ。
   */
  private toFailed(job: GenerationJob, error: unknown): GenerationJob {
    return {
      ...job,
      state: GenerationJobState.Failed,
      summary: "生成に失敗しました",
      error: this.reasonOf(error),
      finishedAt: this.clock.nowIso(),
    };
  }

  /**
   * 決着したジョブから通知本文（プレーンテキスト）を組み立てる。
   * @param job - 決着後のジョブ。
   * @param detail - 作られた記事の明細（複数行）。無ければ `null`。
   * @returns 通知に載せる本文。
   */
  private messageOf(job: GenerationJob, detail: string | null): string {
    const kind = KIND_TEXT[job.kind];
    const head =
      job.state === GenerationJobState.RateLimited
        ? `[Clarisse] バックグラウンド生成がレート上限で停止しました（${kind}）`
        : job.state === GenerationJobState.Failed
          ? `[Clarisse] バックグラウンド生成が失敗しました（${kind}）`
          : `[Clarisse] バックグラウンド生成が完了しました（${kind}）`;
    const outcome = job.error ?? job.summary ?? "";
    const items = detail === null || detail === "" ? "" : `${detail}\n`;
    return `${head}\n${job.label}\n${outcome}\n${items}/jobs`;
  }

  /**
   * 例外から画面/通知に出せる理由だけを取り出す。
   * @param error - 捕まえた例外。
   * @returns 理由の文字列。
   */
  private reasonOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
