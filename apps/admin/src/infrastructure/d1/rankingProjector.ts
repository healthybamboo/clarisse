import { buildUpsert, type SqlStatement, schema } from "@clarisse/db";
import { packI18n } from "@clarisse/i18n";
import { injectable } from "tsyringe";
import type { RankedTopic } from "../../application/usecases/ranking/rankedTopic.ts";

const { vRankingEntry } = schema;

/**
 * ランキング → D1 反映の {@link SqlStatement} 列を組み立てる（純粋・冪等）。
 *
 * **全 DELETE → 再 INSERT** にする。順位は入れ替わり件数も増減するので、差分更新だと前回の順位が
 * 残って「同じ順位が 2 つある」状態を作ってしまう。`v_ranking_entry` を参照している行は無いので、
 * 消してから入れ直しても外部キーに引っかからない。
 *
 * 行 ID は**順位そのもの**から作る（`rank-1`…）。実行のたびに新しい ID を振ると、publish の
 * たびに行が増えるか、消し損ねが残る。
 */
@injectable()
export class RankingProjector {
  /**
   * ランキングを総入れ替えする SQL 文列を作る（依存順）。
   * @param entries - 配信する {@link RankedTopic}（順位昇順）。
   * @returns 反映する {@link SqlStatement} の列（先頭が全消し）。
   */
  replaceStatements(entries: readonly RankedTopic[]): SqlStatement[] {
    const statements: SqlStatement[] = [{ sql: `DELETE FROM v_ranking_entry`, params: [] }];
    for (const entry of entries) {
      statements.push(
        buildUpsert(vRankingEntry, {
          id: `rank-${entry.rank}`,
          topicId: entry.topicId,
          rank: entry.rank,
          title: packI18n(entry.title),
          sourceName: entry.sourceName === null ? null : packI18n(entry.sourceName),
        }),
      );
    }
    return statements;
  }
}
