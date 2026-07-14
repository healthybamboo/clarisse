import type { D1Target, WranglerD1Publisher } from "@clarisse/db/node";
import type { Category, Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import type { IssuePublisher } from "../../application/ports/issuePublisher.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { IssueProjector } from "./issueProjector.ts";

/**
 * Issue 集約の D1 配信実装（{@link IssuePublisher}）。
 *
 * {@link IssueProjector} で SQL 文列に写し、`@clarisse/db/node` の WranglerD1Publisher へ委譲して
 * wrangler で反映する。閉包検証はユースケースの責務で、本クラスは反映のみ。
 */
@injectable()
export class D1IssuePublisher implements IssuePublisher {
  constructor(
    @inject(TOKENS.ISSUE_PROJECTOR) private readonly projector: IssueProjector,
    @inject(TOKENS.WRANGLER_D1_PUBLISHER) private readonly wrangler: WranglerD1Publisher,
    @inject(TOKENS.D1_TARGET) private readonly target: D1Target,
  ) {}

  /**
   * Issue（と参照 Category）を D1 へ反映する。
   * @param issue - 公開する {@link Issue}。
   * @param category - 参照する公開済み {@link Category}。
   */
  async publish(issue: Issue, category: Category): Promise<void> {
    await this.wrangler.apply(this.projector.publishStatements(issue, category), this.target);
  }

  /**
   * Issue を D1 から除去する。
   * @param issueId - 取り下げる Issue の ID。
   */
  async unpublish(issueId: string): Promise<void> {
    await this.wrangler.apply(this.projector.unpublishStatements(issueId), this.target);
  }
}
