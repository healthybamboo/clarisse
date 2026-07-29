// 自動運用（生成 → 審査 → 公開）の設定の永続化契約。admin-only なので application 層に置く。
import type { PipelineSettings } from "../pipeline/pipelineSettings.ts";

/**
 * 自動運用設定の保管契約。
 *
 * 設定は 1 件だけ（全体で共有する運用スイッチ）なので、ID を取らない読み書きにする。
 */
export interface PipelineSettingsRepository {
  /**
   * 保存済みの設定を読む。
   * @returns 保存済みの設定。まだ保存していなければ `null`（呼び出し元が既定値を使う）。
   */
  load(): Promise<PipelineSettings | null>;

  /**
   * 設定を保存する（無ければ挿入・あれば更新）。
   * @param settings - 保存する設定。
   */
  save(settings: PipelineSettings): Promise<void>;
}
