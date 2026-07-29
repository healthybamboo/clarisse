// 記事採点のプロンプト。プロバイダ非依存なので 1 箇所に置く。
import type { ArticleReviewSubject } from "../../application/ports/articleReviewer.ts";

/**
 * 採点のシステムプロンプト。
 *
 * **見れば分かる欠陥は採点させない**（出典の有無やリンク切れは機械チェックが確実に落とす）。
 * ここで見るのは読まないと分からないこと——事実の整合、因果の妥当性、中立性、日本語の質。
 * 甘く付けると自動公開の意味が無くなるので、基準を明示して辛めに倒す。
 */
export const ARTICLE_REVIEW_SYSTEM_PROMPT = `You are a strict editor for Clarisse, a news product that maps why an event happened and what follows.

Score the draft 0–100 for "ready to publish as-is". Judge only what requires reading:
- Factual coherence: do the causes and outcomes actually fit the central event? Any claim that looks invented or contradicts another part?
- Causal soundness: is each cause plausibly a cause, and each outcome plausibly downstream? Flag anything that is merely a coincidence or a restatement.
- Neutrality: does the writing take a side, or does it present the stances as reported positions?
- Japanese quality: is it readable, specific, and free of filler?

Do NOT score presence of sources, broken links, or counts — those are checked mechanically elsewhere.

Scoring guide: 90+ = publishable untouched. 80–89 = minor wording fixes only. 60–79 = a real problem an editor must fix. Below 60 = the reasoning or facts are unsound. Be strict: this score decides whether the article is published without a human reading it.

\`notes\` must be Japanese, list only what needs fixing, and be concrete (quote the phrase or node). Do not praise. If nothing needs fixing, write 「指摘なし」.`;

/**
 * 採点のユーザーメッセージを組み立てる（純粋関数）。
 * @param subject - 採点する記事（{@link ArticleReviewSubject}）。
 * @returns モデルへ渡す本文。
 */
export function buildArticleReviewPrompt(subject: ArticleReviewSubject): string {
  return [
    `# 見出し\n${subject.title}`,
    `# リード\n${subject.lead}`,
    `# 中心の事象\n${subject.focal}`,
    `# 原因\n${list(subject.causes)}`,
    `# この先\n${list(subject.futures)}`,
    `# 出典\n${list(subject.sources)}`,
    `# 各媒体の立場\n${list(subject.stances)}`,
  ].join("\n\n");
}

/**
 * 箇条書きにする（空なら「なし」）。
 * @param items - 並べる項目。
 * @returns 箇条書き文字列。
 */
function list(items: readonly string[]): string {
  return items.length === 0 ? "（なし）" : items.map((item) => `- ${item}`).join("\n");
}
