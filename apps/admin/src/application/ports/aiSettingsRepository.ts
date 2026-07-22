// AI 設定の永続化ポート。admin でしか使わない運用設定なので消費側の application 層に置き、
// infrastructure（MariaDB）が実装する（依存性逆転）。
import type { AiSettings } from "../usecases/aiSettings/aiSettings.ts";

/**
 * AI 設定を読み書きする契約。設定は 1 行だけ持つ。
 */
export interface AiSettingsRepository {
  /**
   * 保存済みの設定を読む。
   * @returns 保存済みの {@link AiSettings}。未設定なら `null`。
   */
  load(): Promise<AiSettings | null>;

  /**
   * 設定を保存する（既存があれば上書き）。
   * @param settings - 保存する設定。
   */
  save(settings: AiSettings): Promise<void>;
}
