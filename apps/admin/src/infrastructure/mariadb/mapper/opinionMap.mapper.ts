import {
  type Mapper,
  OpinionAxis,
  OpinionMap,
  PositionValue,
  Stance,
  type StanceBucket,
} from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import { injectable } from "tsyringe";
import type { OpinionMapRowSet, StanceRow } from "./opinionMapRowSet.ts";

const EMPTY = { en: "", ja: "" };

/**
 * 編集元(MariaDB) の行セット → ドメイン {@link OpinionMap}（T = OpinionMap）。
 *
 * 集約は複数テーブルに跨るため入力を {@link OpinionMapRowSet} にまとめて写す。i18n は text(JSON) を
 * {@link parseI18n} で展開し、`position_value` は VO に包む。`bucket` は行の値を信頼する（書き込み時に
 * 導出済み）。DI で解決する（`@injectable`）。
 */
@injectable()
export class OpinionMapMapper implements Mapper<OpinionMapRowSet, OpinionMap> {
  /**
   * 行セットをドメイン {@link OpinionMap} へ写す。
   * @param rows - 1 集約分の行セット。
   * @returns 復元した {@link OpinionMap}。
   */
  map(rows: OpinionMapRowSet): OpinionMap {
    return new OpinionMap({
      id: rows.opinionMap.id,
      topicId: rows.opinionMap.topicId,
      regionId: rows.opinionMap.regionId,
      question: parseI18n(rows.opinionMap.question) ?? EMPTY,
      axis: new OpinionAxis({
        leftPole: parseI18n(rows.opinionMap.leftPole) ?? EMPTY,
        rightPole: parseI18n(rows.opinionMap.rightPole) ?? EMPTY,
      }),
      stances: rows.stances.map((s) => this.toStance(s)),
      status: rows.opinionMap.publishStatus,
    });
  }

  /**
   * `stances` 行を {@link Stance} へ写す。
   * @param s - 立場行。
   * @returns 復元した {@link Stance}。
   */
  private toStance(s: StanceRow): Stance {
    return new Stance({
      id: s.id,
      outletId: s.mediaOutletId,
      articleId: s.articleId,
      positionValue: new PositionValue(s.positionValue),
      bucket: s.bucket as StanceBucket,
      oneLine: parseI18n(s.oneLine) ?? EMPTY,
      sourceUrl: s.sourceUrl,
    });
  }
}
