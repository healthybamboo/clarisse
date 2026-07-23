// reader の表示ロケールを 1 箇所で解決する（純粋・I/O なし）。middleware がこれを呼んで
// locals.locale に載せ、各ページは再解決せず locals を読む。優先順は「明示 > 記憶 > 推定 > 既定」。
import type { Locale } from "@clarisse/i18n";

/** 対応ロケール。ここに無い言語は既定へ落とす。 */
const SUPPORTED: readonly Locale[] = ["en", "ja"];

/** 記憶に使う cookie 名（明示選択を次リクエスト以降へ持ち越す）。 */
export const LOCALE_COOKIE = "clarisse-lang";

/** 何の手がかりも無いときの既定ロケール（国際・英語優先）。 */
const DEFAULT_LOCALE: Locale = "en";

/**
 * 値が対応ロケールなら返す（型ガード）。
 * @param value - 判定する文字列（`null`/`undefined` 可）。
 * @returns 対応ロケールならその値、そうでなければ `null`。
 */
function asLocale(value: string | null | undefined): Locale | null {
  return value != null && SUPPORTED.includes(value as Locale) ? (value as Locale) : null;
}

/**
 * `Accept-Language` ヘッダから最も優先度の高い対応ロケールを選ぶ。
 *
 * `ja,en;q=0.8` のような q 値つきの並びを重み順に見て、最初に対応する言語のプレフィックス
 * （`ja-JP` → `ja`）を採用する。対応が無ければ `null`。
 * @param header - `Accept-Language` の値。無ければ `null`。
 * @returns 対応ロケール、または `null`。
 */
function fromAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const weight = q ? Number.parseFloat(q.split("=")[1]) : 1;
      return { tag: tag.trim().toLowerCase(), weight: Number.isNaN(weight) ? 0 : weight };
    })
    .filter((entry) => entry.tag !== "")
    .sort((a, b) => b.weight - a.weight);
  for (const { tag } of ranked) {
    const primary = tag.split("-")[0];
    const matched = asLocale(primary);
    if (matched) return matched;
  }
  return null;
}

/**
 * リクエストの手がかりから表示ロケールを解決する。
 *
 * 優先順は **`?lang`（明示選択） > cookie（記憶した選択） > `Accept-Language`（ブラウザの推定） >
 * 既定（`en`）**。日本からアクセスすれば `Accept-Language: ja` により日本語になり、右上で選んだ
 * 言語は cookie で次のページ以降も保たれる。
 * @param input.query - URL の `?lang` の値（明示選択）。
 * @param input.cookie - {@link LOCALE_COOKIE} に記憶したロケール。
 * @param input.acceptLanguage - `Accept-Language` ヘッダの値。
 * @returns 解決したロケール。
 */
export function resolveLocale(input: {
  query?: string | null;
  cookie?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  return (
    asLocale(input.query) ??
    asLocale(input.cookie) ??
    fromAcceptLanguage(input.acceptLanguage) ??
    DEFAULT_LOCALE
  );
}

/**
 * `?lang` に明示ロケールが来ているか（cookie に記憶すべきか）を返す。
 * @param query - URL の `?lang` の値。
 * @returns 対応ロケールが明示されていれば `true`。
 */
export function hasExplicitLocale(query: string | null | undefined): boolean {
  return asLocale(query) !== null;
}
