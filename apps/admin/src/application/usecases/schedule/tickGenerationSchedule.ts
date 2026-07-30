import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { Clock } from "../../ports/clock.ts";
import type { GenerationScheduleRepository } from "../../ports/generationScheduleRepository.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { ScheduleRunRepository } from "../../ports/scheduleRunRepository.ts";
import type { GenerationSchedule } from "../../schedule/generationSchedule.ts";
import { computeNextRunAt, isScheduleDue } from "../../schedule/scheduleTiming.ts";
import { describeTrendDiscard } from "../issue/trendDiscardReport.ts";
import { TREND_RECENCY_DAYS } from "../issue/trendRecency.ts";
import { NotificationEvent } from "../notification/notificationEvent.ts";
import type { NotifyEvent } from "../notification/notifyEvent.ts";
import {
  RunScheduledBatchGeneration,
  type ScheduledBatchResult,
} from "./runScheduledBatchGeneration.ts";

/**
 * ティッカーに叩かれた 1 回の結末。
 *
 * 値は HTTP レスポンス（運用の `curl` / CronJob のログ）に載るので安定した文字列にする。
 */
export enum ScheduleTickOutcome {
  /** まだ実行すべき時刻ではない（無効・予定時刻前・今回分は実行済み）。 */
  NotDue = "not_due",
  /** バッチを積んだ。 */
  Queued = "queued",
  /** 実行はしたが 1 本も積めなかった（カテゴリが無い・トレンドが拾えない）。 */
  NothingToQueue = "nothing_to_queue",
  /** トレンド取得がレート上限に当たって途中で打ち切った。 */
  RateLimited = "rate_limited",
  /** 実行しようとして失敗した。 */
  Failed = "failed",
}

/**
 * ティッカー 1 回ぶんの結果。
 * @property outcome - 結末（{@link ScheduleTickOutcome}）。
 * @property queued - 積んだ主題の数。積まなかったなら 0。
 * @property jobId - 積んだ生成ジョブの ID。無ければ `null`。
 * @property nextRunAt - この回のあとの次回実行時刻（ISO 8601 UTC）。無効なら `null`。
 * @property error - 失敗理由。失敗していなければ `null`。
 */
export interface ScheduleTickResult {
  outcome: ScheduleTickOutcome;
  queued: number;
  jobId: string | null;
  nextRunAt: string | null;
  error: string | null;
}

/**
 * 「いまは実行すべき時刻か」を判定し、該当するときだけ定期生成を起こすユースケース。
 *
 * **k8s の CronJob は短い間隔でこれを叩くだけのティッカー**にしてある（cron 式は manifest に固定）。
 * 実行タイミングの決定は保存済みスケジュールと {@link isScheduleDue} が持つので、**cron 式を変えずに
 * 管理画面だけで実行間隔を変えられる**（もっとリアルタイム寄りにしたければティッカーの間隔を詰める）。
 *
 * 起動すると決めたら**先に実行実績を進めてから**バッチを走らせる: ティッカーが重なって叩かれても、
 * 同じ回を二度起動しない。バッチが失敗しても次回時刻は進んだままにする（同じ失敗を延々と繰り返す
 * より、次の回に賭ける方が運用が読める）。成功・失敗・上限停止はいずれも通知する
 * （成功時の「何が作られたか」の一覧は、ジョブ完了時の通知が持つ）。
 */
