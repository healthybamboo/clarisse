/**
 * AI にイシューの下書きを書かせるときの検証済みコマンド。
 * @property id - 採番済みの Issue ID（UUID 文字列）。
 * @property categoryId - 分類するカテゴリ ID。
 * @property topic - 生成したいイシューの主題。
 * @property context - 補足情報。未入力なら `null`。
 * @property causeCount - 最上位の原因ノード数の目安。
 * @property futureCount - 最上位の未来ノード数の目安。
 */
export interface IssueGenerationCommand {
  id: string;
  categoryId: string;
  topic: string;
  context: string | null;
  causeCount: number;
  futureCount: number;
}
