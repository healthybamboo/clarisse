// AI プロバイダの「レート上限」を見分ける純粋関数。サブスク/従量の上限に当たった回は
// 全部を失敗にせず安全に停止したいので、通常の失敗と区別する判定をここ 1 箇所に閉じる。

/** HTTP のレート上限を表すステータスコード。 */
const TOO_MANY_REQUESTS = 429;

/**
 * SDK がレート上限に付けるエラークラス名（Anthropic / OpenAI / Gemini で共通の慣習）。
 */
const RATE_LIMIT_ERROR_NAMES: readonly string[] = ["RateLimitError", "RateLimitException"];

/**
 * メッセージ本文だけしか手掛かりが無いときに上限とみなす語（小文字で比較する）。
 */
const RATE_LIMIT_MESSAGE_HINTS: readonly string[] = [
  "rate limit",
  "rate_limit",
  "too many requests",
  "quota exceeded",
  "resource_exhausted",
];

/**
 * 例外がレート上限（＝その回は打ち切って良い一時的な上限）かを判定する（純粋関数）。
 *
 * 判定材料は 3 つで、上から順に強い: HTTP ステータス `429`、SDK のエラークラス名
 * （`RateLimitError` 等）、メッセージ中の上限を示す語。**それ以外は通常の失敗**として扱う
 * （認証エラーや検証エラーを「上限」と誤判定して静かに止めない）。
 * @param error - 捕まえた例外（`unknown` のまま渡してよい）。
 * @returns レート上限なら `true`。判定できなければ `false`。
 */
export function isRateLimitError(error: unknown): boolean {
  if (error === null || typeof error !== "object") {
    return typeof error === "string" ? hasHint(error) : false;
  }
  const e = error as { status?: unknown; name?: unknown; message?: unknown };
  if (e.status === TOO_MANY_REQUESTS) return true;
  if (typeof e.name === "string" && RATE_LIMIT_ERROR_NAMES.includes(e.name)) return true;
  return typeof e.message === "string" && hasHint(e.message);
}

/**
 * 文字列にレート上限を示す語が含まれるかを見る。
 * @param text - 判定するメッセージ。
 * @returns 含まれていれば `true`。
 */
function hasHint(text: string): boolean {
  const lower = text.toLowerCase();
  return RATE_LIMIT_MESSAGE_HINTS.some((hint) => lower.includes(hint));
}
