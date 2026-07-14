import type { DomainObject } from "./domainObject";

/**
 * エンティティの契約。
 *
 * 同一性は ID で判断する（値ではなく同一性を持つ）。{@link DomainObject} を継承するので
 * {@link ValueObject} と型で区別できる。具体的なエンティティは {@link EntityBase} を継承した
 * クラスで実装する。
 * @property id - 一意な識別子（UUID 文字列）。
 */
export interface Entity extends DomainObject {
  readonly id: string;

  /**
   * 別のエンティティと同一（同じ型・同じ ID）かを判定する。
   * @param other - 比較対象。
   * @returns 同じ型で ID が一致すれば `true`。
   */
  equals(other: Entity): boolean;
}

/**
 * エンティティの基底クラス。
 *
 * `equals` を「同一クラスかつ同一 ID」で提供する。`isValid` は各エンティティが保持する
 * 値オブジェクト/子エンティティの `isValid` を呼び、自身の集約不変条件と合わせて再帰的に検証する。
 */
export abstract class EntityBase implements Entity {
  readonly id: string;

  /**
   * @param id - 一意な識別子（UUID 文字列）。
   */
  constructor(id: string) {
    this.id = id;
  }

  /**
   * 自身の集約不変条件と、保持する子ドメインオブジェクトの妥当性を再帰的に判定する。
   * @returns すべて満たせば `true`。
   */
  abstract isValid(): boolean;

  /**
   * 同一クラスかつ同一 ID かを判定する。
   * @param other - 比較対象。
   * @returns 同じクラスで ID が一致すれば `true`。
   */
  equals(other: Entity): boolean {
    if (other == null || other.constructor !== this.constructor) {
      return false;
    }
    return this.id === other.id;
  }
}
