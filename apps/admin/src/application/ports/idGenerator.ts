// 一意な ID を採番する契約。件数が実行時に決まる生成物（AI が作る因果ノード/エッジ）に ID を振るため、
// 非決定な採番をポートとして切り出す。テストは決定的な fake を挿して検証できる。

/**
 * 一意な ID を発番する契約。実装は infrastructure に置く（UUID v4）。
 */
export interface IdGenerator {
  /**
   * 新しい ID を 1 つ返す。
   * @returns 一意な ID 文字列。
   */
  next(): string;
}
