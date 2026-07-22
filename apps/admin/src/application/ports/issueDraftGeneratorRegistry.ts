// 複数プロバイダの生成器を束ねるポート。どのプロバイダが使えるかは API キーの有無で決まり、
// キーは DB（暗号化）と env に散らばっているので、消費側 application には「引ける」契約だけ置く。
// キーは画面から登録・削除できて再起動を挟まないため、解決は都度（非同期）行う。
import type { AiProvider } from "../usecases/aiSettings/aiProvider.ts";
import type { IssueDraftGenerator } from "./issueDraftGenerator.ts";

/**
 * プロバイダごとの {@link IssueDraftGenerator} を引く契約。
 */
export interface IssueDraftGeneratorRegistry {
  /**
   * API キーが設定されていて実際に使えるプロバイダを返す。
   * @returns 使えるプロバイダの配列。1 つも無ければ空配列（AI の導線を出さない）。
   */
  availableProviders(): Promise<AiProvider[]>;

  /**
   * プロバイダに対応する生成器を返す。
   * @param provider - 引くプロバイダ。
   * @returns 対応する生成器。キーが無ければ `null`。
   */
  find(provider: AiProvider): Promise<IssueDraftGenerator | null>;
}
