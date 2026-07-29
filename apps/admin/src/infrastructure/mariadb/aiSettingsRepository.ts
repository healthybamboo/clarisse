import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { AiSettingsRepository } from "../../application/ports/aiSettingsRepository.ts";
import type { AiSettings } from "../../application/usecases/aiSettings/aiSettings.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { AiSettingsMapper } from "./mapper/aiSettings.mapper.ts";
import { AI_SETTINGS_ROW_ID, type AiSettingsRowMapper } from "./mapper/aiSettingsRow.mapper.ts";
import { aiSettings } from "./schema/index.ts";

/**
 * AI 設定の MariaDB 実装（{@link AiSettingsRepository}）。
 *
 * 設定は固定キーの 1 行だけ。本クラスは問い合わせのみを担い、変換はマッパーに閉じる。
 */
@injectable()
export class MariaDbAiSettingsRepository implements AiSettingsRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.AI_SETTINGS_MAPPER) private readonly toDomain: AiSettingsMapper,
    @inject(TOKENS.AI_SETTINGS_ROW_MAPPER) private readonly toRow: AiSettingsRowMapper,
  ) {}

  /**
   * 保存済みの設定を読む。
   * @returns 保存済みの {@link AiSettings}。未設定・未知のプロバイダなら `null`。
   */
  async load(): Promise<AiSettings | null> {
    const [row] = await this.db
      .select()
      .from(aiSettings)
      .where(eq(aiSettings.id, AI_SETTINGS_ROW_ID));
    return row ? this.toDomain.map(row) : null;
  }

  /**
   * 設定を保存する（固定キーの 1 行を upsert）。
   * @param settings - 保存する {@link AiSettings}。
   */
  async save(settings: AiSettings): Promise<void> {
    const row = this.toRow.map(settings);
    await this.db
      .insert(aiSettings)
      .values(row)
      .onDuplicateKeyUpdate({
        set: { provider: row.provider, model: row.model, effort: row.effort },
      });
  }
}
