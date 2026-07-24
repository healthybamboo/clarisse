// HTTP ルート入力（admin の意見マップ AI 生成フォーム）の境界検証。平坦なフォーム値を zod で検証し、
// application の {@link OpinionMapGenerationCommand} 形へ変換する。
import { z } from "zod";
import type { OpinionMapGenerationCommand } from "../../../application/usecases/opinionMap/opinionMapGenerationCommand.ts";

/**
 * 意見マップ AI 生成の HTTP 入力スキーマ。
 *
 * `parse` すると {@link OpinionMapGenerationCommand} に適合した値を返す。
 */
export const OpinionMapGenerationInputSchema = z
  .object({
    id: z.string().min(1),
    topicId: z.string().min(1, "トピックを選んでください"),
    regionId: z.string().min(1, "配信地域を選んでください"),
    question: z.string().trim().min(1, "論点（問い）を入力してください"),
    context: z.string().default(""),
  })
  .transform(
    (v): OpinionMapGenerationCommand => ({
      id: v.id,
      topicId: v.topicId,
      regionId: v.regionId,
      question: v.question,
      context: v.context.trim() === "" ? null : v.context.trim(),
    }),
  );
