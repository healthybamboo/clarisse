// publish の「SQL 文列をどう D1 へ流すか」を切り替えるための infra 内部の契約。
// ローカルは wrangler（--local）、remote は D1 の REST API、と実行手段が分かれるので、
// D1IssuePublisher からはこの 1 つの口に委譲し、どちらを使うかは composition root が決める。
import type { SqlStatement } from "@clarisse/db";

/**
 * SQL 文の列を反映先 D1 へ流す口（実行手段の抽象）。
 */
export interface D1StatementSink {
  /**
   * SQL 文の列を D1 に反映する（依存順に並んでいる前提）。
   * @param statements - 反映する {@link SqlStatement} の列。空なら何もしない。
   * @throws {Error} 反映に失敗した場合。
   */
  apply(statements: readonly SqlStatement[]): Promise<void>;
}
