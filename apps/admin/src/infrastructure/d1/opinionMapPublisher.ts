import type { OpinionMap, Outlet } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import type { OpinionMapPublisher } from "../../application/ports/opinionMapPublisher.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";
import type { OpinionMapProjector } from "./opinionMapProjector.ts";

/**
 * OpinionMap 集約の D1 配信実装（{@link OpinionMapPublisher}）。
 *
 * {@link OpinionMapProjector} で SQL 文列に写し、{@link D1StatementSink} へ委譲して反映する（ローカルは
 * wrangler、remote は D1 REST API、と実行手段は sink 側で切り替わる）。`D1IssuePublisher` と同じく
 * sink 抽象に依存するので remote/local どちらの構成でも DI 解決できる（`WranglerD1Publisher` を直接
 * 注入すると remote 構成では未登録＝起動時に落ちる）。
 */
@injectable()
export class D1OpinionMapPublisher implements OpinionMapPublisher {
  constructor(
    @inject(TOKENS.OPINION_MAP_PROJECTOR) private readonly projector: OpinionMapProjector,
    @inject(TOKENS.D1_STATEMENT_SINK) private readonly sink: D1StatementSink,
  ) {}

  /**
   * 意見マップ（と参照媒体）を D1 へ反映する。
   * @param opinionMap - 公開する {@link OpinionMap}。
   * @param outlets - 立場が参照する公開済み {@link Outlet}（`outletId` で引ける）。
   */
  async publish(opinionMap: OpinionMap, outlets: ReadonlyMap<string, Outlet>): Promise<void> {
    await this.sink.apply(this.projector.publishStatements(opinionMap, outlets));
  }

  /**
   * 意見マップを D1 から除去する。
   * @param opinionMapId - 取り下げる意見マップの ID。
   */
  async unpublish(opinionMapId: string): Promise<void> {
    await this.sink.apply(this.projector.unpublishStatements(opinionMapId));
  }
}
