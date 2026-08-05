// 主題（見出し）どうしが同じ出来事を指しているかを機械的に見分ける純粋関数。
// AI に判定させない: 重複判定のたびにモデルを呼ぶと高く・遅く・毎回結果が変わる。ここは決定的でよい。

/** これ以上似ていれば同じ出来事とみなす閾値（0–1）。 */
export const TOPIC_DUPLICATE_THRESHOLD = 0.55;

/**
 * 重複と判断するのに必要な共通 2-gram の最小数。
 *
 * 割合だけで決めると**短い見出しが誤って重複になる**。「何かの話題」と「別の話題」は共通が
 * 「の話」「話題」の 2 つしか無いのに、母数が小さいので割合は 0.57 に達してしまう。
 * 重なりの「量」も要求して、短い文字列での誤判定を防ぐ。
 */
const MIN_SHARED_BIGRAMS = 3;

/**
 * 主題を比較用に正規化する。
 *
 * 全角/半角・大文字小文字・記号・空白の違いは同じ出来事かどうかに関係しないので落とす。
 * @param text - 見出しなどの主題文字列。
 * @returns 正規化した文字列（英数字と各言語の文字だけが残る）。
 */
export function normalizeTopic(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]/gu, "");
}

/**
 * 2 つの主題の似ている度合いを返す。
 *
 * **文字 2-gram の Dice 係数**で測る。日本語は語の区切りが無く、形態素解析を持ち込むと辞書と依存が
 * 増えるため、単語ではなく文字の並びで比べる（「円相場が160円台へ下落」と「円、1ドル160円台に下落」
 * のような言い換えを拾える）。
 *
 * 言い換えの度合いが大きい見出し（共通の文字列がほとんど無い）は取りこぼす。**完全な重複検出では
 * なく、明らかな重なりを落とすための道具**として使う。
 * @param a - 比較する主題。
 * @param b - 比較する主題。
 * @returns 0（全く似ていない）から 1（正規化後に一致）の値。どちらかが空なら `0`。
 */
export function topicSimilarity(a: string, b: string): number {
  const left = bigrams(normalizeTopic(a));
  const right = bigrams(normalizeTopic(b));
  if (left.size === 0 || right.size === 0) return 0;
  return (2 * countShared(left, right)) / (left.size + right.size);
}

/**
 * 2 つの主題が同じ出来事を指しているとみなせるかを判定する。
 *
 * 似ている**割合**（{@link topicSimilarity}）に加えて、重なりの**量**（{@link MIN_SHARED_BIGRAMS}）も
 * 要求する。短い見出しは割合が跳ねやすく、割合だけでは無関係なものまで重複にしてしまう。
 * 正規化して完全に一致するなら、短くても重複とみなす。
 * @param a - 比較する主題。
 * @param b - 比較する主題。
 * @param threshold - 同一とみなす下限（既定 {@link TOPIC_DUPLICATE_THRESHOLD}）。
 * @returns 同じ出来事とみなせるなら `true`。
 */
export function isDuplicateTopic(
  a: string,
  b: string,
  threshold = TOPIC_DUPLICATE_THRESHOLD,
): boolean {
  const left = normalizeTopic(a);
  const right = normalizeTopic(b);
  if (left.length === 0 || right.length === 0) return false;
  if (left === right) return true;
  const shared = countShared(bigrams(left), bigrams(right));
  return shared >= MIN_SHARED_BIGRAMS && topicSimilarity(a, b) >= threshold;
}

/**
 * 2 つの 2-gram 集合に共通する要素の数を数える。
 * @param left - 一方の 2-gram 集合。
 * @param right - もう一方の 2-gram 集合。
 * @returns 共通する 2-gram の数。
 */
function countShared(left: ReadonlySet<string>, right: ReadonlySet<string>): number {
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared += 1;
  return shared;
}

/**
 * すでに採った主題のいずれかと重複するかを判定する。
 * @param topic - 判定する主題。
 * @param seen - すでに採った主題。
 * @param threshold - 同一とみなす下限（既定 {@link TOPIC_DUPLICATE_THRESHOLD}）。
 * @returns いずれかと重複するなら `true`。`seen` が空なら常に `false`。
 */
export function isDuplicateOfAny(
  topic: string,
  seen: readonly string[],
  threshold = TOPIC_DUPLICATE_THRESHOLD,
): boolean {
  return seen.some((other) => isDuplicateTopic(topic, other, threshold));
}

/**
 * 文字 2-gram の集合を作る。
 * @param text - 正規化済みの文字列。
 * @returns 2-gram の集合。1 文字ならその 1 文字だけの集合、空なら空集合。
 */
function bigrams(text: string): Set<string> {
  const chars = [...text];
  if (chars.length === 0) return new Set();
  if (chars.length === 1) return new Set(chars);
  const grams = new Set<string>();
  for (let i = 0; i < chars.length - 1; i += 1) grams.add(chars[i] + chars[i + 1]);
  return grams;
}
