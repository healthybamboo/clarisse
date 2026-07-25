import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import type { PublishStatus } from "../../valueObject";
import type { OpinionAxis } from "./opinionAxis";
import type { Stance } from "./stance";

/**
 * {@link OpinionMap} の不変条件違反の種別。
 *
 * - `invalid-axis` … 軸自身の不変条件（{@link OpinionAxis.isValid}）に違反
 * - `invalid-stance` … 立場自身の不変条件（{@link Stance.isValid}。bucket 整合含む）に違反
 * - `duplicate-outlet` … 同一 OpinionMap 内で同じ {@link Outlet} が複数の立場を持つ
 */
export type OpinionMapViolationCode = "invalid-axis" | "invalid-stance" | "duplicate-outlet";

/**
 * {@link OpinionMap} の不変条件違反 1 件。
 * @property code - 違反の種別（{@link OpinionMapViolationCode}）。
 * @property detail - 具体的な違反内容（対象の ID など）。
 */
export interface OpinionMapViolation {
  code: OpinionMapViolationCode;
  detail: string;
}

/**
 * トピックの 1 論点についての意見マップ（各媒体の立場をスペクトラムに配置）。
 *
 * Topic とは独立した公開ライフサイクルを持つ別集約（アグリゲーション）で、`eventId` で
 * 事象を、`regionId` で配信国スコープを参照する。集約不変条件は {@link validate} が全件返し、
 * {@link isValid} はそれと子要素の妥当性から真偽を返す。
 */
export class OpinionMap extends EntityBase {
  /** 論点が紐づく {@link Event} の ID（参照）。 */
  readonly eventId: string;
  /** スコープする {@link Region} の ID（参照）。 */
  readonly regionId: string;
  /** 論点の問い（{@link I18nText}）。 */
  readonly question: I18nText;
  /** 意見軸（{@link OpinionAxis}）。 */
  readonly axis: OpinionAxis;
  /** 各媒体の立場（{@link Stance}）。 */
  readonly stances: readonly Stance[];
  /** 公開状態（{@link PublishStatus}）。 */
  readonly status: PublishStatus;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.eventId - 論点が紐づく {@link Event} の ID。
   * @param params.regionId - スコープする Region の ID。
   * @param params.question - 論点の問い（{@link I18nText}）。
   * @param params.axis - 意見軸（{@link OpinionAxis}）。
   * @param params.stances - 各媒体の立場（{@link Stance}）。
   * @param params.status - 公開状態（{@link PublishStatus}）。
   */
  constructor(params: {
    id: string;
    eventId: string;
    regionId: string;
    question: I18nText;
    axis: OpinionAxis;
    stances: readonly Stance[];
    status: PublishStatus;
  }) {
    super(params.id);
    this.eventId = params.eventId;
    this.regionId = params.regionId;
    this.question = params.question;
    this.axis = params.axis;
    this.stances = params.stances;
    this.status = params.status;
  }

  /**
   * すべての不変条件を満たし、かつ軸/立場が妥当かを再帰的に判定する。
   * @returns 違反が 1 件も無ければ `true`。
   */
  isValid(): boolean {
    return this.validate().length === 0;
  }

  /**
   * 不変条件違反をすべて収集して返す。
   *
   * 検査内容：軸・各立場自身の妥当性（{@link Stance.isValid}。bucket 整合含む）／1 つの
   * OpinionMap 内で {@link Outlet} は一意。
   * @returns 違反の配列（{@link OpinionMapViolation}）。妥当なら空配列。
   */
  validate(): OpinionMapViolation[] {
    const violations: OpinionMapViolation[] = [];
    if (!this.axis.isValid()) {
      violations.push({ code: "invalid-axis", detail: `opinion map ${this.id}` });
    }

    const seenOutlets = new Set<string>();
    for (const stance of this.stances) {
      if (!stance.isValid()) {
        violations.push({ code: "invalid-stance", detail: `stance ${stance.id}` });
      }
      if (seenOutlets.has(stance.outletId)) {
        violations.push({ code: "duplicate-outlet", detail: `outlet ${stance.outletId}` });
      }
      seenOutlets.add(stance.outletId);
    }
    return violations;
  }
}
