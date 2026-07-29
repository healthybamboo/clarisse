// 記事の採点器を解決するポート。採点は構造化出力が要るだけで web 検索は要らないが、実装の揃って
// いる Anthropic に寄せる（意見マップ生成と同じ判断）。キーは画面から登録・削除できるので都度解決する。
import type { ArticleReviewer } from "./articleReviewer.ts";

/**
 * {@link ArticleReviewer} を引く契約（Anthropic 専用）。
 */
export interface ArticleReviewerRegistry {
  /**
   * 使える Anthropic キーがあれば採点器を返す。
   * @returns 採点器。キーが無ければ `null`（採点せず機械チェックだけで判定する）。
   */
  find(): Promise<ArticleReviewer | null>;
}
