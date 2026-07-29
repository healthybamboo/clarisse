import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import {
  DEFAULT_PIPELINE_SETTINGS,
  type PipelineSettings,
} from "../../pipeline/pipelineSettings.ts";
import type { PipelineSettingsRepository } from "../../ports/pipelineSettingsRepository.ts";

/**
 * 自動運用の設定を読むユースケース。
 *
 * 保存前は既定値（**自動公開オフ**）を返す。設定を保存する前に記事が勝手に公開されないようにする。
 */
@injectable()
export class GetPipelineSettings {
  constructor(
    @inject(TOKENS.PIPELINE_SETTINGS_REPOSITORY)
    private readonly repository: PipelineSettingsRepository,
  ) {}

  /**
   * いまの設定を読む。
   * @returns 保存済みの設定。無ければ既定値（{@link DEFAULT_PIPELINE_SETTINGS}）。
   */
  async execute(): Promise<PipelineSettings> {
    return (await this.repository.load()) ?? DEFAULT_PIPELINE_SETTINGS;
  }
}
