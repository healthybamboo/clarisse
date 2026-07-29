import type { AiEffort } from "./aiEffort.ts";
import type { AiProvider } from "./aiProvider.ts";

/**
 * 下書き生成に使うプロバイダ・モデル・思考の深さの設定（設定画面で選び、DB に 1 行だけ持つ）。
 * @property provider - 使用するプロバイダ（{@link AiProvider}）。
 * @property model - 使用するモデル ID（カタログの値）。
 * @property effort - 生成時の思考の深さ（{@link AiEffort}）。非対応モデルでは生成時に渡さない。
 */
export interface AiSettings {
  provider: AiProvider;
  model: string;
  effort: AiEffort;
}
