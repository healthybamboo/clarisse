// 広告枠の位置を表す固定キー。reader の配置と 1 対 1 で対応し、admin はこのキーごとに
// 「何を出すか」を決める。値は永続化・URL に出る安定した文字列。

/**
 * 広告枠の位置。
 *
 * - `TopBelowStories` … トップの「いま追うべき出来事」グリッドの下
 * - `ArticleBelowMap` … 記事ページの因果マップの下
 *
 * **枠を増やすときはここに足す**（reader 側の配置とセットで増やす）。文字列を直接書かないこと
 * ——キーが増減したときに追随漏れが起きる。
 */
export enum AdSlotKey {
  TopBelowStories = "TOP_BELOW_STORIES",
  ArticleBelowMap = "ARTICLE_BELOW_MAP",
}
