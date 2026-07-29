import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { GenerationScheduleRepository } from "../../ports/generationScheduleRepository.ts";
import {
  DEFAULT_GENERATION_SCHEDULE,
  type GenerationSchedule,
} from "../../schedule/generationSchedule.ts";

/**
 * 定期生成のスケジュール設定を取得するユースケース（設定画面の表示用）。
 *
 * まだ一度も保存していない環境でも画面を出せるよう、**未保存なら既定値**
 * （{@link DEFAULT_GENERATION_SCHEDULE}＝無効）を返す。呼び出し側は `null` を扱わなくてよい。
 */
@injectable()
export class GetGenerationSchedule {
  constructor(
    @inject(TOKENS.GENERATION_SCHEDULE_REPOSITORY)
    private readonly repository: GenerationScheduleRepository,
  ) {}

  /**
   * いまのスケジュール設定を返す。
   * @returns 保存済みの設定。未保存なら既定値（無効・6 時間ごと）。
   */
  async execute(): Promise<GenerationSchedule> {
    return (await this.repository.load()) ?? DEFAULT_GENERATION_SCHEDULE;
  }
}
