import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AiSettingsRepository } from "../../ports/aiSettingsRepository.ts";
import type { IssueDraftGeneratorRegistry } from "../../ports/issueDraftGeneratorRegistry.ts";
import { isKnownModel } from "./aiModelCatalog.ts";
import type { AiSettings } from "./aiSettings.ts";
import { AiSettingsValidationError } from "./aiSettingsValidationError.ts";

/**
 * AI 設定を保存するユースケース。
 *
 * 「鍵が入っていないプロバイダ」「カタログに無いモデル」を保存させない — 保存できてしまうと
 * 生成時に初めて失敗し、原因が設定画面から見えなくなるため。
 *
 * 思考の深さ（effort）は形の検証のみ（値は入口の zod が担保する）。非対応モデルを選んでいる間も
 * 値は保存しておき（対応モデルへ戻したときに選び直さなくてよい）、生成時に渡さない
 * （{@link resolveEffort}）ことで API エラーを避ける。
 */
@injectable()
export class UpdateAiSettings {
  constructor(
    @inject(TOKENS.AI_SETTINGS_REPOSITORY) private readonly repository: AiSettingsRepository,
    @inject(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: IssueDraftGeneratorRegistry,
  ) {}

  /**
   * 設定を検証して保存する。
   * @param settings - 保存する設定（{@link AiSettings}）。
   * @returns 保存した設定。
   * @throws {AiSettingsValidationError} プロバイダが使えない、またはモデルがカタログに無い場合。
   */
  async execute(settings: AiSettings): Promise<AiSettings> {
    const available = await this.registry.availableProviders();
    if (!available.includes(settings.provider)) {
      throw new AiSettingsValidationError(
        `このプロバイダは API キーが設定されていないため選べません: ${settings.provider}`,
      );
    }
    if (!isKnownModel(settings.provider, settings.model)) {
      throw new AiSettingsValidationError(`カタログに無いモデルです: ${settings.model}`);
    }
    await this.repository.save(settings);
    return settings;
  }
}
