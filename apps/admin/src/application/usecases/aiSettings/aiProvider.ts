// AI オーサリング支援のプロバイダ。値は永続化（ai_settings.provider）と env のキー名に対応する
// 安定した文字列。ドメイン（reader へ配信される概念）ではなく admin の運用設定なので
// @clarisse/domain には置かない。

/**
 * 下書き生成に使える AI プロバイダ。
 *
 * - `Anthropic` … Claude（`ANTHROPIC_API_KEY`）
 * - `OpenAI` … GPT（`OPENAI_API_KEY`）
 * - `Gemini` … Google Gemini（`GEMINI_API_KEY`）
 */
export enum AiProvider {
  Anthropic = "ANTHROPIC",
  OpenAI = "OPENAI",
  Gemini = "GEMINI",
}
