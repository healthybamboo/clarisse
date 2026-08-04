import { type Issue, PublishStatus } from "@clarisse/domain";

/**
 * 下書き（未公開で作業中）の件数を数える。
 *
 * サイドバーの件数バッジが表す量。**全件ではなく下書きだけ**を数えるのは、バッジの見た目
 * （通知の丸に近い）が「手を入れる必要があるものが n 件ある」と読まれるため——総件数を入れると
 * 増える一方の数字が常時点いて意味を持たない。
 *
 * 絞り込み結果ではなく**全 Issue** を渡すこと（検索語で数が動くとバッジとして読めない）。
 * @param issues - 数える対象の {@link Issue}（絞り込み前の全件）。
 * @returns 公開状態が {@link PublishStatus.Draft} の件数。1 件も無ければ `0`。
 */
export function countDraftIssues(issues: readonly Issue[]): number {
  return issues.filter((issue) => issue.status === PublishStatus.Draft).length;
}
