// 意見マップ詳細編集フォームの境界検証。スカラ（論点・軸）は zod、立場は indexed フィールドを
// 手続きで束ねる（node の出典編集と同じ方式）。parse 後は application のコマンド型を信頼する。
import { z } from "zod";
import type {
  OpinionMapEditCommand,
  OpinionStanceCommand,
} from "../../../application/usecases/opinionMap/opinionMapEditCommand.ts";

/** 立場スロットの上限（フォームが描く行数の上限）。 */
const MAX_STANCE_SLOTS = 40;

/**
 * フォーム値（`string | File`）を文字列として読む。
 * @param body - `parseBody()` の結果。
 * @param key - 取り出すキー。
 * @returns 文字列。未指定・ファイルなら空文字。
 */
function formValue(body: Record<string, string | File>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
}

/**
 * 意見マップ編集の「論点・軸」部分（スカラ）の HTTP 入力スキーマ。
 *
 * `parse` すると {@link OpinionMapEditCommand} のうち立場以外を満たす値を返す。
 */
export const OpinionMapMetaInputSchema = z
  .object({
    id: z.string().min(1),
    questionEn: z.string(),
    questionJa: z.string(),
    leftPoleEn: z.string().trim().min(1, "軸の左極（英語）を入力してください"),
    leftPoleJa: z.string(),
    rightPoleEn: z.string().trim().min(1, "軸の右極（英語）を入力してください"),
    rightPoleJa: z.string(),
  })
  .transform((v) => ({
    id: v.id,
    question: { en: v.questionEn, ja: v.questionJa },
    leftPole: { en: v.leftPoleEn, ja: v.leftPoleJa },
    rightPole: { en: v.rightPoleEn, ja: v.rightPoleJa },
  }));

/**
 * 立場（stance）の indexed フィールドを束ねて {@link OpinionStanceCommand} の配列にする。
 *
 * `stance{i}Delete` がチェック済み、または `stance{i}OutletId` が空の行は捨てる
 *（末尾の空行＝新規追加スロット。媒体を選んで初めて 1 件になる）。位置は数値へ変換する。
 * @param body - `parseBody()` の結果。
 * @returns 編集後の立場コマンド配列（削除・空行を除いた全件）。
 */
export function parseStanceCommands(body: Record<string, string | File>): OpinionStanceCommand[] {
  const stances: OpinionStanceCommand[] = [];
  for (let i = 0; i < MAX_STANCE_SLOTS; i += 1) {
    if (formValue(body, `stance${i}Delete`) !== "") continue;
    const outletId = formValue(body, `stance${i}OutletId`).trim();
    if (outletId === "") continue;
    const id = formValue(body, `stance${i}Id`).trim();
    stances.push({
      id: id === "" ? null : id,
      outletId,
      positionValue: Number(formValue(body, `stance${i}Position`)),
      oneLine: {
        en: formValue(body, `stance${i}OneLineEn`).trim(),
        ja: formValue(body, `stance${i}OneLineJa`).trim(),
      },
      sourceUrl: formValue(body, `stance${i}SourceUrl`).trim(),
    });
  }
  return stances;
}

/**
 * スカラ parse と立場 parse を合わせて 1 つの編集コマンドにする。
 * @param body - `parseBody()` の結果。
 * @returns 検証済みの {@link OpinionMapEditCommand}。
 * @throws {import("zod").ZodError} スカラ検証に失敗した場合。
 */
export function parseOpinionMapEdit(body: Record<string, string | File>): OpinionMapEditCommand {
  const meta = OpinionMapMetaInputSchema.parse(body);
  return { ...meta, stances: parseStanceCommands(body) };
}
