// HTTP ルート入力（admin の AI 生成フォーム）の境界検証。平坦なフォーム値を zod で検証し、
// application の {@link IssueGenerationCommand} 形へ変換する。
// 生成件数はモデルへの指示であると同時にコスト・所要時間に効くので、ここで上限を切る。
import { z } from "zod";
import type { IssueGenerationCommand } from "../../../application/usecases/issue/issueGenerationCommand.ts";

/** 1 回の生成で作れる最上位ノードの上限（原因・未来それぞれ）。 */
const MAX_NODES = 6;

/**
 * AI 生成の HTTP 入力スキーマ。`parse` すると {@link IssueGenerationCommand} に適合した値を返す。
 */
export const IssueGenerationInputSchema = z
  .object({
    id: z.string().min(1),
    categoryId: z.string().min(1),
    topic: z.string().trim().min(1, "主題を入力してください"),
    context: z.string().default(""),
    causeCount: z.coerce.number().int().min(1).max(MAX_NODES),
    futureCount: z.coerce.number().int().min(1).max(MAX_NODES),
  })
  .transform(
    (v): IssueGenerationCommand => ({
      id: v.id,
      categoryId: v.categoryId,
      topic: v.topic,
      context: v.context.trim() === "" ? null : v.context.trim(),
      causeCount: v.causeCount,
      futureCount: v.futureCount,
    }),
  );

/**
 * 生成件数の選択肢（1〜{@link MAX_NODES}）。フォームの `<select>` を描くために使う。
 */
export const NODE_COUNT_OPTIONS: readonly number[] = Array.from(
  { length: MAX_NODES },
  (_, index) => index + 1,
);
