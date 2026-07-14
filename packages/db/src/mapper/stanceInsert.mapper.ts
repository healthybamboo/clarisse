import type { DualMapper, Stance } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { PStanceInsert } from "../schema/d1";

/**
 * ドメイン {@link Stance} ＋ 親意見マップ ID → D1 挿入行（T = `p_stance` 挿入行）。
 *
 * 立場は所有元の `opinion_map_id` を持たないため、挿入時に第 2 ソースで与える（{@link DualMapper}）。
 * `media_outlet_id` はドメインの `outletId` に対応する。
 */
export class StanceInsertMapper implements DualMapper<Stance, string, PStanceInsert> {
  /**
   * ドメイン {@link Stance} を `p_stance` 挿入行へ写す。
   * @param stance - 変換元の {@link Stance}。
   * @param opinionMapId - 属する `p_opinion_map` の ID。
   * @returns `p_stance` の挿入行。
   */
  map(stance: Stance, opinionMapId: string): PStanceInsert {
    return {
      id: stance.id,
      opinionMapId,
      mediaOutletId: stance.outletId,
      positionValue: stance.positionValue.value,
      bucket: stance.bucket,
      oneLine: packI18n(stance.oneLine),
      articleId: stance.articleId,
      sourceUrl: stance.sourceUrl,
    };
  }
}

/** 共有インスタンス。 */
export const stanceInsertMapper = new StanceInsertMapper();
