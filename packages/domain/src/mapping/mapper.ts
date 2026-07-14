// 汎用マッピング契約（純粋・I/O なし）。型 A → 型 B の変換は必ずこの I/F を実装した
// マッパークラスで行い、インラインの変換関数を各所に散らさない。実装は各層の mapper/ に置く。

/**
 * 単一ソース `S` を ターゲット `T` へ写す。
 */
export interface Mapper<S, T> {
  /**
   * ソースをターゲットへ変換する。
   * @param source - 変換元。
   * @returns 変換後の値。
   */
  map(source: S): T;
}

/**
 * 2 つのソース `S1`・`S2` を 1 つの `T` へ合成する。
 *
 * 3 つ以上が必要になったら入力をまとめる中間型を作って {@link Mapper} にする（I/F を増やさない）。
 */
export interface DualMapper<S1, S2, T> {
  /**
   * 2 つのソースを 1 つのターゲットへ合成する。
   * @param first - 第 1 ソース。
   * @param second - 第 2 ソース。
   * @returns 合成後の値。
   */
  map(first: S1, second: S2): T;
}
