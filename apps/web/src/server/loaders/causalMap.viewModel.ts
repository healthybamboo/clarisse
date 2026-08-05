// 因果マップページのビューモデル（表示用に解決済みの型）。ロジック（loader）とは分けて定義する。
// page/features が受け取って描画するだけの presentation 契約で、I/O も業務ルールも持たない。

/**
 * 因果ノードの出典 1 件（読者向けに解決済み）。
 * @property outlet 媒体名。
 * @property title 記事見出し。
 * @property url 記事 URL。
 * @property note 要点（ロケール解決済み）。
 * @property imageUrl 記事の代表画像（og:image）。取れていなければ `null`。
 */
export interface SourceView {
  outlet: string;
  title: string;
  url: string;
  note: string;
  imageUrl: string | null;
}

/**
 * 因果ツリー上の 1 ノード（原因側 or 未来側。再帰的に子を持つ）。
 * @property id ノード ID。
 * @property title 見出し（ロケール解決済み）。
 * @property description 説明（ロケール解決済み）。
 * @property confidence 確信度（0–100、%表示）。
 * @property kindLabel 認識ラベルの表示名（事実/背景/予測/諸説あり、ロケール解決済み）。
 * @property isContested 「諸説あり」か（破線表示などに使う）。
 * @property edgeWeight 親との接続エッジの重み（0.0–1.0、線の太さ）。無ければ `null`。
 * @property sources この節の主張を裏づける出典（ロケール解決済み）。無ければ空配列。
 * @property children 子ノード（さらに上流の原因／さらに先の未来）。
 */
export interface CausalNodeView {
  id: string;
  /** 事象の slug。この事象を中心に据えた地図 `/map/<slug>` への遷移に使う。 */
  slug: string;
  title: string;
  description: string;
  confidence: number;
  kindLabel: string;
  isContested: boolean;
  edgeWeight: number | null;
  sources: SourceView[];
  children: CausalNodeView[];
}

/**
 * 因果マップページの表示に必要なデータ一式（すべてロケール解決済み）。
 * @property slug トピックの slug。
 * @property topicId トピック ID（トップ導線等に使う）。
 * @property focalEventId 中心の事象 ID（意見マップの取得に使う）。
 * @property topicTitle トピック見出し。
 * @property lead リード文。
 * @property categoryId カテゴリ ID（パンくずから一覧へ絞り込むリンクに使う）。無ければ空文字。
 * @property categoryName カテゴリ表示名（パンくず用）。
 * @property categoryColorToken カテゴリ配色トークン。
 * @property heroImageUrl ヒーロー画像の公開 URL（Cloudflare R2）。無ければ `null`。**借り物は載せない**
 *   ので、出所つきの旧データはここへ来る前に落としている（{@link resolveHeroImageUrl}）。
 * @property heroImageAiGenerated 画像が AI 生成なら `true`。**読者に必ず明示する**ので、
 *   表示側が出し分けられるようにビューまで運ぶ。
 * @property publishedAt 公開日時（ISO 8601 UTC。`<time datetime>` にそのまま入れる）。無ければ `null`。
 * @property publishedAtLabel 公開日の読者向け表記（ロケール解決済み）。日付が無い／読めなければ `null`。
 * @property causeRoots 原因ツリーの根（焦点直下の原因。上へ展開）。
 * @property futureRoots 未来ツリーの根（焦点直下の未来。下へ展開）。
 * @property causeCount 原因ノードの総数。
 * @property futureCount 未来ノードの総数。
 */
export interface CausalMapView {
  slug: string;
  topicId: string;
  focalEventId: string;
  topicTitle: string;
  lead: string;
  categoryId: string;
  categoryName: string;
  categoryColorToken: string;
  heroImageUrl: string | null;
  heroImageAiGenerated: boolean;
  publishedAt: string | null;
  publishedAtLabel: string | null;
  causeRoots: CausalNodeView[];
  futureRoots: CausalNodeView[];
  causeCount: number;
  futureCount: number;
}
