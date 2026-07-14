// ドメイン構成要素（ValueObject / Entity）が共通で満たす最上位の契約。
// これを継承して ValueObject と Entity をそれぞれ定義し、両者を型で区別できるようにする。

/**
 * ドメインオブジェクトの最上位契約。
 *
 * {@link ValueObject} と {@link Entity} はこれを継承する。`isValid()` は自身の不変条件に加え、
 * 保持する子ドメインオブジェクトの `isValid()` も再帰的に呼び、全体の妥当性を返すこと
 * （再帰的検証）。
 */
export interface DomainObject {
  /**
   * 自身と、保持する子ドメインオブジェクトの不変条件をすべて満たすかを再帰的に判定する。
   * @returns すべての不変条件を満たせば `true`。
   */
  isValid(): boolean;
}
