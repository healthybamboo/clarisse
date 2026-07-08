// HTTP フォームは「外から来て型が保証できない」境界。zod で形と必須を検証する。
// slug の許可形などドメイン固有ルールは domain 側（assertValidNewIssue）に任せる。
import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

/**
 * 新規 issue フォーム（フィールド名は HTML の name に一致）。
 */
export const CreateIssueForm = z.object({
  slug: z.string().trim().min(1, "slug は必須です。"),
  category: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : "news")),
  title_en: z.string().trim().min(1, "title (EN) は必須です。"),
  title_ja: z.string().trim().min(1, "title (JA) は必須です。"),
  summary_en: optionalText,
  summary_ja: optionalText,
});

/**
 * 検証済みフォーム値の型（スキーマから導出）。
 */
export type CreateIssueForm = z.infer<typeof CreateIssueForm>;
