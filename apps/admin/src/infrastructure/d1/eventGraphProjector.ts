import {
  buildDeleteWhere,
  buildUpsert,
  type CausalLinkInsertMapper,
  type EventInsertMapper,
  type SqlStatement,
  schema,
} from "@clarisse/db";
import type { EventBranch } from "@clarisse/domain";
import { EventDirection, EventGraph, PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";

const { pEvent, pCausalLink, vEventBranch } = schema;

/**
 * 事象グラフ → D1 反映の {@link SqlStatement} 列を組み立てる（純粋・冪等）。
 *
 * コア部分集合（`p_event` / `p_causal_link`）に加えて、**焦点ごとに展開済みの枝**
 * （`v_event_branch`）を作り直す。reader はこのビューを 1 発で読むので再帰クエリが要らない
 * （設計: design/EVENT_GRAPH.md §3）。載せるのは**公開済みの事象**と**両端が公開済みのリンク**だけ。
 */
@injectable()
export class EventGraphProjector {
  constructor(
    @inject(TOKENS.EVENT_INSERT_MAPPER) private readonly eventMapper: EventInsertMapper,
    @inject(TOKENS.CAUSAL_LINK_INSERT_MAPPER) private readonly linkMapper: CausalLinkInsertMapper,
  ) {}

  /**
   * publish 用の SQL 文列を作る（依存順）。
   * @param focalEventId - 中心に据える事象の ID。
   * @param graph - 焦点の近傍グラフ。
   * @param depth - 展開する深さ（焦点の直下が 1）。
   * @returns 反映する {@link SqlStatement} の列。焦点が未公開なら枝の削除だけを返す。
   */
  publishStatements(focalEventId: string, graph: EventGraph, depth: number): SqlStatement[] {
    const published = this.publishedGraph(graph);
    if (published.findEvent(focalEventId) === null) {
      return this.unpublishStatements(focalEventId);
    }
    return [
      // 焦点の枝は毎回作り直す（冪等・消えた枝の掃除）。
      buildDeleteWhere(vEventBranch, vEventBranch.focalEventId, focalEventId),
      // 事象 → リンク（FK の順）→ 展開済みの枝
      ...published.events.map((event) => buildUpsert(pEvent, this.eventMapper.map(event))),
      ...published.links.map((link) => buildUpsert(pCausalLink, this.linkMapper.map(link))),
      ...this.branchRows(focalEventId, published, depth).map((row) =>
        buildUpsert(vEventBranch, row),
      ),
    ];
  }

  /**
   * unpublish 用の SQL 文列を作る（枝だけ消し、事象とリンクは残す）。
   * @param focalEventId - 取り下げる焦点の事象 ID。
   * @returns 削除の {@link SqlStatement} 列。
   */
  unpublishStatements(focalEventId: string): SqlStatement[] {
    return [buildDeleteWhere(vEventBranch, vEventBranch.focalEventId, focalEventId)];
  }

  /**
   * 公開済みの事象と、両端が公開済みのリンクだけに絞り込む。
   * @param graph - 元のグラフ。
   * @returns 配信に載せてよい部分グラフ。
   */
  private publishedGraph(graph: EventGraph): EventGraph {
    const events = graph.events.filter((event) => event.status === PublishStatus.Published);
    const ids = new Set(events.map((event) => event.id));
    const links = graph.links.filter(
      (link) => ids.has(link.fromEventId) && ids.has(link.toEventId),
    );
    return new EventGraph({ events, links });
  }

  /**
   * 焦点から両方向へ展開し、`v_event_branch` の挿入行に平坦化する。
   * @param focalEventId - 中心に据える事象の ID。
   * @param graph - 公開済みに絞り込んだグラフ。
   * @param depth - 展開する深さ。
   * @returns `v_event_branch` の挿入行（親が先に来る順）。
   */
  private branchRows(
    focalEventId: string,
    graph: EventGraph,
    depth: number,
  ): (typeof vEventBranch.$inferInsert)[] {
    const rows: (typeof vEventBranch.$inferInsert)[] = [];
    const flatten = (
      branches: readonly EventBranch[],
      direction: EventDirection,
      parentEventId: string,
    ): void => {
      branches.forEach((branch, index) => {
        rows.push({
          focalEventId,
          eventId: branch.event.id,
          direction,
          depth: branch.depth,
          parentEventId,
          weight: branch.weight,
          sortOrder: index,
        });
        flatten(branch.children, direction, branch.event.id);
      });
    };
    flatten(
      graph.branches(focalEventId, EventDirection.Cause, depth),
      EventDirection.Cause,
      focalEventId,
    );
    flatten(
      graph.branches(focalEventId, EventDirection.Future, depth),
      EventDirection.Future,
      focalEventId,
    );
    return rows;
  }
}
