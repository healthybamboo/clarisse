/**
 * 事象を issue として抜き出すときの検証済みコマンド。
 *
 * 事象を中心にした編集は器（Issue）を持たない。「これは記事にする」と決まった時点で、この
 * コマンドで下書きの Issue を起こす。見出し・リード・slug は事象から導くので入力に含めない。
 * @property issueId - 採番済みの Issue ID（UUID 文字列。interface 層が採る）。
 * @property eventId - 焦点に据える事象の ID。
 * @property categoryId - 分類するカテゴリの ID。
 */
export interface ExtractIssueCommand {
  issueId: string;
  eventId: string;
  categoryId: string;
}
