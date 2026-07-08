import type { AuthoredIssue, NewAuthoredIssue } from "./models/authoredIssue";

/**
 * {@link AuthoredIssue} 集約の永続化契約。
 *
 * 集約が要求する境界なのでドメインが定義し、実装（Drizzle 等）は消費側サービスの
 * infrastructure に置く。純粋なインタフェースなので domain の無 I/O 制約を破らない。
 */
export interface IssueRepository {
  /**
   * すべての {@link AuthoredIssue} を新しい順（`publishedAt` 降順）に返す。
   * @returns 新しい順のイシュー一覧。空なら空配列。
   */
  list(): Promise<AuthoredIssue[]>;
  /**
   * {@link NewAuthoredIssue} を保存し、採番した ID を返す。
   * @param input - 検証済みの新規入力。
   * @returns 採番された ID（UUID）。
   */
  create(input: NewAuthoredIssue): Promise<string>;
}
