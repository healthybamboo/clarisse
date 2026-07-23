import type { SqlStatement } from "@clarisse/db";
import type { D1Target, WranglerD1Publisher } from "@clarisse/db/node";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";

/**
 * ローカル向けの {@link D1StatementSink}: wrangler（`--local`）で反映する。
 *
 * ローカル開発・e2e で web の `.wrangler/state`（miniflare の SQLite）へ書くための口。
 * remote では使わない（`@clarisse/db/node` の {@link WranglerD1Publisher} へ委譲するだけ）。
 */
@injectable()
export class WranglerD1StatementSink implements D1StatementSink {
  constructor(
    @inject(TOKENS.WRANGLER_D1_PUBLISHER) private readonly wrangler: WranglerD1Publisher,
    @inject(TOKENS.D1_TARGET) private readonly target: D1Target,
  ) {}

  /**
   * SQL 文の列を wrangler 経由で反映する。
   * @param statements - 反映する {@link SqlStatement} の列。
   */
  async apply(statements: readonly SqlStatement[]): Promise<void> {
    await this.wrangler.apply(statements, this.target);
  }
}
