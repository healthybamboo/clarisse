import type { GenerationScheduleRepository } from "../../../ports/generationScheduleRepository.ts";
import type { GenerationSchedule } from "../../../schedule/generationSchedule.ts";

/**
 * テスト用の {@link GenerationScheduleRepository} fake（メモリ 1 件）。
 *
 * 保存の履歴を残すので、「起動前に実行実績を進めたか」の順序も検証できる。
 */
export class InMemoryGenerationScheduleRepository implements GenerationScheduleRepository {
  /** 現在保存されている設定。未保存なら `null`。 */
  current: GenerationSchedule | null = null;
  /** 保存された順の履歴（内容は保存時点のコピー）。 */
  readonly history: GenerationSchedule[] = [];

  /**
   * 保存済みの設定を返す。
   * @returns 保存済みの設定。未保存なら `null`。
   */
  async load(): Promise<GenerationSchedule | null> {
    return this.current;
  }

  /**
   * 設定を保存する（履歴にも積む）。
   * @param schedule - 保存する設定。
   */
  async save(schedule: GenerationSchedule): Promise<void> {
    this.current = { ...schedule };
    this.history.push({ ...schedule });
  }
}
