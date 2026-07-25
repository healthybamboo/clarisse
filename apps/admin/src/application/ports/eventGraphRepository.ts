import type { CausalLink, Event, EventGraph } from "@clarisse/domain";

// 事象グラフのリポジトリ契約。編集元(MariaDB) 専用で web(reader) は D1 を直読みするため、共有 domain
// ではなく admin の application 層に置く（設計: design/EVENT_GRAPH.md）。admin が唯一の消費者で
// 読み書き両方を使うので、ポートは分割せず 1 つにまとめる。
// 実装は infrastructure（MariaDbEventGraphRepository）。DI トークンは TOKENS.EVENT_GRAPH_REPOSITORY。

/**
 * 事象グラフ（{@link Event} と {@link CausalLink}）のリポジトリ契約（読み書き）。
 *
 * グラフは共有なので「全部読む」ことはせず、**焦点から深さ N の近傍**を切り出して扱う
 * （{@link findGraphAround}）。永続化の詳細（SQL・ドライバ）は実装に閉じ、ドメイン型でやり取りする。
 */
export interface EventGraphRepository {
  /**
   * ID で 1 件の事象を取得する。
   * @param id - 事象の ID（UUID 文字列）。
   * @returns 該当する {@link Event}。存在しなければ `null`。
   */
  findEvent(id: string): Promise<Event | null>;

  /**
   * slug で 1 件の事象を取得する（事象ページの入口・重複チェックに使う）。
   * @param slug - 事象の slug。
   * @returns 該当する {@link Event}。存在しなければ `null`。
   */
  findEventBySlug(slug: string): Promise<Event | null>;

  /**
   * 直近に更新された事象を返す（生成時に既存事象の候補としてプロンプトへ入れる用途）。
   * @param limit - 最大件数。
   * @returns 更新が新しい順の {@link Event} 配列。
   */
  findRecentEvents(limit: number): Promise<Event[]>;

  /**
   * 見出し・slug の部分一致で事象を探す（エディタで既存事象を検索してリンクする用途）。
   * @param query - 検索語。空・空白のみなら直近の事象を返す。
   * @param limit - 最大件数。
   * @returns 一致した {@link Event} 配列（更新が新しい順）。
   */
  searchEvents(query: string, limit: number): Promise<Event[]>;

  /**
   * 焦点から深さ N までの近傍グラフを切り出す（原因側・未来側の両方向）。
   * @param focalEventId - 中心に据える事象の ID。
   * @param depth - たどる深さ（焦点の直下が 1）。
   * @returns 焦点を含む {@link EventGraph}。焦点が存在しなければ空のグラフ。
   */
  findGraphAround(focalEventId: string, depth: number): Promise<EventGraph>;

  /**
   * 事象を新規保存または更新する。
   * @param event - 保存する {@link Event}。
   */
  saveEvent(event: Event): Promise<void>;

  /**
   * ID で事象を削除する（先に繋がるリンクを外す）。
   * @param id - 削除する事象の ID。
   */
  deleteEvent(id: string): Promise<void>;

  /**
   * 因果リンクを新規保存または更新する。
   * @param link - 保存する {@link CausalLink}。
   */
  saveLink(link: CausalLink): Promise<void>;

  /**
   * ID で因果リンクを削除する。
   * @param id - 削除するリンクの ID。
   */
  deleteLink(id: string): Promise<void>;
}
