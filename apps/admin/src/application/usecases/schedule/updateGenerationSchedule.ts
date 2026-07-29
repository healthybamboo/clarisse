import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { Clock } from "../../ports/clock.ts";
import type { GenerationScheduleRepository } from "../../ports/generationScheduleRepository.ts";
import type { GenerationSchedule } from "../../schedule/generationSchedule.ts";
import { computeNextRunAt } from "../../schedule/scheduleTiming.ts";
import type { GenerationScheduleCommand } from "./generationScheduleCommand.ts";

/**
 * スケジュール設定を保存するユースケース。
 *
 * ここが「**選ぶだけの指定 → 次回実行時刻**」の変換点。保存のたびに次回実行時刻を計算し直すので、
 * 編集者は cron 式を書かずに実行タイミングを変えられる（k8s 側の cron 式は固定のまま）。
 * 無効にした場合は次回実行時刻を消す（無効なのに予定が残っているように見せない）。
 * 実行実績（`lastRunAt`）は編集で消さずに引き継ぐ。
 */
@injectable()
export class UpdateGenerationSchedule {
  constructor(
    @inject(TOKENS.GENERATION_SCHEDULE_REPOSITORY)
    private readonly repository: GenerationScheduleRepository,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * 設定を保存し、次回実行時刻を計算し直す。
   * @param command - 境界で検証済みの設定（{@link GenerationScheduleCommand}）。
   * @returns 保存後のスケジュール設定（次回実行時刻つき）。
   */
  async execute(command: GenerationScheduleCommand): Promise<GenerationSchedule> {
    const now = this.clock.nowIso();
    const current = await this.repository.load();
    const schedule: GenerationSchedule = {
      ...command,
      lastRunAt: current?.lastRunAt ?? null,
      nextRunAt: command.enabled ? computeNextRunAt(command, now) : null,
      updatedAt: now,
    };
    await this.repository.save(schedule);
    return schedule;
  }
}
