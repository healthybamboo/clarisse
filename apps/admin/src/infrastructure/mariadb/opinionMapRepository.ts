import type { OpinionMap } from "@clarisse/domain";
import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { OpinionMapRepository } from "../../application/ports/opinionMapRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { OpinionMapMapper } from "./mapper/opinionMap.mapper.ts";
import type { OpinionMapRowSetMapper } from "./mapper/opinionMapRowSet.mapper.ts";
import type { OpinionMapRow } from "./mapper/opinionMapRowSet.ts";
import { opinionMaps, stances } from "./schema/index.ts";

/**
 * OpinionMap 集約の MariaDB 実装（{@link OpinionMapRepository}）。
 *
 * 集約は `opinion_maps` ＋ `stances` に跨るため、読み取りは行を集めて {@link OpinionMapMapper} で
 * 組み立て、書き込みは {@link OpinionMapRowSetMapper} で挿入行一式に写してトランザクションで upsert
 * する。立場は全置換（自己参照 FK は無いので単純に DELETE→INSERT）。行↔ドメインの変換はマッパーに
 * 閉じ、本クラスは問い合わせと集約の組み立て（オーケストレーション）のみを担う。
 */
@injectable()
export class MariaDbOpinionMapRepository implements OpinionMapRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.OPINION_MAP_MAPPER) private readonly toDomain: OpinionMapMapper,
    @inject(TOKENS.OPINION_MAP_ROW_SET_MAPPER) private readonly toRows: OpinionMapRowSetMapper,
  ) {}

  /**
   * トピックに紐づく意見マップをすべて取得する（各々の立場を復元する）。
   * @param topicId - 属する Topic の ID。
   * @returns 意見マップの配列。1 件も無ければ空配列。
   */
  async findByTopic(topicId: string): Promise<OpinionMap[]> {
    const rows = await this.db.select().from(opinionMaps).where(eq(opinionMaps.topicId, topicId));
    return Promise.all(rows.map((row) => this.assemble(row)));
  }

  /**
   * ID で 1 件の意見マップを取得する。
   * @param id - 意見マップの ID。
   * @returns 該当する {@link OpinionMap}。存在しなければ `null`。
   */
  async findById(id: string): Promise<OpinionMap | null> {
    const [row] = await this.db.select().from(opinionMaps).where(eq(opinionMaps.id, id));
    return row ? this.assemble(row) : null;
  }

  /**
   * 意見マップ行から立場行を読み、集約を組み立てる。
   * @param opinionMap - 意見マップ行。
   * @returns 組み立てた {@link OpinionMap}。
   */
  private async assemble(opinionMap: OpinionMapRow): Promise<OpinionMap> {
    const stanceRows = await this.db
      .select()
      .from(stances)
      .where(eq(stances.opinionMapId, opinionMap.id));
    return this.toDomain.map({ opinionMap, stances: stanceRows });
  }

  /**
   * 意見マップを upsert する（立場は全置換）。1 トランザクションで反映する。
   * @param opinionMap - 保存する {@link OpinionMap}。
   */
  async save(opinionMap: OpinionMap): Promise<void> {
    const rows = this.toRows.map(opinionMap);
    await this.db.transaction(async (tx) => {
      await tx
        .insert(opinionMaps)
        .values(rows.opinionMap)
        .onDuplicateKeyUpdate({
          set: {
            topicId: rows.opinionMap.topicId,
            regionId: rows.opinionMap.regionId,
            question: rows.opinionMap.question,
            leftPole: rows.opinionMap.leftPole,
            rightPole: rows.opinionMap.rightPole,
            publishStatus: rows.opinionMap.publishStatus,
          },
        });
      await tx.delete(stances).where(eq(stances.opinionMapId, rows.opinionMap.id));
      if (rows.stances.length > 0) {
        await tx.insert(stances).values(rows.stances);
      }
    });
  }

  /**
   * 意見マップを削除する（立場ごと）。1 トランザクションで反映する。
   * @param id - 削除する意見マップの ID。
   */
  async delete(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(stances).where(eq(stances.opinionMapId, id));
      await tx.delete(opinionMaps).where(eq(opinionMaps.id, id));
    });
  }
}
