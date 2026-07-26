// 失敗理由の表示整形（interface 層の関心）。ドメイン/ユースケースが投げたエラーを、フォームに
// 差し戻して人が読める 1 テキストにする。ルートごとに同じ整形を書かないためここへ集約する。
import { ZodError } from "zod";
import { AiSettingsValidationError } from "../../application/usecases/aiSettings/aiSettingsValidationError.ts";
import { CategoryValidationError } from "../../application/usecases/category/categoryValidationError.ts";
import { IssueValidationError } from "../../application/usecases/issue/issueValidationError.ts";
import { OutletValidationError } from "../../application/usecases/outlet/outletValidationError.ts";
import { RegionValidationError } from "../../application/usecases/region/regionValidationError.ts";

/**
 * AI プロバイダ（Anthropic/OpenAI 等）のレート上限エラー（HTTP 429）かを判定する。
 *
 * 各 SDK のエラーは `status`（数値）を持つ。429 はレート上限なので、生の JSON ではなく分かる文言に
 * 置き換えるために検出する。
 * @param error - 送出されたエラー。
 * @returns 429 なら `true`。
 */
function isRateLimitError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as { status?: unknown }).status === 429
  );
}

/**
 * HTTP レスポンスヘッダ（`Headers` でもプレーンなオブジェクトでも）から 1 つの値を取り出す。
 * @param headers - エラーに付随するヘッダ（SDK により `Headers` or レコード）。
 * @param name - 取り出すヘッダ名（小文字）。
 * @returns 値。無ければ `null`。
 */
function readHeader(headers: unknown, name: string): string | null {
  if (headers === null || typeof headers !== "object") return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === "function") {
    const value = (getter as (n: string) => string | null).call(headers, name);
    return value ?? null;
  }
  const record = headers as Record<string, unknown>;
  const value = record[name] ?? record[name.toLowerCase()];
  return typeof value === "string" ? value : null;
}

/**
 * レート上限エラーから「あと何秒で再試行できるか」（`retry-after` 秒）を取り出す。
 * @param error - 送出されたエラー（AI SDK のエラーは `headers` を持つ）。
 * @returns 秒数。ヘッダが無い/数値でなければ `null`。
 */
function retryAfterSeconds(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("headers" in error)) return null;
  const raw = readHeader((error as { headers?: unknown }).headers, "retry-after");
  const seconds = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(seconds) ? seconds : null;
}

/** 429 の原因調査で見るヘッダ（標準 API 枠なら付く。付かなければ別 throttle の疑い）。 */
const RATE_LIMIT_DIAGNOSTIC_HEADERS = [
  "retry-after",
  "anthropic-ratelimit-requests-remaining",
  "anthropic-ratelimit-requests-reset",
  "anthropic-ratelimit-input-tokens-remaining",
  "anthropic-ratelimit-tokens-remaining",
  "anthropic-ratelimit-tokens-reset",
] as const;

/**
 * 429 の原因調査用に、request_id と rate-limit ヘッダを 1 行へまとめる（画面にそのまま出して共有できる）。
 * @param error - 送出されたエラー。
 * @returns 診断行。ヘッダも request_id も無ければ「付いていない」旨（＝標準 API 枠でない疑い）。
 */
function rateLimitDiagnostic(error: unknown): string {
  const e = error as { request_id?: unknown; headers?: unknown };
  const parts: string[] = [];
  if (typeof e.request_id === "string") parts.push(`request_id=${e.request_id}`);
  for (const name of RATE_LIMIT_DIAGNOSTIC_HEADERS) {
    const value = readHeader(e.headers, name);
    if (value !== null) parts.push(`${name}=${value}`);
  }
  return parts.length > 0
    ? `\n[診断] ${parts.join(" / ")}`
    : "\n[診断] retry-after・anthropic-ratelimit-* ヘッダが付いていません（＝標準 API 枠の 429 ではない疑い）。";
}

/**
 * 送出されたエラーを表示用の 1 テキストへ整形する。
 *
 * zod の境界エラーは項目ごとの箇条書きに、ドメイン不変条件違反（{@link IssueValidationError}）は
 * 違反コードと詳細の箇条書きに展開する。AI の 429 は「レート上限」の案内に置き換える。
 * @param error - 送出されたエラー。
 * @returns 画面に出す複数行のメッセージ。
 */
export function formatError(error: unknown): string {
  if (isRateLimitError(error)) {
    const retryAfter = retryAfterSeconds(error);
    const wait =
      retryAfter !== null
        ? `約 ${retryAfter} 秒後に再試行できます（それより前の再試行は失敗します）。`
        : "しばらく待ってから再試行してください。";
    return (
      `AI のレート上限（429）に達しました。${wait}` +
      "短時間の集中利用（web 検索の連続など）や新規アカウントの急な利用増で起きやすく、" +
      "ゆるやかに使うと解消します。安定運用が必要なら従量課金の API キーに切り替えてください。" +
      rateLimitDiagnostic(error)
    );
  }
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
