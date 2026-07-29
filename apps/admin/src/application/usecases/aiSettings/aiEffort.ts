// 生成時の「思考の深さ」（effort）。Anthropic Messages API の `output_config.effort` に対応する。
// トップレベルのパラメータではないこと・モデルによっては渡すとエラーになることが要点なので、
// 「どのモデルに渡してよいか」の判断をここ 1 箇所（純粋関数）に閉じ、UI と生成の両方が同じ判断を使う。
import { AI_MODEL_CATALOG } from "./aiModelCatalog.ts";
import type { AiProvider } from "./aiProvider.ts";

/**
 * 生成時の思考の深さ（トークン消費とのトレードオフ）。
 *
 * 値は API に渡す文字列そのもの（`output_config.effort`）。深いほど推論に時間とトークンを使う。
 */
export enum AiEffort {
  /** 最も浅い。短く定型的な生成向け。 */
  Low = "low",
  /** 浅め。コスト重視。 */
  Medium = "medium",
  /** 既定。多くの用途はこれで足りる。 */
  High = "high",
  /** 深い。調査・構造化などエージェント的な用途向け。 */
  XHigh = "xhigh",
  /** 最も深い。正しさをコストより優先する場合のみ。 */
  Max = "max",
}

/** 設定が無いときに使う既定の思考の深さ（API 側の既定と揃える）。 */
export const DEFAULT_AI_EFFORT: AiEffort = AiEffort.High;

/**
 * 文字列を思考の深さへ変換する（DB の素の値・外部入力の取り込み用）。
 * @param value - 変換元の値（DB 列や設定ファイルの生の値）。
 * @returns 対応する {@link AiEffort}。既知の値でなければ `null`。
 */
export function toAiEffort(value: unknown): AiEffort | null {
  return Object.values(AiEffort).find((effort) => effort === value) ?? null;
}

/**
 * そのモデルに思考の深さを渡してよいかを判定する。
 *
 * 対応可否はカタログ（{@link AI_MODEL_CATALOG}）の唯一の定義から引く。非対応モデル
 * （例: Claude Haiku 4.5）へ `output_config.effort` を渡すと API がエラーを返すため、
 * UI の出し分けと生成時の送信可否はどちらもこの判定に従う。
 * @param provider - 対象のプロバイダ。
 * @param model - 判定するモデル ID。
 * @returns 渡してよければ `true`。非対応モデル・カタログに無いモデルなら `false`。
 */
export function supportsEffort(provider: AiProvider, model: string): boolean {
  return AI_MODEL_CATALOG[provider].some((option) => option.id === model && option.supportsEffort);
}

/**
 * 生成時に実際に渡す思考の深さを決める。
 * @param provider - 使用するプロバイダ。
 * @param model - 使用するモデル ID。
 * @param effort - 設定された思考の深さ。
 * @returns 渡す値。モデルが非対応なら `null`（＝リクエストに含めない）。
 */
export function resolveEffort(
  provider: AiProvider,
  model: string,
  effort: AiEffort,
): AiEffort | null {
  return supportsEffort(provider, model) ? effort : null;
}
