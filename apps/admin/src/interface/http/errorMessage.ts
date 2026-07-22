// 失敗理由の表示整形（interface 層の関心）。ドメイン/ユースケースが投げたエラーを、フォームに
// 差し戻して人が読める 1 テキストにする。ルートごとに同じ整形を書かないためここへ集約する。
import { ZodError } from "zod";
import { AiSettingsValidationError } from "../../application/usecases/aiSettings/aiSettingsValidationError.ts";
import { CategoryValidationError } from "../../application/usecases/category/categoryValidationError.ts";
import { IssueValidationError } from "../../application/usecases/issue/issueValidationError.ts";
import { OutletValidationError } from "../../application/usecases/outlet/outletValidationError.ts";
import { RegionValidationError } from "../../application/usecases/region/regionValidationError.ts";

/**
 * 送出されたエラーを表示用の 1 テキストへ整形する。
 *
 * zod の境界エラーは項目ごとの箇条書きに、ドメイン不変条件違反（{@link IssueValidationError}）は
 * 違反コードと詳細の箇条書きに展開する。
 * @param error - 送出されたエラー。
 * @returns 画面に出す複数行のメッセージ。
 */
export function formatError(error: unknown): string {
  if (error instanceof ZodError) {
    const lines = error.issues.map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`);
    return `入力の形が不正です:\n${lines.join("\n")}`;
  }
  if (error instanceof IssueValidationError) {
    const detail = error.violations.map((v) => `- ${v.code}: ${v.detail}`).join("\n");
    return detail ? `${error.message}\n${detail}` : error.message;
  }
  if (
    error instanceof AiSettingsValidationError ||
    error instanceof OutletValidationError ||
    error instanceof RegionValidationError ||
    error instanceof CategoryValidationError ||
    error instanceof Error
  ) {
    return error.message;
  }
  return String(error);
}
