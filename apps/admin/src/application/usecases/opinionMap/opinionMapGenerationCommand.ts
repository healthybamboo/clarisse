// 意見マップ AI 生成のユースケース入力（コマンド）。境界検証は interface 層（zod）が担い、
// ユースケースはこの「検証済み・型付き」コマンドだけを受け取る（生入力 unknown を受けない）。

/**
 * 意見マップ生成でユースケースが受け取る検証済みコマンド。
 * @property id - 生成する意見マップの ID（interface 層で採番）。
 * @property topicId - 対象トピック（Issue）の ID。
 * @property regionId - スコープする配信地域（Region）の ID。
 * @property question - 論点の問い（是正 ⇔ 容認 で割れる自由文）。
 * @property context - 補足情報。無ければ `null`。
 */
export interface OpinionMapGenerationCommand {
  id: string;
  topicId: string;
  regionId: string;
  question: string;
  context: string | null;
}
