import type { I18nText } from "@clarisse/i18n";
import { ValueObjectBase } from "../../kernel";

/**
 * 意見マップの軸（是正 ⇔ 容認 のスペクトラムの両極ラベル）。
 *
 * ID を持たない値オブジェクト。軸の概念は言語非依存だが、極のラベルは表示解決される
 * （{@link I18nText}）。
 */
export class OpinionAxis extends ValueObjectBase {
  /** 左極（是正側）のラベル（{@link I18nText}）。 */
  readonly leftPole: I18nText;
  /** 右極（容認側）のラベル（{@link I18nText}）。 */
  readonly rightPole: I18nText;

  /**
   * @param params - 生成パラメータ。
   * @param params.leftPole - 左極（是正側）のラベル。
   * @param params.rightPole - 右極（容認側）のラベル。
   */
  constructor(params: { leftPole: I18nText; rightPole: I18nText }) {
    super();
    this.leftPole = params.leftPole;
    this.rightPole = params.rightPole;
  }

  /**
   * 両極のラベル（EN）が非空かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return this.leftPole.en.length > 0 && this.rightPole.en.length > 0;
  }
}
