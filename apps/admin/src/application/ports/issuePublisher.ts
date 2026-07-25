import type { Category, EventGraph, Issue } from "@clarisse/domain";

// Issue 集約の配信（publish）ポート。編集元 → 配信キャッシュ(D1) への写像を抽象化する。実装は
// infrastructure/d1（WranglerD1Publisher へ委譲）。DI トークンは TOKENS.ISSUE_PUBLISHER。

/**
 * Issue 集約の配信（publish）契約。
 *
 * 公開＝写像（D1 へ upsert）／非公開＝除去 を表す。閉包（参照先の事前公開）の検証はユースケースの
 * 責務で、本ポートは反映のみを担う。写像は冪等（同じ公開状態を二度写しても同結果）であること。
 */
export interface IssuePublisher {
  /**
   * 公開済み Issue（と参照する公開済み Category）を D1 へ反映する。
   *
   * トップカードの代表確率（原因/未来の lead confidence）は焦点近傍グラフから導くので、
   * 呼び出し側が取得済みの {@link EventGraph} を渡す（焦点が無ければ空グラフ）。
   * @param issue - 公開する {@link Issue}。
   * @param category - Issue が参照する公開済みの {@link Category}。
   * @param graph - 焦点近傍の {@link EventGraph}（代表確率の導出に使う）。
   */
  publish(issue: Issue, category: Category, graph: EventGraph): Promise<void>;

  /**
   * Issue を D1 から除去する（内包する因果マップ・派生ビューごと）。
   * @param issueId - 取り下げる Issue の ID。
   */
  unpublish(issueId: string): Promise<void>;
}
