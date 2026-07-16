// トップページのビューモデル（表示用に解決済みの型）。ロジック（loader）とは分けて定義する。
// これらは page が受け取って描画するだけの presentation 契約で、I/O も業務ルールも持たない。

/**
 * トップの記事カード（ロケール解決済み）。
 * @property topicId トピック ID（因果マップ等への導線）。
 * @property slug URL 用 slug。
 * @property title 表示タイトル（ロケール解決済み）。
 * @property categoryId カテゴリ ID。
 * @property categoryName カテゴリ表示名（ロケール解決済み）。
 * @property categoryColorToken カテゴリ配色トークン（テーマ変数名）。
 * @property leadCauseConfidence 代表的な原因の確信度（0–100）。無ければ `null`。
 * @property leadFutureConfidence 代表的な未来の確信度（0–100）。無ければ `null`。
 * @property isBreaking 速報か。
 * @property publishedAt 公開日時（ISO 8601 UTC）。無ければ `null`。
 */
export interface TopicCardView {
  topicId: string;
  slug: string;
  title: string;
  categoryId: string;
  categoryName: string;
  categoryColorToken: string;
  leadCauseConfidence: number | null;
  leadFutureConfidence: number | null;
  isBreaking: boolean;
  publishedAt: string | null;
}

/**
 * 「割れている論点」バー（ロケール解決済み）。
 * @property opinionMapId 意見マップ ID。
 * @property topicId 紐づくトピック ID（導線用）。
 * @property question 論点の問い（ロケール解決済み）。
 * @property leftRatio 是正寄りの割合（0.0–1.0）。
 * @property neutralRatio 中立の割合（0.0–1.0）。
 * @property rightRatio 容認寄りの割合（0.0–1.0）。
 * @property analyzedCount 分析した記事数。
 */
export interface ContestedPointView {
  opinionMapId: string;
  topicId: string;
  question: string;
  leftRatio: number;
  neutralRatio: number;
  rightRatio: number;
  analyzedCount: number;
}

/**
 * トップページの表示に必要なデータ。
 * @property topicCards 記事カード一覧（速報 → 新着順）。
 * @property contestedPoints 割れている論点一覧（分析件数の多い順）。
 * @property error D1 到達不能などのエラー文（無ければ `null`）。
 */
export interface HomeData {
  topicCards: TopicCardView[];
  contestedPoints: ContestedPointView[];
  error: string | null;
}
