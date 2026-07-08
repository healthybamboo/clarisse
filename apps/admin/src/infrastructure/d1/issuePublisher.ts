// D1 への publish は @clarisse/db/node に集約済み。ここはポート実装として薄く委譲するだけ。
import { WranglerD1Publisher } from "@clarisse/db/node";
import type { AuthoredIssue, IssuePublisher } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { Tokens } from "../../di/tokens.ts";
import type { D1Config } from "../config/types.ts";

/**
 * D1 への {@link IssuePublisher} 実装。実処理は `@clarisse/db/node` の {@link WranglerD1Publisher} に委譲。
 */
@injectable()
export class D1IssuePublisher implements IssuePublisher {
  private readonly publisher: WranglerD1Publisher;

  constructor(@inject(Tokens.d1Config) cfg: D1Config) {
    this.publisher = new WranglerD1Publisher({
      target: cfg.target,
      wranglerEnv: cfg.wranglerEnv,
      database: cfg.database,
      cwd: cfg.target === "remote" ? cfg.adminDir : cfg.webDir,
    });
  }

  /**
   * authored issue 群を D1 へ publish する。
   * @param issues - 公開対象の {@link AuthoredIssue}。
   * @returns 公開した件数。
   */
  publishAll(issues: AuthoredIssue[]): Promise<number> {
    return this.publisher.publish(issues);
  }
}
