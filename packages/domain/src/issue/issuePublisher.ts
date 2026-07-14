import type { Issue } from "./models";

// 集約 Issue が要求する配信境界（ドメイン契約）。編集元 → 配信キャッシュ(D1) への写像を
// 抽象化する。実装（wrangler 委譲など）は infrastructure に閉じる。

/**
 * Issue 集約の配信（publish）契約。
 *
 * 公開＝写像（配信キャッシュへ upsert）／非公開＝除去 を表す。閉包（参照先の事前公開）の
 * 検証はユースケース側の責務で、本契約は反映操作のみを担う。写像は冪等であること。
 */
export interface IssuePublisher {
  /**
   * トピック束（{@link Issue} と内包する因果マップ）を配信キャッシュへ反映する。
   * @param issue - 公開する {@link Issue}。
   */
  publish(issue: Issue): Promise<void>;

  /**
   * トピック束を配信キャッシュから除去する。
   * @param issueId - 取り下げる Issue の ID（UUID 文字列）。
   */
  unpublish(issueId: string): Promise<void>;
}
