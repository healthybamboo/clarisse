import type { Issue } from "@clarisse/domain";

// 書き込み側ポート（ISP）。読み取り（FindIssueRepository）と分離し、ユースケースは必要な側だけに依存する。
// 実装は infrastructure（MariaDbIssueRepository）。DI トークンは TOKENS.MUTATE_ISSUE_REPOSITORY。

/**
 * Issue 集約の書き込みリポジトリ契約。
 */
export interface MutateIssueRepository {
  /**
   * Issue を新規保存または更新する（内包する因果マップごと upsert）。
   * @param issue - 保存する {@link Issue}。
   */
  save(issue: Issue): Promise<void>;

  /**
   * ID で Issue を削除する（内包する因果マップごと）。
   * @param id - 削除する Issue の ID（UUID 文字列）。
   */
  delete(id: string): Promise<void>;
}
