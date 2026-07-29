import type { Mapper } from "@clarisse/domain";
import type { InferInsertModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { AiSettings } from "../../../application/usecases/aiSettings/aiSettings.ts";
import type { aiSettings } from "../schema/index.ts";

/** `ai_settings` の INSERT 行型（スキーマから派生）。 */
export type AiSettingsInsert = InferInsertModel<typeof aiSettings>;

/** 設定は 1 行だけ持つので、主キーは固定値にする。 */
export const AI_SETTINGS_ROW_ID = "default";

/**
 * AI 設定 → `ai_settings` の挿入行（T = AiSettingsInsert）。
 */
@injectable()
export class AiSettingsRowMapper implements Mapper<AiSettings, AiSettingsInsert> {
  /**
   * 設定を挿入行へ写す。
   * @param settings - 保存する {@link AiSettings}。
   * @returns 固定の主キーを持つ挿入行。
   */
  map(settings: AiSettings): AiSettingsInsert {
    return {
      id: AI_SETTINGS_ROW_ID,
      provider: settings.provider,
      model: settings.model,
      effort: settings.effort,
    };
  }
}
