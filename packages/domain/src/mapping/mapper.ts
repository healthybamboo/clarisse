// データマッピングの共通契約。具象マッパーはこれを実装し、T（ターゲット）で命名する
// （T が User なら UserMapper）。純粋・決定的・副作用なし。詳細は clarisse-engineering skill。

/**
 * 単一ソース S をターゲット T へ写すマッパー。
 */
export interface Mapper<S, T> {
  /**
   * ソースをターゲットへ写す。
   * @param source - 変換元。
   * @returns 変換後の T。
   */
  map(source: S): T;
}

/**
 * 2 つのソース S1・S2 を 1 つの T へ合成するマッパー（複数 → 1 つ）。
 */
export interface DualMapper<S1, S2, T> {
  /**
   * 2 つのソースを合成して T を作る。
   * @param first - 1 つ目のソース。
   * @param second - 2 つ目のソース。
   * @returns 合成した T。
   */
  map(first: S1, second: S2): T;
}
