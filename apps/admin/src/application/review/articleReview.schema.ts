// 審査の機械チェックを永続化するときの形（zod）。
//
// 内訳は列に割らず JSON 文字列 1 列で持つ（項目は増減する）。読み戻しは `JSON.parse` の結果＝
// 型が保証されない値なので、**境界としてここで検証してから**ドメイン側の型を信頼する
// （手書きの typeof ナローイングを Mapper に散らさないため）。
import { z } from "zod";

/**
 * 保存した機械チェック 1 項目を検証する zod スキーマ。
 *
 * 項目は増減するので、**知らないキーは黙って捨てる**（古い行を読めなくしない）。逆に必須キーが
 * 欠けた行は壊れた記録なので受理しない。
 */
export const StoredReviewCheckSchema = z.object({
  key: z.string(),
  label: z.string(),
  passed: z.boolean(),
  fatal: z.boolean(),
  detail: z
    .string()
    .nullish()
    .transform((value) => value ?? null),
});

/** 保存した機械チェックの内訳（配列）を検証する zod スキーマ。 */
export const StoredReviewChecksSchema = z.array(StoredReviewCheckSchema);
