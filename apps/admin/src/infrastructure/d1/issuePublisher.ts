import type { Category, EventGraph, Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import type { IssuePublisher } from "../../application/ports/issuePublisher.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";
import type { IssueProjector } from "./issueProjector.ts";

/**
 * Issue 集約の D1 配信実装（{@link IssuePublisher}）。
 *
 * {@link IssueProjector} で SQL 文列に写し、{@link D1StatementSink} へ委譲して反映する（ローカルは
 * wrangler、remote は D1 REST API、と実行手段は sink 側で切り替わる）。閉包検証はユースケースの
 * 責務で、本クラスは反映のみ。
 */
@injectable()
export class D1IssuePublisher implements IssuePublisher {
  constructor(
    @inject(TOKENS.ISSUE_PROJECTOR) private readonly projector: IssueProjector,
    @inject(TOKENS.D1_STATEMENT_SINK) private readonly sink: D1StatementSink,
  ) {}

  /**
   * Issue（と参照 Category）を D1 へ反映する。
   * @param issue - 公開する {@link Issue}。
   * @param category - 参照する公開済み {@link Category}。
   * @param graph - 焦点近傍の {@link EventGraph}（代表確率の導出に使う）。
   */
  async publish(issue: Issue, category: Category, graph: EventGraph): Promise<void> {
    await this.sink.apply(this.projector.publishStatements(issue, category, graph));
  }

  /**
   * Issue を D1 から除去する。
   * @param issueId - 取り下げる Issue の ID。
   */
  async unpublish(issueId: string): Promise<void> {
    await this.sink.apply(this.projector.unpublishStatements(issueId));
  }
}
