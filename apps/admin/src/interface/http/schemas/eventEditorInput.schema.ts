// HTTP ルート入力（admin の事象中心エディタ）の境界検証。ノード/エッジ/リンク/AI 拡張の入力は
// イシューエディタと同じフォーム形なので `issueEditorInput.schema.ts` のスキーマをそのまま使う。
// ここには事象中心エディタ固有の入力（issue として抜き出す）だけを置く。
import { z } from "zod";

/**
 * 「issue として抜き出す」フォームの HTTP 入力スキーマ。
 *
 * 焦点にする事象は URL（`/events/:id/extract-issue`）が正なのでフォームからは受け取らない。
 * `parse` すると採番済みの Issue ID とカテゴリ ID を返す。
 */
export const ExtractIssueInputSchema = z.object({
  issueId: z.string().min(1),
  categoryId: z.string().min(1),
});
