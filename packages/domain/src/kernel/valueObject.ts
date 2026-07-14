import type { DomainObject } from "./domainObject";

/**
 * 値オブジェクトの契約。
 *
 * 同一性は「値の等価性」で判断する（ID を持たない）。{@link DomainObject} を継承するので
 * {@link Entity} と型で区別できる。具体的な値オブジェクトは {@link ValueObjectBase} を継承した
 * クラスで実装する。
 */
export interface ValueObject extends DomainObject {
  /**
   * 別の値オブジェクトと値として等価かを判定する。
   * @param other - 比較対象。
   * @returns 同じ型で値が等価なら `true`。
   */
  equals(other: ValueObject): boolean;
}

/**
 * 値オブジェクトの基底クラス。
 *
 * `equals` を「同一クラスかつ保持値が構造的に等価」で提供する。`isValid` は各値オブジェクトが
 * 自身の許可形として実装する。保持値を持つ子値オブジェクトがあれば `isValid` 内でその
 * `isValid` を呼び、再帰的に検証する。
 */
export abstract class ValueObjectBase implements ValueObject {
  /**
   * 自身（および保持する子値オブジェクト）の不変条件を満たすかを再帰的に判定する。
   * @returns 妥当なら `true`。
   */
  abstract isValid(): boolean;

  /**
   * 同一クラスかつ保持値が構造的に等価かを判定する。
   * @param other - 比較対象。
   * @returns 同じクラスで値が等価なら `true`。
   */
  equals(other: ValueObject): boolean {
    if (other == null || other.constructor !== this.constructor) {
      return false;
    }
    return JSON.stringify(this) === JSON.stringify(other);
  }
}
