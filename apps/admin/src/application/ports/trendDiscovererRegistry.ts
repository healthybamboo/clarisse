// Web 検索でトレンドを拾える発見器を引く契約。ライブ検索を持つプロバイダだけが対象なので、
// 使えるかどうかは実行時（キーの有無・対応プロバイダ）で決まる。実装は infrastructure。
import type { TrendDiscoverer } from "./trendDiscoverer.ts";

/**
 * 使える {@link TrendDiscoverer} を引く契約。
 */
export interface TrendDiscovererRegistry {
  /**
   * いま使えるトレンド発見器を返す。
   * @returns 使える {@link TrendDiscoverer}。Web 検索対応のキーが無ければ `null`。
   */
  find(): Promise<TrendDiscoverer | null>;
}
