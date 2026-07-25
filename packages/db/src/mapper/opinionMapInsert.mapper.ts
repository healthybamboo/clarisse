import type { Mapper, OpinionMap } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { POpinionMapInsert } from "../schema/d1";

/**
 * ドメイン {@link OpinionMap} → D1 挿入行（T = `p_opinion_map` 挿入行）。
 *
 * `status` は投影しない（D1 は公開済みのみ）。`question` と軸の両極は {@link packI18n} で JSON 文字列に畳む。
 */
export class OpinionMapInsertMapper implements Mapper<OpinionMap, POpinionMapInsert> {
  /**
   * ドメイン {@link OpinionMap} を `p_opinion_map` 挿入行へ写す。
   * @param opinionMap - 変換元の {@link OpinionMap}。
   * @returns `p_opinion_map` の挿入行。
   */
  map(opinionMap: OpinionMap): POpinionMapInsert {
    return {
      id: opinionMap.id,
      eventId: opinionMap.eventId,
      regionId: opinionMap.regionId,
      question: packI18n(opinionMap.question),
      leftPole: packI18n(opinionMap.axis.leftPole),
      rightPole: packI18n(opinionMap.axis.rightPole),
    };
  }
}
