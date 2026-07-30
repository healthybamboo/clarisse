// トップページのビューモデル（表示用に解決済みの型）。ロジック（loader）とは分けて定義する。
// これらは page/features が受け取って描画するだけの presentation 契約で、I/O も業務ルールも持たない。

/**
 * トップの記事カード（ロケール解決済み）。hero・ストーリー・カテゴリ別見出しで共用する。
 * @property topicId トピック ID（因果マップ等への導線）。
 * @property slug URL 用 slug。
 * @property title 表示タイトル（ロケール解決済み）。
 * @property categoryId カテゴリ ID。
 * @property categoryName カテゴリ表示名（ロケール解決済み）。
 * @property categoryColorToken カテゴリ配色トークン（テーマ変数名、例 `--cat-econ`）。
 * @property heroImageUrl ヒーロー画像の公開 URL（Cloudflare R2 または借用元の og:image）。無ければ `null`。
 * @property heroImageCredit 画像の出所（媒体名と記事 URL）。自前入稿・画像なしなら `null`。
 * @property leadCauseConfidence 代表的な原因の確信度（0–100）。無ければ `null`。
 * @property leadFutureConfidence 代表的な未来の確信度（0–100）。無ければ `null`。
 * @property isBreaking 速報か。
 * @property publishedAt 公開日時（ISO 8601 UTC。`<time datetime>` にそのまま入れる）。無ければ `null`。
 * @property publishedAtLabel 公開日の読者向け表記（ロケール解決済み）。日付が無い／読めなければ `null`。
 */
export interface TopicCardView {
  topicId: string;
  slug: string;
  title: string;
  categoryId: string;
  categoryName: string;
  categoryColorToken: string;
  heroImageUrl: string | null;
  heroImageCredit: { outlet: string; url: string } | null;
  leadCauseConfidence: number | null;
  leadFutureConfidence: number | null;
  isBreaking: boolean;
  publishedAt: string | null;
  publishedAtLabel: string | null;
}

/**
 * 「割れている issue」バー / ティッカー要素（ロケール解決済み）。
 * @property opinionMapId 意見マップ ID。
 * @property eventId 紐づく事象 ID（導線用）。
 * @property title 紐づく issue の見出し（ロケール解決済み。論点は issue そのもの）。
 * @property leftRatio 是正寄りの割合（0.0–1.0）。
 * @property neutralRatio 中立の割合（0.0–1.0）。
 * @property rightRatio 容認寄りの割合（0.0–1.0）。
 * @property analyzedCount 分析した記事数。
 */
export interface ContestedPointView {
  opinionMapId: string;
  eventId: string;
  title: string;
  leftRatio: number;
  neutralRatio: number;
  rightRatio: number;
  analyzedCount: number;
}

/**
 * カテゴリ別見出しリストの 1 グループ。
 * @property categoryId カテゴリ ID。
 * @property categoryName カテゴリ表示名（ロケール解決済み）。
 * @property colorToken 見出し配色トークン（テーマ変数名）。
 * @property cards そのカテゴリの記事カード（表示順）。
 */
export interface CategoryGroup {
  categoryId: string;
  categoryName: string;
  colorToken: string;
  cards: TopicCardView[];
}

/**
 * 「いま読まれている」ランキングの 1 行。
 *
 * MVP では閲覧数の器（`v_ranking_entry`）が未整備のため、公開済みトピックからの編集ピック
 * （プレースホルダ）。ランキング実装は §7（後続 Issue）で置き換える。
 * @property rank 順位（1 始まり）。
 * @property slug 導線用 slug。
 * @property title 見出し（ロケール解決済み）。
 * @property source 出典・区分ラベル（当面はカテゴリ名）。
 */
export interface RankingItem {
  rank: number;
  slug: string;
  title: string;
  source: string;
}

/**
 * カテゴリナビ 1 項目（マストヘッドの見出しタブ）。
 * @property id カテゴリ ID。
 * @property name 表示名（ロケール解決済み）。
 */
export interface NavCategory {
  id: string;
  name: string;
}

/**
 * トップページの表示に必要なデータ一式（すべてロケール解決済み）。
 * @property hero リード記事（先頭のトピック）。公開が無ければ `null`。
 * @property breaking 速報バー用のトピック（`isBreaking` の先頭）。無ければ `null`。
 * @property stories 「いま追うべき出来事」グリッド用のカード（hero を除く）。
 * @property categoryGroups カテゴリ別見出しリスト。
 * @property ranking 「いま読まれている」ランキング（当面はプレースホルダ）。
 * @property contestedPoints 「割れている論点」ティッカー（分析件数の多い順）。
 * @property categories マストヘッドのカテゴリナビ項目。
 * @property error D1 到達不能などのエラー文（無ければ `null`）。
 */
export interface HomeData {
  hero: TopicCardView | null;
  breaking: TopicCardView | null;
  stories: TopicCardView[];
  categoryGroups: CategoryGroup[];
  ranking: RankingItem[];
  contestedPoints: ContestedPointView[];
  categories: NavCategory[];
  error: string | null;
}
