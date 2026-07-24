// 意見マップ生成器を解決するポート。生成は web 検索の要るディープリサーチなので Anthropic 専用。
// キーは DB（暗号化）と env に散らばり、画面から登録・削除できて再起動を挟まないため、解決は都度行う。
import type { OpinionMapDraftGenerator } from "./opinionMapDraftGenerator.ts";

/**
 * 意見マップの {@link OpinionMapDraftGenerator} を引く契約（Anthropic 専用）。
 */
export interface OpinionMapDraftGeneratorRegistry {
  /**
   * 使える Anthropic キーがあれば意見マップ生成器を返す。
   * @returns 生成器。Anthropic のキーが無ければ `null`（意見マップ AI 生成の導線を出さない）。
   */
  find(): Promise<OpinionMapDraftGenerator | null>;
}
