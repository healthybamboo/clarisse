import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import { RegionCode } from "./regionCode";

/**
 * 配信対象の国/地域カタログ。
 *
 * 媒体ロスターや意見フレーミングを国別にスコープするための軸（{@link RegionCode}）。因果の
 * 骨格はグローバルだが、`opinion_*` 系はこの region で切り替える。表示は単一 D1 をクエリ時の
 * フィルタで振り分ける（国ごとに DB を分けない）。
 */
export class Region extends EntityBase {
  /** 地域コード（{@link RegionCode}）。 */
  readonly code: RegionCode;
  /** 表示名（{@link I18nText}）。 */
  readonly name: I18nText;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.code - 地域コード（{@link RegionCode}）。
   * @param params.name - 表示名（{@link I18nText}）。
   */
  constructor(params: { id: string; code: RegionCode; name: I18nText }) {
    super(params.id);
    this.code = params.code;
    this.name = params.name;
  }

  /**
   * 地域コードが既知の値で、表示名（EN）が非空かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return Object.values(RegionCode).includes(this.code) && this.name.en.length > 0;
  }
}
