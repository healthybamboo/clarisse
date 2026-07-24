import type { EventGraph } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import type { EventGraphPublisher } from "../../application/ports/eventGraphPublisher.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";
import type { EventGraphProjector } from "./eventGraphProjector.ts";

/**
 * 事象グラフの D1 配信実装（{@link EventGraphPublisher}）。
 *
 * {@link EventGraphProjector} で SQL 文列に写し、{@link D1StatementSink} へ委譲して反映する
 * （ローカルは wrangler、remote は D1 REST API と実行手段は sink 側で切り替わる）。
 */
@injectable()
export class D1EventGraphPublisher implements EventGraphPublisher {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_PROJECTOR) private readonly projector: EventGraphProjector,
    @inject(TOKENS.D1_STATEMENT_SINK) private readonly sink: D1StatementSink,
  ) {}

  /**
   * 焦点まわりのグラフを D1 へ反映する。
   * @param focalEventId - 中心に据える事象の ID。
   * @param graph - 焦点の近傍グラフ。
   * @param depth - 展開する深さ。
   */
  async publish(focalEventId: string, graph: EventGraph, depth: number): Promise<void> {
    await this.sink.apply(this.projector.publishStatements(focalEventId, graph, depth));
  }

  /**
   * 焦点の展開済みの枝を D1 から除去する。
   * @param focalEventId - 取り下げる焦点の事象 ID。
   */
  async unpublish(focalEventId: string): Promise<void> {
    await this.sink.apply(this.projector.unpublishStatements(focalEventId));
  }
}
