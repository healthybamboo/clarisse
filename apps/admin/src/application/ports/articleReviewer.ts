// 生成した記事を AI に採点させる契約。消費側 admin の application 層に置き、infrastructure の
// AI アダプタが実装する（依存性逆転）。

import type { AiEffort } from "../usecases/aiSettings/aiEffort.ts";

/**
 * 採点に渡す記事の中身（読ませるために平文へ落としたもの）。
 * @property title - 見出し。
 * @property lead - リード文。
 * @property focal - 中心の事象の説明。
 * @property causes - 原因ノードの「見出し: 説明」を並べたもの。
 * @property futures - 未来ノードの「見出し: 説明」を並べたもの。
 * @property sources - 出典の「媒体 / 見出し / URL」を並べたもの。
 * @property stances - 意見マップの「媒体: 立場の一言」を並べたもの。
 */
export interface ArticleReviewSubject {
  title: string;
  lead: string;
  focal: string;
  causes: readonly string[];
  futures: readonly string[];
  sources: readonly string[];
  stances: readonly string[];
}

/**
 * 採点の依頼。
 * @property model - 使用するモデル ID。
 * @property effort - 思考の深さ（{@link AiEffort}）。`null` なら実装は effort を渡さない。
 * @property subject - 採点する記事（{@link ArticleReviewSubject}）。
 */
export interface ArticleReviewRequest {
  model: string;
  effort: AiEffort | null;
  subject: ArticleReviewSubject;
}

/**
 * 採点の結果。
 * @property score - 総合点（0–100）。
 * @property notes - 人が読む講評（日本語）。良い点ではなく**直すべき点**を書かせる。
 */
export interface ArticleReviewScore {
  score: number;
  notes: string;
}

/**
 * 生成した記事を採点する契約。
 *
 * 見れば分かる欠陥（出典が無い・リンク切れ）は機械チェックが担う。ここが見るのは**読まないと
 * 分からないこと**——事実の整合、因果の妥当性、中立性、日本語としての読みやすさ。
 */
export interface ArticleReviewer {
  /**
   * 記事を採点する。
   * @param request - 採点の依頼（{@link ArticleReviewRequest}）。
   * @returns 点数と講評（{@link ArticleReviewScore}）。
   * @throws {Error} API が拒否した・出力がスキーマに適合しない場合。
   */
  review(request: ArticleReviewRequest): Promise<ArticleReviewScore>;
}
