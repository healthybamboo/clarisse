import type { PublishStatus } from "@clarisse/domain";

/**
 * 一覧の絞り込み条件（検証済み）。未指定の項目は `null` で「すべて」を表す。
 * @property keyword - 見出し（EN/JA）と slug に対する部分一致。未指定なら `null`。
 * @property categoryId - カテゴリ ID の一致。未指定なら `null`。
 * @property status - 公開状態の一致（{@link PublishStatus}）。未指定なら `null`。
 */
export interface IssueFilterCommand {
  keyword: string | null;
  categoryId: string | null;
  status: PublishStatus | null;
}
