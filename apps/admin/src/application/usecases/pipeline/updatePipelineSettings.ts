import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { PipelineSettings } from "../../pipeline/pipelineSettings.ts";
import type { Clock } from "../../ports/clock.ts";
import type { PipelineSettingsRepository } from "../../ports/pipelineSettingsRepository.ts";

/**
 * 自動運用の設定を保存するユースケース入力（interface 層で zod 検証済み）。
 * @property autoPublish - 審査に合格した記事を自動で公開・配信するなら `true`。
 * @property passingScore - 合格とみなす最低点（0–100）。
 */
export interface PipelineSettingsCommand {
  autoPublish: boolean;
  passingScore: number;
}

/**
 * 自動運用の設定を保存するユースケース。
 */
@injectable()
export class UpdatePipelineSettings {
  constructor(
    @inject(TOKENS.PIPELINE_SETTINGS_REPOSITORY)
    private readonly repository: PipelineSettingsRepository,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * 設定を保存する。
   * @param command - 検証済みの入力（{@link PipelineSettingsCommand}）。
   * @returns 保存後の設定。
   */
  async execute(command: PipelineSettingsCommand): Promise<PipelineSettings> {
    const settings: PipelineSettings = {
      autoPublish: command.autoPublish,
      passingScore: command.passingScore,
      updatedAt: this.clock.nowIso(),
    };
    await this.repository.save(settings);
    return settings;
  }
}
