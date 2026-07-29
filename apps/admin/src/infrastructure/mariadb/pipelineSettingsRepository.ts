import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { PipelineSettings } from "../../application/pipeline/pipelineSettings.ts";
import type { PipelineSettingsRepository } from "../../application/ports/pipelineSettingsRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { PipelineSettingsMapper } from "./mapper/pipelineSettings.mapper.ts";
import { pipelineSettings } from "./schema/index.ts";

/** 設定は 1 行だけ持つので主キーは固定にする。 */
const SINGLETON_ID = "default";

/**
 * 自動運用設定の MariaDB 実装（{@link PipelineSettingsRepository}）。
 *
 * 行は 1 つだけ（固定キー）。`save` は主キー衝突で更新に落ちる upsert なので、初回保存も更新も
 * 同じ 1 メソッドで書ける。
 */
@injectable()
export class MariaDbPipelineSettingsRepository implements PipelineSettingsRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.PIPELINE_SETTINGS_MAPPER) private readonly toSettings: PipelineSettingsMapper,
  ) {}

  /**
   * 保存済みの設定を読む。
   * @returns 保存済みの設定。まだ保存していなければ `null`。
   */
  async load(): Promise<PipelineSettings | null> {
    const [row] = await this.db
      .select()
      .from(pipelineSettings)
      .where(eq(pipelineSettings.id, SINGLETON_ID));
    return row ? this.toSettings.map(row) : null;
  }

  /**
   * 設定を保存する（無ければ挿入・あれば更新）。
   * @param settings - 保存する設定。
   */
  async save(settings: PipelineSettings): Promise<void> {
    await this.db
      .insert(pipelineSettings)
      .values({
        id: SINGLETON_ID,
        autoPublish: settings.autoPublish,
        passingScore: settings.passingScore,
      })
      .onDuplicateKeyUpdate({
        set: { autoPublish: settings.autoPublish, passingScore: settings.passingScore },
      });
  }
}
