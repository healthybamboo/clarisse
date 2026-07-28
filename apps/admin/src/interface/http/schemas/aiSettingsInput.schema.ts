// HTTP ルート入力（AI 設定フォーム）の境界検証。
// フォームは「プロバイダ×モデル」を 1 つのセレクトで選ばせるため、値は `PROVIDER::model` の 1 文字列で
// 届く。ここで形（既知のプロバイダか）だけを見て分解し、「鍵が入っているか」「カタログにあるモデルか」は
// ユースケース（UpdateAiSettings）が判断する。
import { z } from "zod";
import { AiEffort, DEFAULT_AI_EFFORT } from "../../../application/usecases/aiSettings/aiEffort.ts";
import { AiProvider } from "../../../application/usecases/aiSettings/aiProvider.ts";
import type { AiSettings } from "../../../application/usecases/aiSettings/aiSettings.ts";

/** セレクトの値でプロバイダとモデルを繋ぐ区切り。モデル ID に現れない文字列を選ぶ。 */
export const AI_SELECTION_SEPARATOR = "::";

/**
 * プロバイダとモデルを 1 つの選択値へ畳む。
 * @param settings - 対象の設定（プロバイダとモデルだけを見る）。
 * @returns `PROVIDER::model` 形式の値。
 */
export function toAiSelectionValue(settings: Pick<AiSettings, "provider" | "model">): string {
  return `${settings.provider}${AI_SELECTION_SEPARATOR}${settings.model}`;
}

/**
 * AI 設定の HTTP 入力スキーマ。`parse` すると {@link AiSettings} に適合した値を返す。
 *
 * `effort` は effort 非対応モデルを選んでいるとき画面に出ないので、欠けていれば既定
 * （{@link DEFAULT_AI_EFFORT}）に落とす。
 */
export const AiSettingsInputSchema = z
  .object({
    selection: z.string().min(1),
    effort: z.nativeEnum(AiEffort).default(DEFAULT_AI_EFFORT),
  })
  .transform((v, ctx): AiSettings => {
    const index = v.selection.indexOf(AI_SELECTION_SEPARATOR);
    const provider = Object.values(AiProvider).find(
      (candidate) => candidate === v.selection.slice(0, index),
    );
    const model = v.selection.slice(index + AI_SELECTION_SEPARATOR.length);
    if (index < 0 || !provider || model === "") {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "モデルの選択が不正です" });
      return z.NEVER;
    }
    return { provider, model, effort: v.effort };
  });

/**
 * API キー登録の HTTP 入力スキーマ。値の妥当性（長さ）はユースケースが見る。
 */
export const AiCredentialInputSchema = z.object({
  provider: z.nativeEnum(AiProvider),
  apiKey: z.string(),
});

/**
 * API キー削除の HTTP 入力スキーマ。
 */
export const AiCredentialDeleteSchema = z.object({
  provider: z.nativeEnum(AiProvider),
});
