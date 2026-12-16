// Claude アダプタ共通の Anthropic クライアント生成。認証は従量課金の API キーだけに対応する。
import Anthropic from "@anthropic-ai/sdk";

/**
 * API キーから Anthropic クライアントを作る。
 *
 * `authToken: null` を明示して、env の `ANTHROPIC_AUTH_TOKEN` が混ざらないようにする。
 * @param apiKey - Anthropic の API キー。
 * @returns 設定済みの {@link Anthropic} クライアント。
 */
export function createAnthropicClient(apiKey: string): Anthropic {
  return new Anthropic({ apiKey, authToken: null });
}
