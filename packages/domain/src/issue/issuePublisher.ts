import type { AuthoredIssue } from "./models/authoredIssue";

/**
 * {@link AuthoredIssue} を配信先へ公開する契約。
 *
 * 「公開」は編集ドメインのアクションなのでドメインが定義し、配信先の機構（D1 等）は
 * 消費側サービスの infrastructure 実装に閉じる。純粋なインタフェースなので domain の
 * 無 I/O 制約を破らない。
 */
export interface IssuePublisher {
  /**
   * {@link AuthoredIssue} 群を配信先へ publish する。
   * @param issues - 公開対象のイシュー。
   * @returns 公開した件数。
   */
  publishAll(issues: AuthoredIssue[]): Promise<number>;
}
