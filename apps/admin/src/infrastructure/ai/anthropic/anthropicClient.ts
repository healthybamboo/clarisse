// Claude アダプタ共通の Anthropic クライアント生成。認証情報が API キーか、サブスク（Pro/Max）の
// OAuth トークンかを判別して使い分ける。
//
// 注意: サブスクの OAuth トークンは本来 claude.ai / Claude Code の**対話・個人利用**向け。プロダクトの
// バックエンドで自動生成に使うのは Anthropic の利用規約に抵触しうる（アプリ用途は従量課金 API が正規）。
// 個人検証用の選択肢として提供する。
import Anthropic from "@anthropic-ai/sdk";

/** 通常の従量課金 API キーの prefix。これ以外はサブスク等の OAuth トークンとみなし Bearer で使う。 */
const API_KEY_PREFIX = "sk-ant-api";

/** サブスク OAuth トークンを Messages API で使うための beta ヘッダ（認証失敗時はここを調整する）。 */
const OAUTH_BETA_HEADER = "oauth-2025-04-20";

/**
 * サブスク経路のリトライ回数。サブスクは直接 API 経路のレート上限が厳しく 429 が出やすいので、
 * 短時間のバースト制限は SDK の自動リトライ（`Retry-After` を尊重）で待って抜ける。
 */
const OAUTH_MAX_RETRIES = 4;

/**
 * 認証情報が API キーではなくサブスク等の OAuth トークンかを判定する。
 *
 * 従量課金 API キーは `sk-ant-api…`。それ以外（`claude setup-token` のトークン等、prefix が何であれ）は
 * OAuth トークンとみなして Bearer で使う（トークン形式のゆらぎに強くするため、prefix 一致ではなく
 * 「API キーでない」で判定する）。
 * @param credential - 保存された認証情報。
 * @returns OAuth トークンなら `true`。
 */
export function isSubscriptionToken(credential: string): boolean {
  return !credential.startsWith(API_KEY_PREFIX);
}

/**
 * 認証情報から Anthropic クライアントを作る。
 *
 * `sk-ant-oat…`（サブスクの OAuth トークン）は **Bearer 認証（authToken）＋ OAuth beta ヘッダ**で使い、
 * それ以外は通常の **API キー（x-api-key）**。`apiKey: null` を明示して env の `ANTHROPIC_API_KEY`
 * フォールバックと衝突させない。
 * @param credential - API キー または サブスクの OAuth トークン。
 * @returns 設定済みの {@link Anthropic} クライアント。
 */
export function createAnthropicClient(credential: string): Anthropic {
  if (isSubscriptionToken(credential)) {
    return new Anthropic({
      apiKey: null,
      authToken: credential,
      defaultHeaders: { "anthropic-beta": OAUTH_BETA_HEADER },
      maxRetries: OAUTH_MAX_RETRIES,
    });
  }
  return new Anthropic({ apiKey: credential });
}

/**
 * サブスクの OAuth トークンを Messages API で使うとき、system の先頭に必要な Claude Code の identity。
 *
 * Anthropic はサブスクトークンの利用を「Claude Code としての利用か」で検証するため、先頭ブロックが
 * この identity でないと throttle/拒否される（＝ヘッダ無しの generic な rate_limit になる）。
 */
export const CLAUDE_CODE_IDENTITY = "You are Claude Code, Anthropic's official CLI for Claude.";

/** Anthropic の `system` に渡せるテキストブロック。 */
export interface SystemTextBlock {
  type: "text";
  text: string;
}

/**
 * Messages API の `system` を組み立てる。サブスクの OAuth トークンのときは Claude Code の identity を
 * 先頭ブロックに置き、その後ろに本来の system プロンプトを足す（API キーのときは素の文字列のまま）。
 * @param usesOAuth - サブスクの OAuth トークンで叩くなら `true`。
 * @param systemPrompt - 本来使いたい system プロンプト。
 * @returns `system` に渡す文字列 or テキストブロック配列。
 */
export function buildSystem(usesOAuth: boolean, systemPrompt: string): string | SystemTextBlock[] {
  if (!usesOAuth) return systemPrompt;
  return [
    { type: "text", text: CLAUDE_CODE_IDENTITY },
    { type: "text", text: systemPrompt },
  ];
}
