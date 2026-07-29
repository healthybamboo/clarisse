import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { ScheduleRunRepository } from "../../ports/scheduleRunRepository.ts";
import type { ScheduleRun } from "../../schedule/scheduleRun.ts";

/** 1 ページに出す件数。記録は積み上がる一方なので、必ず区切って読む。 */
export const SCHEDULE_RUNS_PAGE_SIZE = 50;

/**
 * 実行記録の 1 ページぶん。
 * @property runs - この ページの記録（新しい順）。
 * @property total - 記録の総数。
 * @property page - いまのページ番号（1 始まり）。
 * @property hasNext - 次のページがあれば `true`。
 * @property hasPrev - 前のページがあれば `true`。
 */
export interface ScheduleRunPage {
  runs: ScheduleRun[];
  total: number;
  page: number;
  hasNext: boolean;
  hasPrev: boolean;
}

/**
 * 定期実行の記録をページ単位で取るユースケース。
 *
 * 記録は 10 分ごとのティッカーぶん積み上がるので、**全件は読まない**。
 */
@injectable()
export class GetScheduleRuns {
  constructor(
    @inject(TOKENS.SCHEDULE_RUN_REPOSITORY) private readonly repository: ScheduleRunRepository,
  ) {}

  /**
   * 指定ページの記録を取る。
   * @param page - ページ番号（1 始まり。1 未満は 1 として扱う）。
   * @returns そのページの記録とページ送りの情報（{@link ScheduleRunPage}）。
   */
  async execute(page = 1): Promise<ScheduleRunPage> {
    const current = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
    const offset = (current - 1) * SCHEDULE_RUNS_PAGE_SIZE;
    const [runs, total] = await Promise.all([
      this.repository.findRecent(SCHEDULE_RUNS_PAGE_SIZE, offset),
      this.repository.count(),
    ]);
    return {
      runs,
      total,
      page: current,
      hasNext: offset + runs.length < total,
      hasPrev: current > 1,
    };
  }
}
