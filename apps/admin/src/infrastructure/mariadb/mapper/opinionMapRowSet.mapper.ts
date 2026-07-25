import type { Mapper, OpinionMap, Stance } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import { injectable } from "tsyringe";
import type { NewStance, OpinionMapRowSetInsert } from "./opinionMapRowSet.ts";

/**
 * ドメイン {@link OpinionMap} → 編集元(MariaDB) の挿入行一式（T = {@link OpinionMapRowSetInsert}）。
 *
 * 軸の両極は `opinion_maps` 行に平坦化して持つ（軸テーブルは無い）。i18n は {@link packI18n} で JSON
 * 文字列に畳む。立場の `bucket` はドメインが導出済みの値をそのまま書く。DI で解決する（`@injectable`）。
 */
@injectable()
export class OpinionMapRowSetMapper implements Mapper<OpinionMap, OpinionMapRowSetInsert> {
  /**
   * ドメイン {@link OpinionMap} を挿入行一式へ写す。
   * @param opinionMap - 変換元の {@link OpinionMap}。
   * @returns 永続化用の {@link OpinionMapRowSetInsert}。
   */
  map(opinionMap: OpinionMap): OpinionMapRowSetInsert {
    return {
      opinionMap: {
        id: opinionMap.id,
        eventId: opinionMap.eventId,
        regionId: opinionMap.regionId,
        question: packI18n(opinionMap.question),
        leftPole: packI18n(opinionMap.axis.leftPole),
        rightPole: packI18n(opinionMap.axis.rightPole),
        publishStatus: opinionMap.status,
      },
      stances: opinionMap.stances.map((s) => this.toStanceRow(s, opinionMap.id)),
    };
  }

  /**
   * {@link Stance} を挿入行へ写す（親マップ ID を FK 列に埋める）。
   * @param s - 立場。
   * @param opinionMapId - 属する `opinion_maps` の ID。
   * @returns `stances` の挿入行。
   */
  private toStanceRow(s: Stance, opinionMapId: string): NewStance {
    return {
      id: s.id,
      opinionMapId,
      mediaOutletId: s.outletId,
      positionValue: s.positionValue.value,
      bucket: s.bucket,
      oneLine: packI18n(s.oneLine),
      articleId: s.articleId,
      sourceUrl: s.sourceUrl,
    };
  }
}
