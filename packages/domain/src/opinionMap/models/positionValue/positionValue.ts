import { ValueObjectBase } from "../../../kernel";
import { InvalidPositionValueError } from "./invalidPositionValueError";

/**
 * 意見軸上の位置を表す値オブジェクト（-1.0〜+1.0）。
 *
 * 是正(-1.0) ⇔ 容認(+1.0) のスペクトラム。負が是正側、正が容認側。表示バケット
 * （{@link StanceBucket}）はこの値から導出する。`isValid()` で範囲を検証し、{@link Stance} の
 * `isValid()` から再帰的に呼ばれる。
 */
export class PositionValue extends ValueObjectBase {
  /** 保持する生の数値（-1.0〜+1.0）。 */
  readonly value: number;

  /**
   * 検証せずに包む。妥当性は {@link isValid} で確認する。境界で弾くなら {@link of} を使う。
   * @param value - 位置候補（-1.0〜+1.0、両端含む）。
   */
  constructor(value: number) {
    super();
    this.value = value;
  }

  /**
   * -1.0〜+1.0（両端含む）の有限数かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return Number.isFinite(this.value) && this.value >= -1 && this.value <= 1;
  }

  /**
   * 検証済みの {@link PositionValue} を生成する（不正なら送出）。
   * @param value - 位置候補。
   * @returns 検証済みの {@link PositionValue}。
   * @throws {InvalidPositionValueError} 有限数でない、または -1.0〜+1.0 の範囲外の場合。
   */
  static of(value: number): PositionValue {
    const positionValue = new PositionValue(value);
    if (!positionValue.isValid()) {
      throw new InvalidPositionValueError(value);
    }
    return positionValue;
  }
}
