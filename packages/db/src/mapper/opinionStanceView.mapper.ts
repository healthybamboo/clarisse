import type { Mapper, Outlet, Stance } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { VOpinionStanceInsert } from "../schema/d1";

/**
 * `v_opinion_stance` 挿入行を作るための入力（立場＋媒体＋親意見マップ ID をまとめた中間型）。
 * @property stance - 対象の {@link Stance}。
 * @property outlet - 立場を取る {@link Outlet}（名称/種別を焼き込むため）。
 * @property opinionMapId - 属する `p_opinion_map` の ID。
 */
export interface OpinionStanceSource {
  stance: Stance;
  outlet: Outlet;
  opinionMapId: string;
}

/**
 * ドメイン {@link Stance} ＋ {@link Outlet} → 派生ビュー行（T = `v_opinion_stance` 挿入行）。
 *
 * 読み取り時の join を減らすため、媒体の名称/種別を非正規化して焼き込む。3 ソース（立場・媒体・
 * 親 ID）を {@link OpinionStanceSource} にまとめて 1 ソースとして受ける。
 */
export class OpinionStanceViewMapper implements Mapper<OpinionStanceSource, VOpinionStanceInsert> {
  /**
   * 立場＋媒体を `v_opinion_stance` 挿入行へ写す。
   * @param source - 立場・媒体・親意見マップ ID をまとめた {@link OpinionStanceSource}。
   * @returns `v_opinion_stance` の挿入行。
   */
  map(source: OpinionStanceSource): VOpinionStanceInsert {
    const { stance, outlet, opinionMapId } = source;
    return {
      id: stance.id,
      opinionMapId,
      mediaOutletId: outlet.id,
      outletName: packI18n(outlet.name),
      outletType: outlet.type,
      outletRegionCode: outlet.regionCode,
      positionValue: stance.positionValue.value,
      bucket: stance.bucket,
      oneLine: packI18n(stance.oneLine),
      sourceUrl: stance.sourceUrl,
      articleId: stance.articleId,
    };
  }
}
