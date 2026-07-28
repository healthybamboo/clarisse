// 設定画面に出す「選べるモデル」のカタログ。各社の models API は埋め込み・音声・画像まで含む
// 平坦な一覧を返し、そのままでは選択肢にできないので、下書き生成に使えるものだけを明示的に持つ。
// 新しいモデルが出たら 1 行足す（廃止予定のモデルは消す）。
import { AiProvider } from "./aiProvider.ts";

/**
 * 選択肢に出すモデル 1 件。
 * @property id - API に渡すモデル ID。
 * @property label - 設定画面に出す短い名前。
 * @property note - 使い分けの目安（1 行）。
 * @property supportsEffort - 生成時に思考の深さ（`output_config.effort`）を渡せるか。
 *   Anthropic の対応モデルのみ `true`（Claude Haiku 4.5 は渡すとエラーになる）。
 *   OpenAI/Gemini は admin から effort を渡さないので `false`。
 */
export interface AiModelOption {
  id: string;
  label: string;
  note: string;
  supportsEffort: boolean;
}

/**
 * プロバイダごとの選択可能モデル。先頭が既定（設定が無いときに使われる）。
 *
 * 2026-07 時点の各社ドキュメントに載っている有効なモデルのみ。廃止予定のもの（OpenAI の
 * `gpt-5*`/`o3*`、Gemini の `gemini-2.5-*`）は載せない。旧世代でも有効なもの
 * （Claude Opus 4.8）は選択肢として残す。
 *
 * `supportsEffort` は「思考の深さを渡せるモデルか」の唯一の定義（判定は
 * {@link supportsEffort} 経由で行う）。
 */
export const AI_MODEL_CATALOG: Readonly<Record<AiProvider, readonly AiModelOption[]>> = {
  [AiProvider.Anthropic]: [
    {
      id: "claude-opus-5",
      label: "Claude Opus 5",
      note: "現行の最上位。Opus 4.8 と同単価で上位互換。因果の妥当性を重視するならこれ。",
      supportsEffort: true,
    },
    {
      id: "claude-opus-4-8",
      label: "Claude Opus 4.8",
      note: "旧世代の Opus。挙動を揃えたいときに選ぶ。",
      supportsEffort: true,
    },
    {
      id: "claude-sonnet-5",
      label: "Claude Sonnet 5",
      note: "速度とコストのバランス型。",
      supportsEffort: true,
    },
    {
      id: "claude-haiku-4-5",
      label: "Claude Haiku 4.5",
      note: "最速・最安。下書きを数で試したいとき。",
      supportsEffort: false,
    },
  ],
  [AiProvider.OpenAI]: [
    {
      id: "gpt-5.6",
      label: "GPT-5.6",
      note: "フロンティア級。複雑な推論向け。",
      supportsEffort: false,
    },
    {
      id: "gpt-5.6-terra",
      label: "GPT-5.6 Terra",
      note: "知能とコストのバランス型。",
      supportsEffort: false,
    },
    {
      id: "gpt-5.6-luna",
      label: "GPT-5.6 Luna",
      note: "低コスト・大量生成向け。",
      supportsEffort: false,
    },
  ],
  [AiProvider.Gemini]: [
    {
      id: "gemini-3.6-flash",
      label: "Gemini 3.6 Flash",
      note: "最新。速度と知能のバランス型。",
      supportsEffort: false,
    },
    {
      id: "gemini-3.1-pro-preview",
      label: "Gemini 3.1 Pro (preview)",
      note: "複雑な推論向け。プレビュー版。",
      supportsEffort: false,
    },
    {
      id: "gemini-3.5-flash",
      label: "Gemini 3.5 Flash",
      note: "エージェント・コーディング寄りの安定版。",
      supportsEffort: false,
    },
    {
      id: "gemini-3.5-flash-lite",
      label: "Gemini 3.5 Flash Lite",
      note: "最速・最安。",
      supportsEffort: false,
    },
  ],
};

/**
 * プロバイダの既定モデル（カタログの先頭）を返す。
 * @param provider - 対象のプロバイダ。
 * @returns 既定のモデル ID。
 * @throws {Error} カタログが空の場合（設定漏れ）。
 */
export function defaultModelFor(provider: AiProvider): string {
  const first = AI_MODEL_CATALOG[provider][0];
  if (!first) {
    throw new Error(`no model registered for provider: ${provider}`);
  }
  return first.id;
}

/**
 * モデルがそのプロバイダのカタログにあるかを判定する。
 * @param provider - 対象のプロバイダ。
 * @param model - 判定するモデル ID。
 * @returns カタログにあれば `true`。
 */
export function isKnownModel(provider: AiProvider, model: string): boolean {
  return AI_MODEL_CATALOG[provider].some((option) => option.id === model);
}
