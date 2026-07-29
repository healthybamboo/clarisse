// admin は日本語運用なので、画面に出す日時は**すべて日本時間（JST）**で表示する。
// 永続化・API はどこも ISO 8601 UTC で持つため、表示の直前でここだけが変換を担う
// （各画面が独自に整形すると UTC のまま出す取りこぼしが起きる。実際に起きたのでここへ集約した）。

/** 表示に使うタイムゾーン。admin は日本語運用なので日本時間に固定する。 */
const DISPLAY_TIME_ZONE = "Asia/Tokyo";

/**
 * 日時パーツを `Asia/Tokyo` で取り出すフォーマッタ。
 *
 * `toLocaleString` の文字列組版はロケールや実行環境で揺れるため、パーツ単位で取り出して
 * こちら側で組み立てる（サーバのローカルタイムゾーンにも依存しない）。
 */
const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: DISPLAY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** 末尾にタイムゾーン指定（`Z` or `±HH:MM`）を持つか。 */
const HAS_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/;

/**
 * 日時文字列を UTC として確定させる。
 *
 * MariaDB の `timestamp` は `mode: "string"` で `YYYY-MM-DD HH:mm:ss`（ゾーン指定なし）で返る。
 * これを `new Date()` に渡すと**実行環境のローカル時刻**として解釈され、サーバの TZ 次第で表示が
 * ずれる。保存値は UTC なので、ゾーン指定が無い場合は明示的に UTC として読む。
 * @param value - 日時文字列（ISO 8601 または `YYYY-MM-DD HH:mm:ss`）。
 * @returns タイムゾーンが確定した日時文字列。
 */
function asUtc(value: string): string {
  const trimmed = value.trim();
  if (HAS_ZONE.test(trimmed)) return trimmed;
  return `${trimmed.replace(" ", "T")}Z`;
}

/**
 * 日時を日本時間の `YYYY-MM-DD HH:mm` に整形する。
 *
 * 保存値は UTC なので、そのまま出すと 9 時間ずれて見える（JST 17:00 が 08:00 になる）。
 * 表示は必ずこの関数を通すこと。
 * @param iso - ISO 8601 または `YYYY-MM-DD HH:mm:ss`（UTC）の日時文字列。未設定なら `null`。
 * @returns 日本時間の `YYYY-MM-DD HH:mm`。`null` や解釈できない値なら `"—"`。
 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const at = new Date(asUtc(iso));
  if (Number.isNaN(at.getTime())) return "—";
  const parts = PARTS.formatToParts(at);
  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}`;
}

/**
 * ISO 8601 の日時を日本時間で整形し、タイムゾーンが分かる形で返す。
 *
 * 「いつ適用されたか」を明示したい設定画面など、UTC と誤読されると困る箇所で使う。
 * @param iso - ISO 8601 の日時文字列。未設定なら `null`。
 * @returns 例 `2026-07-29 17:05 JST`。`null` や解釈できない値なら `"—"`。
 */
export function formatDateTimeWithZone(iso: string | null | undefined): string {
  const formatted = formatDateTime(iso);
  return formatted === "—" ? formatted : `${formatted} JST`;
}