@injectable()
export class TickGenerationSchedule {
  constructor(
    @inject(TOKENS.GENERATION_SCHEDULE_REPOSITORY)
    private readonly repository: GenerationScheduleRepository,
    @inject(RunScheduledBatchGeneration) private readonly batch: RunScheduledBatchGeneration,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
    @inject(TOKENS.NOTIFY_EVENT) private readonly notify: NotifyEvent,
    @inject(TOKENS.SCHEDULE_RUN_REPOSITORY) private readonly runs: ScheduleRunRepository,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * 実行すべき時刻なら定期生成を起こす。
   *
   * 例外は投げない（ティッカーに 500 を返して再試行させても事態は良くならないため、結果として返す）。
   * @returns 1 回ぶんの結果（{@link ScheduleTickResult}）。
   */
  async execute(): Promise<ScheduleTickResult> {
    const now = this.clock.nowIso();
    const schedule = await this.repository.load();
    if (schedule === null || !isScheduleDue(schedule, now)) {
      return {
        outcome: ScheduleTickOutcome.NotDue,
        queued: 0,
        jobId: null,
        nextRunAt: schedule?.nextRunAt ?? null,
        error: null,
      };
    }

    const dueAt = schedule.nextRunAt ?? now;
    const advanced = await this.advance(schedule, now);
    try {
      const batch = await this.batch.execute(schedule.articlesPerRun, dueAt);
      // 上限に当たったなら（何本か積めていても）そう伝える＝残りが作られていないことを気づける。
      const outcome = batch.rateLimited
        ? ScheduleTickOutcome.RateLimited
        : batch.queued === 0
          ? ScheduleTickOutcome.NothingToQueue
          : ScheduleTickOutcome.Queued;
      if (outcome !== ScheduleTickOutcome.Queued) {
        await this.notify.execute(
          NotificationEvent.AiGenerationCompleted,
          // 通知にも理由を載せる。「作る主題がありませんでした」だけでは受け取った側が動けない。
          this.messageOf(outcome, batch.queued, advanced.nextRunAt, this.reasonOf(batch)),
        );
      }
      // 1 本も積めなかった回は**なぜ 0 件なのか**を残す。「対象なし」だけでは、書式違いで日付が
      // 読めていないのか本当に古い話題しか無いのかを切り分けられない。
      await this.record(
        now,
        outcome,
        batch.queued,
        batch.jobId,
        outcome === ScheduleTickOutcome.NothingToQueue ? this.reasonOf(batch) : null,
      );
      return {
        outcome,
        queued: batch.queued,
        jobId: batch.jobId,
        nextRunAt: advanced.nextRunAt,
        error: null,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      await this.notify.execute(
        NotificationEvent.AiGenerationCompleted,
        this.messageOf(ScheduleTickOutcome.Failed, 0, advanced.nextRunAt, reason),
      );
      await this.record(now, ScheduleTickOutcome.Failed, 0, null, reason);
      return {
        outcome: ScheduleTickOutcome.Failed,
        queued: 0,
        jobId: null,
        nextRunAt: advanced.nextRunAt,
        error: reason,
      };
    }
  }

  /**
   * 1 本も積めなかった理由を 1 行にまとめる。
   *
   * **カテゴリごとの失敗を必ず載せる**——以前はログにだけ書いていたため、全カテゴリで取得に失敗しても
   * 画面には「対象なし」としか出ず、原因が運用者から見えなかった。鮮度で落ちた内訳と両方あり得るので、
   * どちらも出す。
   * @param batch - バッチの結果。
   * @returns 理由の 1 行。何も言うことがなければ `null`。
   */
  private reasonOf(batch: ScheduledBatchResult): string | null {
    const parts = [
      batch.failures.length > 0 ? `トレンド取得に失敗: ${batch.failures.join(" / ")}` : "",
      describeTrendDiscard(batch.discarded, TREND_RECENCY_DAYS),
    ].filter((part) => part.length > 0);
    if (parts.length > 0) return parts.join("\n");
    // 失敗も除外も無いなら、AI が候補そのものを返さなかった（プロンプトが効いていない可能性）。
    return "AI が主題の候補を 1 件も返しませんでした（鮮度で落ちたものもありません）";
  }

  /**
   * 起動した 1 回ぶんを記録する。
   *
   * **起動した回はすべて残す**（積めた回だけでなく、1 本も積めなかった回・失敗した回も）。
   * 実行実績（`lastRunAt`）は二重起動を防ぐためバッチの前に進めるので、これが無いと
   * 「起動したのに生成ジョブが無い」状態の理由が追えない。記録に失敗しても実行結果は返す
   * （履歴のために本処理を落とさない）。
   * @param ranAt - 起動した時刻（ISO 8601 UTC）。
   * @param outcome - その回の結末。
   * @param queued - 積んだ主題の数。
   * @param jobId - 積んだ生成ジョブの ID。無ければ `null`。
   * @param error - 失敗理由。無ければ `null`。
   */
  private async record(
    ranAt: string,
    outcome: ScheduleTickOutcome,
    queued: number,
    jobId: string | null,
    error: string | null,
  ): Promise<void> {
    try {
      await this.runs.record({
        id: this.ids.next(),
        ranAt,
        outcome,
        queuedCount: queued,
        jobId,
        error,
      });
    } catch (failure) {
      console.warn("[schedule] failed to record run", failure);
    }
  }

  /**
   * 実行実績を進めて保存する（前回実行＝いま・次回実行＝この設定での次のスロット）。
   * @param schedule - 起動すると決めたスケジュール。
   * @param nowIso - いまの時刻（ISO 8601 UTC）。
   * @returns 進めたあとのスケジュール。
   */
  private async advance(schedule: GenerationSchedule, nowIso: string): Promise<GenerationSchedule> {
    const advanced: GenerationSchedule = {
      ...schedule,
      lastRunAt: nowIso,
      nextRunAt: computeNextRunAt(schedule, nowIso),
    };
    await this.repository.save(advanced);
    return advanced;
  }

  /**
   * 結末から通知本文（プレーンテキスト）を組み立てる。
   * @param outcome - この回の結末。
   * @param queued - 積んだ主題の数。
   * @param nextRunAt - 次回実行時刻。
   * @param reason - 失敗理由（あれば）。
   * @returns 通知に載せる本文。
   */
  private messageOf(
    outcome: ScheduleTickOutcome,
    queued: number,
    nextRunAt: string | null,
    reason: string | null,
  ): string {
    const head =
      outcome === ScheduleTickOutcome.RateLimited
        ? `[Clarisse] 定期生成がレート上限で停止しました（${queued} 本を投入済み）`
        : outcome === ScheduleTickOutcome.Failed
          ? "[Clarisse] 定期生成の起動に失敗しました"
          : "[Clarisse] 定期生成を起動しましたが、作る主題がありませんでした";
    const detail = reason === null ? "" : `${reason}\n`;
    return `${head}\n${detail}次回予定: ${nextRunAt ?? "なし"}\n/jobs`;
  }
}
