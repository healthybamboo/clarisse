import type { SqlStatement } from "@clarisse/db";
import type { D1HttpPublisher } from "@clarisse/db/node";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";
import type { D1StatementSink } from "./d1StatementSink.ts";

/**
 * remote 向けの {@link D1StatementSink}: Cloudflare D1 の REST API で反映する。
 *
 * wrangler バイナリに依存しない（Pod では PATH に無い）。`@clarisse/db/node` の
 * {@link D1HttpPublisher} へ委譲するだけの薄いアダプタ。
 */
@injectable()
export class HttpD1StatementSink implements D1StatementSink {
  constructor(@inject(TOKENS.D1_HTTP_PUBLISHER) private readonly http: D1HttpPublisher) {}

  /**
   * SQL 文の列を D1 REST API 経由で反映する。
   * @param statements - 反映する {@link SqlStatement} の列。
   */
  async apply(statements: readonly SqlStatement[]): Promise<void> {
    await this.http.apply(statements);
  }
}
