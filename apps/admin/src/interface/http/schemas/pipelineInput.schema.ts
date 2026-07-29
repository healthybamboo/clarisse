// 自動運用設定フォームの境界検証（zod）。ここを通ったあとはユースケースが型を信頼する。
import { z } from "zod";
import { PASSING_SCORE_OPTIONS } from "../../../application/pipeline/pipelineSettings.ts";

/**
 * 自動運用設定フォームの入力スキーマ。
 *
 * 合格点は**選択肢の中だけ**を受ける（自由入力にすると 0 や 1 を入れて実質「全部公開」にできてしまう）。
 * チェックボックスは押されたときだけ値が来るので、無ければオフとして扱う。
 */
export const PipelineInputSchema = z.object({
  autoPublish: z
    .literal("on")
    .optional()
    .transform((value) => value === "on"),
  passingScore: z.coerce
    .number()
    .int()
    .refine((value): value is number => PASSING_SCORE_OPTIONS.includes(value), {
      message: "合格点が選択肢にありません",
    }),
});

/** {@link PipelineInputSchema} を通った入力の型。 */
export type PipelineInput = z.infer<typeof PipelineInputSchema>;
