// Web 検索でトレンドを拾える発見器を引く契約。ライブ検索を持つプロバイダだけが対象なので、
// 使えるかどうかは実行時（キーの有無・対応プロバイダ）で決まる。実装は infrastructure。
import type { AiProvider } from "../usecases/aiSettings/aiProvider.ts";
import type { TrendDiscoverer } from "./trendDiscoverer.ts";

/**
 * プロバイダごとの {@link TrendDiscoverer} を引く契約。
 */
export interface TrendDiscovererRegistry {
  /**
   * プロバイダに対応するトレンド発見器を返す。
   * @param provider - 引くプロバイダ。
   * @returns 対応する {@link TrendDiscoverer}。キーが無い・Web 検索に未対応なら `null`。
   */
  find(provider: AiProvider): Promise<TrendDiscoverer | null>;
}
