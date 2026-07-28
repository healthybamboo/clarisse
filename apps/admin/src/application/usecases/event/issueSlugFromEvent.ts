// 事象から issue の slug 候補を作る純粋ロジック。VO `Slug` の許可形
// （`^[a-z0-9]+(?:-[a-z0-9]+)*$`）を必ず満たす文字列を返す。
import type { I18nText } from "@clarisse/i18n";

/** slug の最大長（URL に出るので長すぎる見出しは切る）。 */
const MAX_LENGTH = 64;

/** 見出しから slug を作れないときの接頭辞。 */
const FALLBACK_PREFIX = "event";

/**
 * 任意の文字列を slug の許可形へ畳む。
 * @param value - 元の文字列。
 * @returns 英小文字・数字・ハイフンだけの文字列。作れなければ空文字。
 */
function toSlugBody(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_LENGTH)
    .replace(/-+$/g, "");
}

/**
 * 事象の見出しから issue の slug 候補を作る。
 *
 * 英語見出しを優先する（reader は英語圏が主対象で、URL も英語になる）。日本語だけの見出しなど
 * 英数字が残らない場合は事象 ID から `event-…` を作る。
 * @param title - 事象の見出し（{@link I18nText}）。
 * @param eventId - 事象の ID（見出しから作れないときの素材）。
 * @returns {@link Slug} の許可形を満たす slug 候補。
 */
export function deriveIssueSlug(title: I18nText, eventId: string): string {
  const fromTitle = toSlugBody(title.en);
  if (fromTitle.length > 0) return fromTitle;
  const fromId = toSlugBody(eventId);
  return fromId.length > 0 ? `${FALLBACK_PREFIX}-${fromId}` : FALLBACK_PREFIX;
}

/**
 * 既存の slug と衝突しない slug を返す（衝突したら連番を足す）。
 * @param base - 候補となる slug（許可形を満たしていること）。
 * @param taken - 既に使われている slug の集合。
 * @returns 衝突しない slug。`base` が空いていれば `base` のまま。
 */
export function uniqueIssueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
}
