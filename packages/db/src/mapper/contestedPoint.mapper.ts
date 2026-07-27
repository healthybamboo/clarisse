import { type DualMapper, type OpinionMap, StanceBucket } from "@clarisse/domain";
import { type I18nText, packI18n } from "@clarisse/i18n";
import type { VContestedPointInsert } from "../schema/d1";

/**
 * ドメイン {@link OpinionMap} ＋ 紐づく issue の見出し → 派生ビュー行（T = `v_contested_point` 挿入行）。
 *
 * 各立場のバケット（是正/中立/容認）を集計し、割合(0.0–1.0)と分析件数を焼き込む。ラベルは論点＝issue
 * なので issue の見出しを焼き込む。トップの「割れている issue」ティッカー用。立場が無ければ割合/件数は 0。
 */
export class ContestedPointMapper
  implements DualMapper<OpinionMap, I18nText, VContestedPointInsert>
{
  /**
   * ドメイン {@link OpinionMap} と issue 見出しを `v_contested_point` 挿入行へ写す。
   * @param opinionMap - 変換元の {@link OpinionMap}（内包する立場を集計する）。
   * @param title - 紐づく issue の見出し（{@link I18nText}。ティッカーのラベルに使う）。
   * @returns `v_contested_point` の挿入行。
   */
  map(opinionMap: OpinionMap, title: I18nText): VContestedPointInsert {
    const stances = opinionMap.stances;
    const total = stances.length;
    return {
      opinionMapId: opinionMap.id,
      eventId: opinionMap.eventId,
      title: packI18n(title),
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
