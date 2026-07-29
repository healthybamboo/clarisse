import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { PipelineSettings } from "../../../application/pipeline/pipelineSettings.ts";
import type { pipelineSettings } from "../schema/index.ts";

/** 編集元(MariaDB) `pipeline_settings` の SELECT 行型。 */
export type PipelineSettingsRow = typeof pipelineSettings.$inferSelect;

/**
 * 編集元(MariaDB) の `pipeline_settings` 行 → application の {@link PipelineSettings}
 * （T = PipelineSettings）。
 *
 * 時刻は他の運用メタと同じく **ISO 8601 UTC・秒精度**へ揃える（画面と通知で同じ形だけを扱う）。
 */
@injectable()
export class PipelineSettingsMapper implements Mapper<PipelineSettingsRow, PipelineSettings> {
  /**
   * `pipeline_settings` 行を {@link PipelineSettings} へ写す。
   * @param row - `pipeline_settings` の行。
   * @returns 対応する {@link PipelineSettings}。
   */
  map(row: PipelineSettingsRow): PipelineSettings {
    return {
      autoPublish: row.autoPublish,
      passingScore: row.passingScore,
      updatedAt: this.toIso(row.updatedAt),
    };
  }

  /**
   * MariaDB の `DATETIME` 文字列を ISO 8601 UTC・秒精度へ整える。
   * @param value - `YYYY-MM-DD HH:mm:ss`（小数秒が付くことがある）。
   * @returns `YYYY-MM-DDTHH:mm:ssZ` 形式の文字列。
   */
  private toIso(value: string): string {
    return `${value.replace(" ", "T").slice(0, 19)}Z`;
  }
}
