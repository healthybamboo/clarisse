import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type {
  GeneratedOpinionMap,
  GeneratedStance,
} from "../../../application/ports/opinionMapDraftGenerator.ts";
import type { AiOpinionMapPayload } from "../opinionMapDraft.schema.ts";

/** 検証済みペイロードの stance 1 件（`AiOpinionMapPayload` の要素型）。 */
type AiStance = AiOpinionMapPayload["stances"][number];

/**
 * Claude の検証済み出力 → ポートの意見マップ下書き（T = GeneratedOpinionMap）。
 *
 * 平坦な i18n フィールドを {@link I18nText} へ畳み、各 stance の `positionValue` を意見軸の許容範囲
 * [-1, 1] へ丸める（structured outputs は数値の範囲制約を持てないため、範囲はここで担保する）。
 */
@injectable()
export class GeneratedOpinionMapDraftMapper
  implements Mapper<AiOpinionMapPayload, GeneratedOpinionMap>
{
  /**
   * 検証済みペイロードを意見マップの下書きへ写す。
   * @param payload - zod で検証済みの生成結果。
   * @returns ID を持たない下書き（{@link GeneratedOpinionMap}）。
   */
  map(payload: AiOpinionMapPayload): GeneratedOpinionMap {
    return {
      question: { en: payload.questionEn, ja: payload.questionJa },
      leftPole: { en: payload.leftPoleEn, ja: payload.leftPoleJa },
      rightPole: { en: payload.rightPoleEn, ja: payload.rightPoleJa },
      stances: payload.stances.map((stance) => this.toStance(stance)),
    };
  }

  /**
   * stance 1 件を写す。
   * @param stance - 検証済み stance。
   * @returns 下書きの stance（{@link GeneratedStance}）。
   */
  private toStance(stance: AiStance): GeneratedStance {
    return {
      outletName: stance.outletName,
      positionValue: this.toPositionValue(stance.positionValue),
      oneLine: { en: stance.oneLineEn, ja: stance.oneLineJa },
      sourceUrl: stance.sourceUrl,
    };
  }

  /**
   * 位置づけを意見軸の許容範囲 [-1, 1] へ丸める。
   * @param value - モデルが返した値。
   * @returns -1.0〜+1.0 の数値。
   */
  private toPositionValue(value: number): number {
    return Math.min(1, Math.max(-1, value));
  }
}
