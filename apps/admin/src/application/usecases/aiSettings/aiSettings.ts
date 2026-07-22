import type { AiProvider } from "./aiProvider.ts";

/**
 * 下書き生成に使うプロバイダとモデルの設定（設定画面で選び、DB に 1 行だけ持つ）。
 * @property provider - 使用するプロバイダ（{@link AiProvider}）。
 * @property model - 使用するモデル ID（カタログの値）。
 */
export interface AiSettings {
  provider: AiProvider;
  model: string;
}
