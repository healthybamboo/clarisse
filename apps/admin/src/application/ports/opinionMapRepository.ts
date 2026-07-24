import type { OpinionMap } from "@clarisse/domain";

// 意見マップ集約の MariaDB（編集元）リポジトリ契約。admin が唯一の消費者で読み書き両方を使うので
// ポートは分割せず 1 つにまとめる。実装は infrastructure（MariaDbOpinionMapRepository）。
// DI トークンは TOKENS.OPINION_MAP_REPOSITORY。

/**
 * OpinionMap（意見マップ）集約のリポジトリ契約（読み書き）。
 *
 * 永続化の詳細（SQL・ドライバ）は実装に閉じ、ドメイン型（{@link OpinionMap}）でやり取りする。
 * 集約は `opinion_maps` ＋ `stances` の複数テーブルに跨る。
 */
export interface OpinionMapRepository {
  /**
   * トピックに紐づく意見マップをすべて取得する。
   * @param topicId - 属する Topic（Issue）の ID。
   * @returns 意見マップの配列。1 件も無ければ空配列。
   */
  findByTopic(topicId: string): Promise<OpinionMap[]>;

  /**
   * ID で 1 件の意見マップを取得する。
   * @param id - 取得する意見マップの ID。
   * @returns 該当する {@link OpinionMap}。存在しなければ `null`。
   */
  findById(id: string): Promise<OpinionMap | null>;

  /**
   * 意見マップを新規保存または更新する（upsert。立場は全置換）。
   * @param opinionMap - 保存する {@link OpinionMap}。
   */
  save(opinionMap: OpinionMap): Promise<void>;

  /**
   * ID で意見マップを削除する（立場ごと）。
   * @param id - 削除する意見マップの ID。
   */
  delete(id: string): Promise<void>;
}
