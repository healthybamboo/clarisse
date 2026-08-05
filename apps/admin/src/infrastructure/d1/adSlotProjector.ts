import { type AdSlotInsertMapper, buildUpsert, type SqlStatement, schema } from "@clarisse/db";
import type { AdSlot } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";

const { pAdSlot } = schema;

/**
 * 広告枠設定 → D1 反映の {@link SqlStatement} 列を組み立てる（純粋・冪等）。
 *
 * 枠は位置ごとに 1 行で増減しないので、総入れ替えではなく upsert 1 文で足りる。
 * 直販以外の素材を落とすのはマッパーの責務（{@link AdSlotInsertMapper}）。
 */
@injectable()
export class AdSlotProjector {
  constructor(@inject(TOKENS.AD_SLOT_INSERT_MAPPER) private readonly mapper: AdSlotInsertMapper) {}

  /**
   * publish 用の SQL 文列を作る。
   * @param slot - 配信する {@link AdSlot}。
   * @returns 反映する {@link SqlStatement} の列。
   */
  publishStatements(slot: AdSlot): SqlStatement[] {
    return [buildUpsert(pAdSlot, { ...this.mapper.map(slot) })];
  }
}
