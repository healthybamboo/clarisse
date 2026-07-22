import type { Mapper } from "@clarisse/domain";
import type { InferSelectModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import { AiProvider } from "../../../application/usecases/aiSettings/aiProvider.ts";
import type { AiSettings } from "../../../application/usecases/aiSettings/aiSettings.ts";
import type { aiSettings } from "../schema/index.ts";

/** `ai_settings` の SELECT 行型（スキーマから派生）。 */
export type AiSettingsRow = InferSelectModel<typeof aiSettings>;

/**
 * `ai_settings` の行 → AI 設定（T = AiSettings）。
 *
 * `provider` 列は素の文字列なので、既知のプロバイダでなければ「未設定」として `null` を返す
 * （カタログから消えたプロバイダの行が残っていても、画面が壊れず既定へ戻る）。
 */
@injectable()
export class AiSettingsMapper implements Mapper<AiSettingsRow, AiSettings | null> {
  /**
   * 行を AI 設定へ写す。
   * @param row - `ai_settings` の 1 行。
   * @returns 設定。`provider` が未知の値なら `null`。
   */
  map(row: AiSettingsRow): AiSettings | null {
    const provider = Object.values(AiProvider).find((value) => value === row.provider);
    return provider ? { provider, model: row.model } : null;
  }
}
