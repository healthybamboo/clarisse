import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AiSettingsRepository } from "../../ports/aiSettingsRepository.ts";
import type { IssueDraftGeneratorRegistry } from "../../ports/issueDraftGeneratorRegistry.ts";
import { defaultModelFor, isKnownModel } from "./aiModelCatalog.ts";
import type { AiProvider } from "./aiProvider.ts";
import type { AiSettings } from "./aiSettings.ts";

/**
 * 設定画面と生成が共有する「いま何が使えて、何が選ばれているか」。
 * @property available - API キーが入っていて選べるプロバイダ。
 * @property stored - DB に保存されている設定。未設定なら `null`。
 * @property effective - 実際に使われる設定。使えるプロバイダが 1 つも無ければ `null`。
 */
export interface AiSettingsView {
  available: AiProvider[];
  stored: AiSettings | null;
  effective: AiSettings | null;
}

/**
 * 有効な AI 設定を解決するユースケース。
 *
 * 保存済みの設定が「使えるプロバイダ・カタログにあるモデル」を指していればそれを採用し、
 * そうでなければ（未設定・鍵が外れた・モデルが廃止された）使える先頭プロバイダの既定モデルへ
 * 落とす。設定画面と生成画面が同じ判断を共有できるよう、判断はここ 1 箇所に置く。
 */
@injectable()
export class GetAiSettings {
  constructor(
    @inject(TOKENS.AI_SETTINGS_REPOSITORY) private readonly repository: AiSettingsRepository,
    @inject(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: IssueDraftGeneratorRegistry,
  ) {}

  /**
   * 使えるプロバイダと、保存済み/実効の設定を返す。
   * @returns 解決結果（{@link AiSettingsView}）。
   */
  async execute(): Promise<AiSettingsView> {
    const available = this.registry.availableProviders();
    const stored = await this.repository.load();
    const usable =
      stored && available.includes(stored.provider) && isKnownModel(stored.provider, stored.model)
        ? stored
        : null;
    const fallback = available[0];
    const effective =
      usable ?? (fallback ? { provider: fallback, model: defaultModelFor(fallback) } : null);
    return { available, stored, effective };
  }
}
