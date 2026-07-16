import { type Mapper, type OpinionMap, StanceBucket } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { VContestedPointInsert } from "../schema/d1";

/**
 * ドメイン {@link OpinionMap} → 派生ビュー行（T = `v_contested_point` 挿入行）。
 *
 * 各立場のバケット（是正/中立/容認）を集計し、割合(0.0–1.0)と分析件数を焼き込む。トップの
 * 「割れている論点」ティッカー用。立場が無ければ割合は 0、件数は 0。
 */
export class ContestedPointMapper implements Mapper<OpinionMap, VContestedPointInsert> {
  /**
   * ドメイン {@link OpinionMap} を `v_contested_point` 挿入行へ写す。
   * @param opinionMap - 変換元の {@link OpinionMap}（内包する立場を集計する）。
   * @returns `v_contested_point` の挿入行。
   */
  map(opinionMap: OpinionMap): VContestedPointInsert {
    const stances = opinionMap.stances;
    const total = stances.length;
    return {
      opinionMapId: opinionMap.id,
      topicId: opinionMap.topicId,
      question: packI18n(opinionMap.question),
      leftRatio: this.ratio(stances, StanceBucket.Left, total),
      neutralRatio: this.ratio(stances, StanceBucket.Neutral, total),
      rightRatio: this.ratio(stances, StanceBucket.Right, total),
      analyzedCount: total,
    };
  }

  /**
   * 指定バケットの立場が占める割合を返す。
   * @param stances - 集計対象の立場。
   * @param bucket - 数える {@link StanceBucket}。
   * @param total - 立場の総数（0 なら割合は 0）。
   * @returns 0.0–1.0 の割合。
   */
  private ratio(stances: OpinionMap["stances"], bucket: StanceBucket, total: number): number {
    if (total === 0) return 0;
    return stances.filter((s) => s.bucket === bucket).length / total;
  }
}
