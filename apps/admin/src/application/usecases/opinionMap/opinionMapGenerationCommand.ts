// 意見マップ AI 生成のユースケース入力（コマンド）。境界検証は interface 層（zod）が担い、
// ユースケースはこの「検証済み・型付き」コマンドだけを受け取る（生入力 unknown を受けない）。

/**
 * 意見マップ生成でユースケースが受け取る検証済みコマンド。
 *
 * 論点は issue そのものなので問いは受け取らない（対象は `topicId` の issue）。
 * @property id - 生成する意見マップの ID（interface 層で採番）。
 * @property topicId - 対象トピック（Issue）の ID。
 * @property context - 補足情報。無ければ `null`。
 */
export interface OpinionMapGenerationCommand {
  id: string;
  topicId: string;
  context: string | null;
}
