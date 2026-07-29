// 定期生成のスケジュール設定を編集元(MariaDB) に置くためのポート。消費側 admin の application 層に
// 契約を置き、infrastructure（MariaDB アダプタ）が実装する（依存性逆転）。
// 設定は 1 件だけ（グローバルな運用設定）なので、ID を取らない load/save の 2 メソッドで足りる。
import type { GenerationSchedule } from "../schedule/generationSchedule.ts";

/**
 * 定期生成のスケジュール設定を保管する契約。
 */
export interface GenerationScheduleRepository {
  /**
   * 保存済みのスケジュール設定を読む。
   * @returns 保存済みの設定。まだ一度も保存していなければ `null`。
   */
  load(): Promise<GenerationSchedule | null>;

  /**
   * スケジュール設定を丸ごと保存する（無ければ挿入・あれば更新）。
   * @param schedule - 保存する設定。
   */
  save(schedule: GenerationSchedule): Promise<void>;
}
