import { z } from "zod";
import type { IssueGenerationCommand } from "../usecases/issue/issueGenerationCommand.ts";
import type { OpinionMapGenerationCommand } from "../usecases/opinionMap/opinionMapGenerationCommand.ts";
import { GenerationJobKind } from "./generationJobKind.ts";

// ジョブの入力（種別ごとに形が違う）を 1 カラムへ畳む/戻すためのスキーマと純粋関数。
//
// 畳んだ JSON は**前のデプロイが書いた行**を後のデプロイが読むことがある＝形が保証できない境界なので、
// 戻すときは zod で確定させる（手書きの typeof ナローイングを実行側へ散らさない）。畳むときは
// 型付きのコマンドしか受け取らないので検証は要らない。

/** イシュー下書きの生成条件（{@link IssueGenerationCommand}）のスキーマ。 */
const IssueGenerationCommandSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  topic: z.string(),
  context: z.string().nullable(),
  causeCount: z.number(),
  futureCount: z.number(),
});

/** 意見マップの生成条件（{@link OpinionMapGenerationCommand}）のスキーマ。 */
const OpinionMapGenerationCommandSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  context: z.string().nullable(),
});

/**
 * ジョブの入力（種別で判別する直和）。`kind` は {@link GenerationJob} の列と必ず一致する。
 */
export const GenerationJobParamsSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal(GenerationJobKind.TrendDiscovery),
    /** この回で作りたい記事の本数（カテゴリへ割り振る前の総数）。 */
    targetCount: z.number(),
    /** どの予定回の抽出か（ジョブ名に出す。ISO 8601 UTC）。 */
    triggeredAtIso: z.string(),
  }),
  z.object({
    kind: z.literal(GenerationJobKind.IssueDrafts),
    commands: z.array(IssueGenerationCommandSchema),
  }),
  z.object({
    kind: z.literal(GenerationJobKind.OpinionMap),
    command: OpinionMapGenerationCommandSchema,
  }),
]);

/**
 * ジョブの入力（種別ごとの検証済みパラメータ）。
 */
export type GenerationJobParams = z.infer<typeof GenerationJobParamsSchema>;

/**
 * ジョブの入力を 1 カラム用の JSON 文字列へ畳む。
 * @param params - 型付きの入力（{@link GenerationJobParams}）。
 * @returns 永続化する JSON 文字列。
 */
export function packGenerationJobParams(params: GenerationJobParams): string {
  return JSON.stringify(params);
}

/**
 * 永続化した JSON 文字列をジョブの入力へ戻す。
 * @param packed - {@link packGenerationJobParams} が畳んだ JSON 文字列。
 * @returns 検証済みの {@link GenerationJobParams}。
 * @throws {Error} JSON として読めない場合。
 * @throws {z.ZodError} 既知のいずれの種別の形にも当てはまらない場合。
 */
export function parseGenerationJobParams(packed: string): GenerationJobParams {
  return GenerationJobParamsSchema.parse(JSON.parse(packed));
}

/**
 * 入力から「処理する項目の総数」を数える（進捗の分母。純粋関数）。
 * @param params - ジョブの入力。
 * @returns 項目数。意見マップは常に 1、イシュー下書きは主題の数。
 */
export function countGenerationJobItems(params: GenerationJobParams): number {
  // 抽出と意見マップは 1 項目（1 回の呼び出しで決着する）。下書きは主題の数だけ回る。
  return params.kind === GenerationJobKind.IssueDrafts ? params.commands.length : 1;
}
